import hashlib
import os
import uuid

from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError
from emergentintegrations.llm.openai import OpenAITextToSpeech

from core import db, utcnow, new_id
from storage import put_object, APP_NAME

LANG_FIELD = {"sat": "santali", "en": "english", "bn": "bengali"}
TTS_MODEL, TTS_VOICE = "tts-1", "nova"
DAILY_TTS_LIMIT = 150
EMPTY_AUDIO = {"sat": [], "en": [], "bn": []}


def spoken_text(word: dict, lang: str) -> str:
    return (word.get(LANG_FIELD[lang]) or "").strip()


def matches_word(rec: dict, word: dict) -> bool:
    if rec["lang"] == "sat":
        return rec.get("santali") == word.get("santali") and rec.get("roman") == word.get("roman")
    return rec.get("text") == spoken_text(word, rec["lang"])


def snapshot(word: dict, lang: str) -> dict:
    return {"santali": word.get("santali") or "", "roman": word.get("roman") or "", "text": spoken_text(word, lang)}


async def sync_word_audio(vocab_id: str):
    word = await db.vocabulary.find_one({"vocab_id": vocab_id}, {"_id": 0})
    if not word:
        return
    recs = await db.vocab_audio.find({"vocab_id": vocab_id, "status": "verified", "source": "native_speaker"},
                                     {"_id": 0}).sort("created_at", 1).to_list(50)
    audio = {lang: [] for lang in LANG_FIELD}
    for r in recs:
        if matches_word(r, word):
            audio[r["lang"]].append({k: r.get(k) for k in ("audio_id", "file_id", "region", "speaker", "source")})
    first = audio["sat"][0]["file_id"] if audio["sat"] else None
    await db.vocabulary.update_one({"vocab_id": vocab_id}, {"$set": {"audio": audio, "audio_file_id": first}})


async def flag_changed_spelling(old: dict, new: dict):
    changed = [lang for lang in LANG_FIELD if not matches_word({**snapshot(old, lang), "lang": lang}, new)]
    if changed:
        await db.vocab_audio.update_many(
            {"vocab_id": old["vocab_id"], "lang": {"$in": changed}, "status": "verified"},
            {"$set": {"status": "pending", "note": "The word's spelling changed. Listen again and re-verify.",
                      "verified_by": None, "verified_at": None, "updated_at": utcnow()}})
    await sync_word_audio(old["vocab_id"])


async def ensure_audio_fields():
    await db.vocabulary.update_many({"audio": {"$exists": False}}, {"$set": {"audio": EMPTY_AUDIO}})


async def tts_file(text: str, lang: str, user_id: str) -> dict:
    text = " ".join(text.split())[:300]
    key = hashlib.sha256(f"{TTS_MODEL}|{TTS_VOICE}|{lang}|{text}".encode()).hexdigest()
    hit = await db.tts_cache.find_one({"key": key}, {"_id": 0})
    if hit:
        return hit
    today = utcnow().date().isoformat()
    if await db.tts_cache.count_documents({"created_by": user_id, "date": today}) >= DAILY_TTS_LIMIT:
        raise HTTPException(status_code=429, detail="Daily voice limit reached. Please try again tomorrow.")
    try:
        tts = OpenAITextToSpeech(api_key=os.environ["EMERGENT_LLM_KEY"])
        data = await tts.generate_speech(text=text, model=TTS_MODEL, voice=TTS_VOICE, response_format="mp3")
        result = await put_object(f"{APP_NAME}/ai_tts/{lang}/{uuid.uuid4()}.mp3", data, "audio/mpeg")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"The AI voice is unavailable right now ({type(e).__name__})")
    file_id = new_id("file")
    await db.files.insert_one({"file_id": file_id, "storage_path": result["path"], "kind": "ai_tts", "owner_id": "system",
                               "content_type": "audio/mpeg", "size": len(data), "original_filename": "",
                               "is_deleted": False, "created_at": utcnow()})
    doc = {"key": key, "lang": lang, "text": text, "file_id": file_id, "source": "ai_voice", "model": TTS_MODEL,
           "created_by": user_id, "date": today, "created_at": utcnow()}
    try:
        await db.tts_cache.insert_one(doc)
    except DuplicateKeyError:
        return await db.tts_cache.find_one({"key": key}, {"_id": 0})
    doc.pop("_id", None)
    return doc
