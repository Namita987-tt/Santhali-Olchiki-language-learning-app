import uuid
from typing import Optional, Literal, Dict

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from core import db, NO_ID, USER_PUBLIC, DIRECTIONS, get_current_user, get_optional_user, public_user, utcnow, new_id, clear_auth_cookies
from exercises import public_entry
from storage import put_object, get_object, APP_NAME

router = APIRouter(tags=["user"])
PUBLIC_KINDS = ("vocab_audio", "illustration")
STAFF_KINDS = ("vocab_audio", "illustration")
MAX_AUDIO = 3 * 1024 * 1024
MAX_IMAGE = 4 * 1024 * 1024


class SettingsIn(BaseModel):
    interface_lang: Optional[Literal["en", "bn", "sat"]] = None
    direction: Optional[Literal[DIRECTIONS]] = None
    daily_goal: Optional[Literal[10, 20, 30, 50]] = None
    sound: Optional[bool] = None
    text_size: Optional[Literal["normal", "large", "xlarge"]] = None
    timezone: Optional[str] = Field(default=None, max_length=60)
    notifications: Optional[Dict[str, bool]] = None
    recording_consent: Optional[bool] = None


class OnboardingIn(BaseModel):
    interface_lang: Literal["en", "bn", "sat"]
    direction: Literal[DIRECTIONS]
    daily_goal: Literal[10, 20, 30, 50]
    timezone: str = Field(default="Asia/Kolkata", max_length=60)


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class DeleteIn(BaseModel):
    confirm: str


class ContributionIn(BaseModel):
    type: Literal["new_word", "alt_translation", "example", "correction", "audio"]
    vocab_id: Optional[str] = Field(default=None, max_length=60)
    santali: str = Field(default="", max_length=300)
    roman: str = Field(default="", max_length=300)
    english: str = Field(default="", max_length=300)
    bengali: str = Field(default="", max_length=300)
    example: str = Field(default="", max_length=600)
    region: str = Field(default="", max_length=120)
    note: str = Field(default="", max_length=1000)
    audio_file_id: Optional[str] = Field(default=None, max_length=60)


def _valid_tz(tz: str) -> str:
    from zoneinfo import ZoneInfo
    try:
        ZoneInfo(tz)
        return tz
    except Exception:
        return "Asia/Kolkata"


@router.patch("/me/settings")
async def update_settings(body: SettingsIn, user=Depends(get_current_user)):
    upd = {}
    for k, v in body.model_dump(exclude_none=True).items():
        if k == "timezone":
            v = _valid_tz(v)
        if k == "notifications":
            v = {key: bool(val) for key, val in v.items() if key in ("daily_reminder", "weekly_summary", "achievement_alerts")}
            v = {**(user.get("settings") or {}).get("notifications", {}), **v}
        upd[f"settings.{k}"] = v
    if upd:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": upd})
    return await public_user(await db.users.find_one({"user_id": user["user_id"]}, USER_PUBLIC))


@router.post("/me/onboarding")
async def onboarding(body: OnboardingIn, user=Depends(get_current_user)):
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {
        "settings.interface_lang": body.interface_lang, "settings.direction": body.direction,
        "settings.daily_goal": body.daily_goal, "settings.timezone": _valid_tz(body.timezone), "onboarded": True}})
    return await public_user(await db.users.find_one({"user_id": user["user_id"]}, USER_PUBLIC))


@router.patch("/me/profile")
async def update_profile(body: ProfileIn, user=Depends(get_current_user)):
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"name": body.name.strip()}})
    return await public_user(await db.users.find_one({"user_id": user["user_id"]}, USER_PUBLIC))


@router.delete("/me")
async def delete_account(body: DeleteIn, request: Request, user=Depends(get_current_user)):
    if body.confirm != "DELETE":
        raise HTTPException(status_code=400, detail="Type DELETE to confirm")
    uid = user["user_id"]
    for coll in ("user_sessions", "user_progress", "xp_events", "user_words", "user_achievements", "conversation_progress",
                 "goal_days", "daily_challenges", "password_reset_tokens"):
        await db[coll].delete_many({"user_id": uid})
    await db.recordings.delete_many({"user_id": uid})
    await db.files.update_many({"owner_id": uid, "kind": {"$in": ["user_recording", "contribution_audio"]}},
                               {"$set": {"is_deleted": True}})
    await db.contributions.delete_many({"user_id": uid, "status": {"$ne": "approved"}})
    await db.contributions.update_many({"user_id": uid}, {"$set": {"user_id": "deleted_user", "user_name": "Former member"}})
    await db.users.delete_one({"user_id": uid})
    resp = Response(content='{"ok": true}', media_type="application/json")
    clear_auth_cookies(resp)
    return resp


@router.get("/me/words")
async def my_words(kind: Literal["favourites", "recent", "revision"] = "recent", user=Depends(get_current_user)):
    q = {"user_id": user["user_id"]}
    sort = [("last_seen", -1)]
    if kind == "favourites":
        q["favourite"] = True
    elif kind == "revision":
        q["$or"] = [{"due_at": {"$lte": utcnow()}}, {"wrong": {"$gte": 1}, "box": {"$lte": 1}}]
        sort = [("due_at", 1)]
    else:
        q["correct"] = {"$gte": 1}
    rows = await db.user_words.find(q, {"_id": 0}).sort(sort).to_list(200)
    entries = {e["vocab_id"]: e async for e in db.vocabulary.find(
        {"vocab_id": {"$in": [r["vocab_id"] for r in rows]}, "status": {"$ne": "draft"}}, {"_id": 0})}
    return [{**public_entry(entries[r["vocab_id"]]), "favourite": r.get("favourite", False), "box": r.get("box", 0),
             "wrong": r.get("wrong", 0), "due_at": r.get("due_at")} for r in rows if r["vocab_id"] in entries]


@router.get("/me/favourite-ids")
async def favourite_ids(user=Depends(get_current_user)):
    return [r["vocab_id"] async for r in db.user_words.find({"user_id": user["user_id"], "favourite": True}, {"vocab_id": 1})]


@router.post("/me/favourites/{vocab_id}")
async def toggle_favourite(vocab_id: str, user=Depends(get_current_user)):
    if not await db.vocabulary.find_one({"vocab_id": vocab_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Word not found")
    w = await db.user_words.find_one({"user_id": user["user_id"], "vocab_id": vocab_id}, {"_id": 0})
    fav = not (w or {}).get("favourite", False)
    await db.user_words.update_one({"user_id": user["user_id"], "vocab_id": vocab_id},
                                   {"$set": {"favourite": fav},
                                    "$setOnInsert": {"user_id": user["user_id"], "vocab_id": vocab_id, "box": 0,
                                                     "correct": 0, "wrong": 0, "first_seen": utcnow(), "last_seen": utcnow()}},
                                   upsert=True)
    return {"vocab_id": vocab_id, "favourite": fav}


async def store_file(file: UploadFile, kind: str, owner_id: str, max_size: int, allowed_prefix: tuple) -> dict:
    ctype = (file.content_type or "").split(";")[0].strip().lower()
    if not ctype.startswith(allowed_prefix):
        raise HTTPException(status_code=400, detail="Unsupported file type")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(data) > max_size:
        raise HTTPException(status_code=413, detail=f"File too large (max {max_size // (1024 * 1024)} MB)")
    ext = {"audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav",
           "audio/x-wav": "wav", "audio/aac": "aac", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp",
           "image/gif": "gif"}.get(ctype, "bin")
    path = f"{APP_NAME}/{kind}/{owner_id}/{uuid.uuid4()}.{ext}"
    try:
        result = await put_object(path, data, ctype)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Could not store the file right now ({type(e).__name__})")
    doc = {"file_id": new_id("file"), "storage_path": result["path"], "kind": kind, "owner_id": owner_id,
           "content_type": ctype, "size": len(data), "original_filename": (file.filename or "")[:120],
           "is_deleted": False, "created_at": utcnow()}
    await db.files.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.post("/files/upload")
async def upload_file(kind: Literal["vocab_audio", "illustration", "contribution_audio"] = Form(...),
                      file: UploadFile = File(...), user=Depends(get_current_user)):
    if kind in STAFF_KINDS and user.get("role") not in ("admin", "reviewer"):
        raise HTTPException(status_code=403, detail="Only reviewers can upload course media")
    if kind == "illustration":
        doc = await store_file(file, kind, user["user_id"], MAX_IMAGE, ("image/",))
    else:
        doc = await store_file(file, kind, user["user_id"], MAX_AUDIO, ("audio/",))
    return {"file_id": doc["file_id"], "content_type": doc["content_type"], "size": doc["size"]}


@router.get("/files/{file_id}")
async def download_file(file_id: str, user=Depends(get_optional_user)):
    rec = await db.files.find_one({"file_id": file_id, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(status_code=404, detail="File not found")
    if rec["kind"] not in PUBLIC_KINDS:
        if not user or (user["user_id"] != rec["owner_id"] and user.get("role") not in ("admin", "reviewer")):
            raise HTTPException(status_code=403, detail="This recording is private")
    try:
        data, _ = await get_object(rec["storage_path"])
    except Exception:
        raise HTTPException(status_code=502, detail="Could not load the file right now")
    cache = "public, max-age=86400" if rec["kind"] in PUBLIC_KINDS else "private, no-store"
    return Response(content=data, media_type=rec["content_type"], headers={"Cache-Control": cache})


@router.get("/me/recordings")
async def list_recordings(user=Depends(get_current_user)):
    return await db.recordings.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)


@router.post("/me/recordings")
async def save_recording(file: UploadFile = File(...), label: str = Form("", max_length=200),
                         vocab_id: str = Form("", max_length=60), user=Depends(get_current_user)):
    if not (user.get("settings") or {}).get("recording_consent"):
        raise HTTPException(status_code=403, detail="Please give consent before saving recordings to your account")
    if await db.recordings.count_documents({"user_id": user["user_id"]}) >= 100:
        raise HTTPException(status_code=400, detail="You can keep up to 100 saved recordings. Delete some to save more.")
    doc = await store_file(file, "user_recording", user["user_id"], MAX_AUDIO, ("audio/",))
    rec = {"recording_id": new_id("rec"), "user_id": user["user_id"], "file_id": doc["file_id"], "label": label,
           "vocab_id": vocab_id or None, "size": doc["size"], "created_at": utcnow()}
    await db.recordings.insert_one(rec)
    rec.pop("_id", None)
    return rec


@router.delete("/me/recordings/{recording_id}")
async def delete_recording(recording_id: str, user=Depends(get_current_user)):
    rec = await db.recordings.find_one({"recording_id": recording_id, "user_id": user["user_id"]}, {"_id": 0})
    if not rec:
        raise HTTPException(status_code=404, detail="Recording not found")
    await db.files.update_one({"file_id": rec["file_id"]}, {"$set": {"is_deleted": True}})
    await db.recordings.delete_one({"recording_id": recording_id})
    return {"ok": True}


@router.post("/contributions")
async def create_contribution(body: ContributionIn, user=Depends(get_current_user)):
    data = body.model_dump()
    if body.type == "new_word" and not (body.santali.strip() and (body.english.strip() or body.bengali.strip())):
        raise HTTPException(status_code=400, detail="A new word needs the Ol Chiki spelling and an English or Bengali meaning")
    if body.type in ("alt_translation", "example", "correction", "audio") and not body.vocab_id:
        raise HTTPException(status_code=400, detail="Please choose the word this suggestion is about")
    if body.type == "audio" and not body.audio_file_id:
        raise HTTPException(status_code=400, detail="Please record or upload the pronunciation")
    if body.type in ("alt_translation", "correction") and not any(data[k].strip() for k in ("santali", "roman", "english", "bengali", "note")):
        raise HTTPException(status_code=400, detail="Please describe your suggestion")
    if body.type == "example" and not body.example.strip():
        raise HTTPException(status_code=400, detail="Please write the example sentence")
    if body.vocab_id and not await db.vocabulary.find_one({"vocab_id": body.vocab_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Word not found")
    if body.audio_file_id and not await db.files.find_one({"file_id": body.audio_file_id, "owner_id": user["user_id"]}, {"_id": 1}):
        raise HTTPException(status_code=400, detail="Audio file not found")
    pending = await db.contributions.count_documents({"user_id": user["user_id"], "status": "pending"})
    if pending >= 50:
        raise HTTPException(status_code=429, detail="You have many suggestions waiting for review. Please wait for reviewers.")
    doc = {"contribution_id": new_id("ctb"), "user_id": user["user_id"], "user_name": user.get("name"), **data,
           "status": "pending", "review_note": "", "reviewed_by": None, "reviewed_at": None, "created_at": utcnow()}
    await db.contributions.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.get("/me/contributions")
async def my_contributions(user=Depends(get_current_user)):
    return await db.contributions.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)


@router.get("/vocabulary-search")
async def vocab_quick_search(q: str = Query("", max_length=60), user=Depends(get_current_user)):
    import re
    if not q.strip():
        return []
    rx = {"$regex": re.escape(q.strip()), "$options": "i"}
    docs = await db.vocabulary.find({"$or": [{"santali": rx}, {"roman": rx}, {"english": rx}, {"bengali": rx}]},
                                    NO_ID).limit(10).to_list(10)
    return [public_entry(d) for d in docs]
