import os
import uuid
import logging
from datetime import datetime, timezone, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import bcrypt  # noqa: E402
import jwt  # noqa: E402
from fastapi import HTTPException, Request, Depends  # noqa: E402
from motor.motor_asyncio import AsyncIOMotorClient  # noqa: E402

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
logger = logging.getLogger("johar")

JWT_ALGORITHM = "HS256"
MAX_HEARTS = 5
HEART_REGEN_MINUTES = 30
NO_ID = {"_id": 0}
USER_PUBLIC = {"_id": 0, "password_hash": 0}
DIRECTIONS = ("sat_via_bn", "sat_via_en", "en_via_bn", "en_via_sat")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def as_aware(dt):
    if dt is None:
        return None
    if isinstance(dt, str):
        dt = datetime.fromisoformat(dt)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def user_tz(user) -> ZoneInfo:
    try:
        return ZoneInfo((user.get("settings") or {}).get("timezone") or "Asia/Kolkata")
    except Exception:
        return ZoneInfo("Asia/Kolkata")


def local_today(user) -> str:
    return utcnow().astimezone(user_tz(user)).date().isoformat()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


def jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": utcnow() + timedelta(minutes=15), "type": "access"}
    return jwt.encode(payload, jwt_secret(), algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": utcnow() + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, jwt_secret(), algorithm=JWT_ALGORITHM)


def set_access_cookie(response, user_id: str, email: str):
    response.set_cookie("access_token", create_access_token(user_id, email), httponly=True, secure=True,
                        samesite="none", max_age=900, path="/")


def set_auth_cookies(response, user_id: str, email: str):
    set_access_cookie(response, user_id, email)
    response.set_cookie("refresh_token", create_refresh_token(user_id), httponly=True, secure=True,
                        samesite="none", max_age=604800, path="/")


def clear_auth_cookies(response):
    for key in ("access_token", "refresh_token", "session_token"):
        response.delete_cookie(key, path="/", secure=True, httponly=True, samesite="none")


def default_settings() -> dict:
    return {
        "interface_lang": "en",
        "direction": "sat_via_en",
        "daily_goal": 20,
        "sound": True,
        "text_size": "normal",
        "timezone": "Asia/Kolkata",
        "notifications": {"daily_reminder": True, "weekly_summary": False, "achievement_alerts": True},
        "recording_consent": False,
    }


def default_user_doc(email: str, name: str, provider: str, picture=None, password_hash=None, role="learner") -> dict:
    return {
        "user_id": new_id("user"),
        "email": email,
        "name": name,
        "picture": picture,
        "password_hash": password_hash,
        "role": role,
        "auth_providers": [provider],
        "onboarded": False,
        "xp_total": 0,
        "settings": default_settings(),
        "streak": {"current": 0, "longest": 0, "last_active_date": None},
        "hearts": {"count": MAX_HEARTS, "updated_at": utcnow()},
        "created_at": utcnow(),
    }


def level_info(xp: int) -> dict:
    level = int((max(xp, 0) / 50) ** 0.5) + 1
    cur, nxt = 50 * (level - 1) ** 2, 50 * level ** 2
    return {"level": level, "xp_into_level": xp - cur, "xp_for_next": nxt - cur, "next_level_xp": nxt}


def display_streak(user) -> dict:
    s = dict(user.get("streak") or {"current": 0, "longest": 0, "last_active_date": None})
    last = s.get("last_active_date")
    today = local_today(user)
    yesterday = (datetime.fromisoformat(today) - timedelta(days=1)).date().isoformat()
    s["active_today"] = last == today
    if last not in (today, yesterday):
        s["current"] = 0
    return s


async def refresh_hearts(user) -> dict:
    h = user.get("hearts") or {}
    count = h.get("count", MAX_HEARTS)
    upd = as_aware(h.get("updated_at")) or utcnow()
    if count < MAX_HEARTS:
        gained = int((utcnow() - upd).total_seconds() // (HEART_REGEN_MINUTES * 60))
        if gained > 0:
            count = min(MAX_HEARTS, count + gained)
            upd = utcnow() if count >= MAX_HEARTS else upd + timedelta(minutes=HEART_REGEN_MINUTES * gained)
            await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"hearts": {"count": count, "updated_at": upd}}})
    nxt = None if count >= MAX_HEARTS else (upd + timedelta(minutes=HEART_REGEN_MINUTES)).isoformat()
    return {"count": count, "max": MAX_HEARTS, "next_heart_at": nxt, "updated_at": upd}


async def public_user(user: dict) -> dict:
    hearts = await refresh_hearts(user)
    raw = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0, "password_hash": 1})
    out = {k: v for k, v in user.items() if k not in ("password_hash", "_id", "hearts", "streak")}
    out["has_password"] = bool(raw and raw.get("password_hash"))
    out["hearts"] = {k: v for k, v in hearts.items() if k != "updated_at"}
    out["level"] = level_info(user.get("xp_total", 0))
    out["streak"] = display_streak(user)
    return out


async def _user_from_jwt(token: str):
    try:
        payload = jwt.decode(token, jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        return None
    if payload.get("type") != "access":
        return None
    return await db.users.find_one({"user_id": payload["sub"]}, USER_PUBLIC)


async def _user_from_session(token: str):
    s = await db.user_sessions.find_one({"session_token": token}, NO_ID)
    if not s or as_aware(s["expires_at"]) < utcnow():
        return None
    return await db.users.find_one({"user_id": s["user_id"]}, USER_PUBLIC)


async def get_current_user(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    bearer = auth[7:] if auth.startswith("Bearer ") else None
    user = None
    for tok in (request.cookies.get("access_token"), bearer):
        if tok and tok.count(".") == 2:
            user = await _user_from_jwt(tok)
            if user:
                return user
    for tok in (request.cookies.get("session_token"), bearer):
        if tok:
            user = await _user_from_session(tok)
            if user:
                return user
    raise HTTPException(status_code=401, detail="Not authenticated")


async def get_optional_user(request: Request):
    try:
        return await get_current_user(request)
    except HTTPException:
        return None


async def require_reviewer(user=Depends(get_current_user)) -> dict:
    if user.get("role") not in ("admin", "reviewer"):
        raise HTTPException(status_code=403, detail="Reviewer or admin access required")
    return user


async def require_admin(user=Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user
