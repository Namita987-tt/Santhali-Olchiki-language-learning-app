import re
import secrets
from datetime import timedelta
from html import escape

import httpx
import jwt
from fastapi import APIRouter, HTTPException, Request, Response, Depends
from pydantic import BaseModel, EmailStr, Field

from core import (db, utcnow, as_aware, hash_password, verify_password, set_auth_cookies, set_access_cookie,
                  clear_auth_cookies, default_user_doc, public_user, get_current_user, jwt_secret, JWT_ALGORITHM,
                  USER_PUBLIC, logger, owner_email)
from email_service import send_email, EMAIL_FROM_NAME

router = APIRouter(prefix="/auth", tags=["auth"])
EMERGENT_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"
GOOGLE_ONLY = "Please use “Continue with Google” for this account."


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str = Field(min_length=8, max_length=128)


class GoogleIn(BaseModel):
    session_id: str = Field(min_length=5, max_length=500)


class ChangePasswordIn(BaseModel):
    current_password: str = Field(default="", max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    return fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "unknown")


@router.post("/register")
async def register(body: RegisterIn, response: Response):
    email = body.email.lower().strip()
    if email == owner_email():
        raise HTTPException(status_code=400, detail=GOOGLE_ONLY)
    if await db.users.find_one({"email": email}, {"_id": 1}):
        raise HTTPException(status_code=400, detail="An account with this email already exists. Please log in.")
    doc = default_user_doc(email, body.name.strip(), "password", password_hash=hash_password(body.password))
    await db.users.insert_one(doc)
    set_auth_cookies(response, doc["user_id"], email)
    return await public_user(await db.users.find_one({"user_id": doc["user_id"]}, USER_PUBLIC))


@router.post("/login")
async def login(body: LoginIn, request: Request, response: Response):
    email = body.email.lower().strip()
    if email == owner_email():
        raise HTTPException(status_code=401, detail=GOOGLE_ONLY)
    ident = f"{client_ip(request)}:{email}"
    att = await db.login_attempts.find_one({"identifier": ident})
    locked = as_aware((att or {}).get("locked_until"))
    if locked and locked > utcnow():
        raise HTTPException(status_code=429, detail="Too many failed attempts. Please try again in 15 minutes.")
    user = await db.users.find_one({"email": email})
    if not user or not user.get("password_hash") or not verify_password(body.password, user["password_hash"]):
        count = 1 if (not att or (locked and locked <= utcnow())) else att.get("count", 0) + 1
        upd = {"identifier": ident, "count": count, "updated_at": utcnow(), "locked_until": None}
        if count >= 5:
            upd["locked_until"] = utcnow() + timedelta(minutes=15)
        await db.login_attempts.update_one({"identifier": ident}, {"$set": upd}, upsert=True)
        if user and not user.get("password_hash"):
            raise HTTPException(status_code=401, detail="This account uses Google sign-in. Continue with Google, or reset your password to add one.")
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    await db.login_attempts.delete_one({"identifier": ident})
    set_auth_cookies(response, user["user_id"], email)
    return await public_user(await db.users.find_one({"user_id": user["user_id"]}, USER_PUBLIC))


@router.post("/logout")
async def logout(request: Request, response: Response):
    tok = request.cookies.get("session_token")
    if tok:
        await db.user_sessions.delete_one({"session_token": tok})
    clear_auth_cookies(response)
    return {"ok": True}


@router.get("/me")
async def me(user=Depends(get_current_user)):
    return await public_user(user)


@router.post("/refresh")
async def refresh(request: Request, response: Response):
    tok = request.cookies.get("refresh_token")
    if not tok:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(tok, jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid token type")
    user = await db.users.find_one({"user_id": payload["sub"]}, {"_id": 0, "user_id": 1, "email": 1})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    set_access_cookie(response, user["user_id"], user["email"])
    return {"ok": True}


def reset_email_html(name: str, link: str) -> str:
    return (
        '<table role="presentation" width="100%" style="background:#fafaf9"><tr><td style="padding:28px;font-family:Arial,sans-serif;color:#1c1917">'
        f'<h2 style="color:#15803d;margin:0 0 12px">{escape(EMAIL_FROM_NAME)}</h2>'
        f'<p>Johar {escape(name)},</p>'
        '<p>We received a request to reset the password for your account. This link works once and expires in 1 hour.</p>'
        f'<p><a href="{escape(link)}" style="display:inline-block;background:#15803d;color:#ffffff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:bold">Choose a new password</a></p>'
        '<p style="font-size:13px;color:#57534e">If you did not ask for this, you can ignore this email; your password will not change.</p>'
        f'<p style="font-size:12px;color:#888">Sent by {escape(EMAIL_FROM_NAME)}. We never ask for your password by email.</p>'
        '</td></tr></table>')


@router.post("/forgot-password")
async def forgot_password(body: ForgotIn, request: Request):
    generic = {"ok": True, "message": "If an account exists for this email, a reset link has been sent."}
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email}, {"_id": 0, "user_id": 1, "name": 1, "email": 1})
    if not user or email == owner_email():
        return generic
    recent = await db.password_reset_tokens.count_documents(
        {"user_id": user["user_id"], "created_at": {"$gte": utcnow() - timedelta(hours=1)}})
    if recent >= 3:
        return generic
    token = secrets.token_urlsafe(32)
    await db.password_reset_tokens.insert_one({"token": token, "user_id": user["user_id"], "used": False,
                                               "expires_at": utcnow() + timedelta(hours=1), "created_at": utcnow()})
    host = request.headers.get("x-forwarded-host") or request.headers.get("host")
    link = f"https://{host}/reset-password?token={token}"
    try:
        await send_email(to=user["email"], subject=f"Reset your {EMAIL_FROM_NAME} password",
                         html=reset_email_html(user.get("name") or "friend", link))
    except HTTPException as e:
        logger.warning(f"Reset email not sent for {user['user_id']}: {e.detail}")
    return generic


@router.post("/reset-password")
async def reset_password(body: ResetIn):
    rec = await db.password_reset_tokens.find_one({"token": body.token})
    if not rec or rec.get("used") or as_aware(rec["expires_at"]) < utcnow():
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired. Please request a new one.")
    user = await db.users.find_one({"user_id": rec["user_id"]}, {"_id": 0, "email": 1})
    if user and user["email"] == owner_email():
        raise HTTPException(status_code=400, detail=GOOGLE_ONLY)
    await db.users.update_one({"user_id": rec["user_id"]},
                              {"$set": {"password_hash": hash_password(body.password)}, "$addToSet": {"auth_providers": "password"}})
    await db.password_reset_tokens.update_one({"token": body.token}, {"$set": {"used": True}})
    if user:
        await db.login_attempts.delete_many({"identifier": {"$regex": f":{re.escape(user['email'])}$"}})
    return {"ok": True}


@router.post("/change-password")
async def change_password(body: ChangePasswordIn, user=Depends(get_current_user)):
    if (user.get("email") or "").lower() == owner_email():
        raise HTTPException(status_code=403, detail="The admin account signs in with Google only and cannot have a password.")
    raw = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0, "password_hash": 1})
    if raw.get("password_hash") and not verify_password(body.current_password, raw["password_hash"]):
        raise HTTPException(status_code=400, detail="Your current password is incorrect")
    await db.users.update_one({"user_id": user["user_id"]},
                              {"$set": {"password_hash": hash_password(body.new_password)}, "$addToSet": {"auth_providers": "password"}})
    return {"ok": True}


@router.post("/google/session")
async def google_session(body: GoogleIn, response: Response):
    async with httpx.AsyncClient(timeout=20) as c:
        r = await c.get(EMERGENT_SESSION_URL, headers={"X-Session-ID": body.session_id})
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Google sign-in failed. Please try again.")
    data = r.json()
    email = data["email"].lower().strip()
    owner = email == owner_email()
    existing = await db.users.find_one({"email": email}, {"_id": 0, "user_id": 1, "picture": 1})
    if existing:
        uid = existing["user_id"]
        upd = {"$addToSet": {"auth_providers": "google"}}
        if not existing.get("picture") and data.get("picture"):
            upd["$set"] = {"picture": data["picture"]}
        if owner:
            upd = {"$set": {**upd.get("$set", {}), "role": "admin", "password_hash": None, "auth_providers": ["google"]}}
        await db.users.update_one({"user_id": uid}, upd)
    else:
        doc = default_user_doc(email, data.get("name") or email.split("@")[0], "google", picture=data.get("picture"),
                               role="admin" if owner else "learner")
        await db.users.insert_one(doc)
        uid = doc["user_id"]
    await db.user_sessions.insert_one({"user_id": uid, "session_token": data["session_token"],
                                       "expires_at": utcnow() + timedelta(days=7), "created_at": utcnow()})
    response.set_cookie("session_token", data["session_token"], httponly=True, secure=True, samesite="none",
                        max_age=7 * 24 * 3600, path="/")
    return await public_user(await db.users.find_one({"user_id": uid}, USER_PUBLIC))
