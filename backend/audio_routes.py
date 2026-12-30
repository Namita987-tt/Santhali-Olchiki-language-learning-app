import re
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Query
from pydantic import BaseModel, Field

from core import db, get_current_user, require_admin, utcnow, new_id
from exercises import public_entry
from audio_service import LANG_FIELD, spoken_text, snapshot, sync_word_audio, tts_file
from user_routes import store_file, MAX_AUDIO

router = APIRouter(tags=["audio"])
Lang = Literal["sat", "en", "bn"]
NATIVE_ONLY = "Only recordings of a real, fluent speaker can be added. AI or computer voices are not allowed here."


class TtsIn(BaseModel):
    text: str = Field(min_length=1, max_length=300)
    lang: Lang


class AudioUpdateIn(BaseModel):
    status: Optional[Literal["pending", "verified", "rejected"]] = None
    region: Optional[str] = Field(default=None, max_length=80)
    speaker: Optional[str] = Field(default=None, max_length=80)
    note: Optional[str] = Field(default=None, max_length=300)


def public_rec(r: dict) -> dict:
    keys = ("audio_id", "vocab_id", "lang", "file_id", "source", "speaker", "region", "status", "santali", "roman",
            "text", "note", "uploaded_by", "verified_by", "verified_at", "created_at", "updated_at")
    return {k: r.get(k) for k in keys}


async def get_word(vocab_id: str) -> dict:
    word = await db.vocabulary.find_one({"vocab_id": vocab_id}, {"_id": 0})
    if not word:
        raise HTTPException(status_code=404, detail="Word not found")
    return word


async def get_rec(audio_id: str) -> dict:
    rec = await db.vocab_audio.find_one({"audio_id": audio_id}, {"_id": 0})
    if not rec:
        raise HTTPException(status_code=404, detail="Recording not found")
    return rec


def verified_fields(user: dict, verify: bool) -> dict:
    return {"status": "verified" if verify else "pending", "verified_by": user["name"] if verify else None,
            "verified_at": utcnow() if verify else None}


@router.post("/audio/tts")
async def ai_voice(body: TtsIn, user=Depends(get_current_user)):
    if body.lang == "sat":
        raise HTTPException(status_code=400, detail="Santhali is only played from verified native-speaker recordings.")
    doc = await tts_file(body.text, body.lang, user["user_id"])
    return {"file_id": doc["file_id"], "source": "ai_voice", "lang": doc["lang"]}


@router.get("/admin/audio")
async def admin_audio(q: str = Query("", max_length=80), lang: Lang = "sat",
                      show: Literal["all", "missing", "pending", "verified"] = "all",
                      page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=50), user=Depends(require_admin)):
    base = {LANG_FIELD[lang]: {"$nin": ["", None]}}
    query = dict(base)
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"santali": rx}, {"roman": rx}, {"english": rx}, {"bengali": rx}]
    pending_ids = await db.vocab_audio.distinct("vocab_id", {"lang": lang, "status": "pending"})
    if show == "missing":
        query[f"audio.{lang}.0"] = {"$exists": False}
    elif show == "verified":
        query[f"audio.{lang}.0"] = {"$exists": True}
    elif show == "pending":
        query["vocab_id"] = {"$in": pending_ids}
    total = await db.vocabulary.count_documents(query)
    docs = await db.vocabulary.find(query, {"_id": 0}).sort([("category", 1), ("order", 1)]).skip((page - 1) * limit).limit(limit).to_list(limit)
    recs = await db.vocab_audio.find({"vocab_id": {"$in": [d["vocab_id"] for d in docs]}, "lang": lang}, {"_id": 0}).sort("created_at", 1).to_list(500)
    items = [{"word": public_entry(d), "recordings": [public_rec(r) for r in recs if r["vocab_id"] == d["vocab_id"]]} for d in docs]
    summary = {"words": await db.vocabulary.count_documents(base),
               "verified": await db.vocabulary.count_documents({**base, f"audio.{lang}.0": {"$exists": True}}),
               "pending": len(pending_ids)}
    return {"items": items, "total": total, "page": page, "summary": summary}


@router.post("/admin/vocabulary/{vocab_id}/audio")
async def add_word_audio(vocab_id: str, lang: Lang = Form(...), region: str = Form("", max_length=80),
                         speaker: str = Form("", max_length=80), native_confirmed: bool = Form(False),
                         verify: bool = Form(False), file: UploadFile = File(...), user=Depends(require_admin)):
    word = await get_word(vocab_id)
    if not spoken_text(word, lang):
        raise HTTPException(status_code=400, detail="This word has no text in that language to record")
    if lang == "sat" and not (word.get("roman") or "").strip():
        raise HTTPException(status_code=400, detail="Add the Roman transliteration first so the recording is linked to both spellings")
    if not native_confirmed:
        raise HTTPException(status_code=400, detail=NATIVE_ONLY)
    f = await store_file(file, "vocab_audio", user["user_id"], MAX_AUDIO, ("audio/",))
    rec = {"audio_id": new_id("aud"), "vocab_id": vocab_id, "lang": lang, "file_id": f["file_id"], "source": "native_speaker",
           "speaker": speaker.strip(), "region": region.strip(), **snapshot(word, lang), **verified_fields(user, verify),
           "note": "", "uploaded_by": user["name"], "created_at": utcnow(), "updated_at": utcnow()}
    await db.vocab_audio.insert_one(rec)
    await sync_word_audio(vocab_id)
    return public_rec(rec)


@router.post("/admin/audio/{audio_id}/replace")
async def replace_audio(audio_id: str, file: UploadFile = File(...), native_confirmed: bool = Form(False),
                        verify: bool = Form(False), user=Depends(require_admin)):
    rec = await get_rec(audio_id)
    word = await get_word(rec["vocab_id"])
    if not native_confirmed:
        raise HTTPException(status_code=400, detail=NATIVE_ONLY)
    f = await store_file(file, "vocab_audio", user["user_id"], MAX_AUDIO, ("audio/",))
    await db.files.update_one({"file_id": rec["file_id"]}, {"$set": {"is_deleted": True}})
    upd = {"file_id": f["file_id"], **snapshot(word, rec["lang"]), **verified_fields(user, verify), "note": "",
           "uploaded_by": user["name"], "updated_at": utcnow()}
    await db.vocab_audio.update_one({"audio_id": audio_id}, {"$set": upd})
    await sync_word_audio(rec["vocab_id"])
    return public_rec({**rec, **upd})


@router.patch("/admin/audio/{audio_id}")
async def update_audio(audio_id: str, body: AudioUpdateIn, user=Depends(require_admin)):
    rec = await get_rec(audio_id)
    upd = {k: v.strip() if isinstance(v, str) else v for k, v in body.model_dump(exclude_none=True).items()}
    if body.status:
        word = await get_word(rec["vocab_id"])
        if body.status == "verified" and not spoken_text(word, rec["lang"]):
            raise HTTPException(status_code=400, detail="This word no longer has text in that language")
        upd.update(verified_fields(user, body.status == "verified"))
        upd["status"] = body.status
        if body.status == "verified":
            upd.update(snapshot(word, rec["lang"]))
            upd.setdefault("note", "")
    upd["updated_at"] = utcnow()
    await db.vocab_audio.update_one({"audio_id": audio_id}, {"$set": upd})
    await sync_word_audio(rec["vocab_id"])
    return public_rec({**rec, **upd})


@router.delete("/admin/audio/{audio_id}")
async def delete_audio(audio_id: str, user=Depends(require_admin)):
    rec = await get_rec(audio_id)
    await db.files.update_one({"file_id": rec["file_id"]}, {"$set": {"is_deleted": True}})
    await db.vocab_audio.delete_one({"audio_id": audio_id})
    await sync_word_audio(rec["vocab_id"])
    return {"ok": True}
