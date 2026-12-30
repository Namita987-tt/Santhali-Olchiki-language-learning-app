import json
import os
import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

from core import db, get_current_user, require_admin, utcnow, new_id, logger
from exercises import public_entry

router = APIRouter(tags=["ai"])
PROVIDER, MODEL = "openai", "gpt-5.4"
DAILY_ASK_LIMIT = 40
HISTORY_MESSAGES = 16
AI_LABEL = "AI suggestion. Needs review by a fluent speaker."

JILI_PROMPT = """You are Jili, a warm, encouraging parrot tutor inside the "Johar Language" app, which teaches Santhali (Santali, written in the Ol Chiki script) and English to Bengali, English and Santhali speakers.
Rules:
- Reply in {lang_name}. Keep answers short (under 150 words), friendly and simple; some learners are children.
- Help with meanings, grammar, Ol Chiki letters, everyday phrases and study tips for Santhali and English.
- For Santhali words and spellings, prefer the entries from the app's word library listed below, and mention when an entry is still "needs review".
- If a Santhali word is not in the library, say clearly that you are not certain, mark your best guess as unverified, and suggest checking with a fluent speaker or elder.
- Never claim to know exactly how a Santhali word sounds. Tell learners to listen to verified native-speaker recordings in the Words library.
- Respect Santal culture and note that words and traditions vary by region and community.
- Politely decline topics unrelated to language learning or culture.
App word library matches:
{matches}"""
LANG_NAMES = {"en": "simple English", "bn": "simple Bengali (বাংলা)", "sat": "simple English, adding Ol Chiki where helpful"}


class AskIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


class SuggestIn(BaseModel):
    english: str = Field(default="", max_length=200)
    bengali: str = Field(default="", max_length=200)
    santali: str = Field(default="", max_length=200)
    roman: str = Field(default="", max_length=200)
    category: str = Field(default="", max_length=40)


def make_chat(session_id: str, system: str, history=()) -> LlmChat:
    msgs = [{"role": "system", "content": system}, *history]
    return LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=session_id, system_message=system,
                   initial_messages=msgs).with_model(PROVIDER, MODEL)


async def library_matches(text: str) -> str:
    tokens = list(dict.fromkeys(t for t in re.findall(r"[\w\u1C50-\u1C7F\u0980-\u09FF']+", text) if len(t) >= 3))[:12]
    if not tokens:
        return "(none)"
    ors = []
    for tok in tokens:
        exact = {"$regex": f"^{re.escape(tok)}$", "$options": "i"}
        ors += [{"english": exact}, {"roman": exact}, {"santali": tok}, {"bengali": tok}]
    docs = await db.vocabulary.find({"$or": ors, "status": {"$in": ["verified", "needs_review"]}}, {"_id": 0}).limit(8).to_list(8)
    lines = [f"- {d.get('santali') or '-'} ({d.get('roman') or '-'}) = {d.get('english') or '-'} / {d.get('bengali') or '-'} [{d['status']}]" for d in docs]
    return "\n".join(lines) or "(none)"


async def own_session(sid: str, user: dict) -> dict:
    s = await db.ask_sessions.find_one({"session_id": sid, "user_id": user["user_id"]}, {"_id": 0})
    if not s:
        raise HTTPException(status_code=404, detail="Chat not found")
    return s


async def used_today(user: dict) -> int:
    return await db.ask_messages.count_documents({"user_id": user["user_id"], "role": "user", "date": utcnow().date().isoformat()})


@router.get("/ask/usage")
async def ask_usage(user=Depends(get_current_user)):
    return {"used": await used_today(user), "limit": DAILY_ASK_LIMIT}


@router.get("/ask/sessions")
async def list_sessions(user=Depends(get_current_user)):
    return await db.ask_sessions.find({"user_id": user["user_id"]}, {"_id": 0}).sort("updated_at", -1).to_list(50)


@router.post("/ask/sessions")
async def create_session(user=Depends(get_current_user)):
    doc = {"session_id": new_id("ask"), "user_id": user["user_id"], "title": "New chat", "created_at": utcnow(), "updated_at": utcnow()}
    await db.ask_sessions.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.get("/ask/sessions/{sid}")
async def get_session(sid: str, user=Depends(get_current_user)):
    s = await own_session(sid, user)
    msgs = await db.ask_messages.find({"session_id": sid}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return {"session": s, "messages": msgs}


@router.delete("/ask/sessions/{sid}")
async def delete_session(sid: str, user=Depends(get_current_user)):
    await own_session(sid, user)
    await db.ask_messages.delete_many({"session_id": sid})
    await db.ask_sessions.delete_one({"session_id": sid})
    return {"ok": True}


def sse(payload: dict) -> str:
    return f"data: {json.dumps(payload, default=str, ensure_ascii=False)}\n\n"


@router.post("/ask/sessions/{sid}/messages")
async def ask_jili(sid: str, body: AskIn, user=Depends(get_current_user)):
    s = await own_session(sid, user)
    if await used_today(user) >= DAILY_ASK_LIMIT:
        raise HTTPException(status_code=429, detail=f"You have asked {DAILY_ASK_LIMIT} questions today. Jili will be back tomorrow!")
    prior = await db.ask_messages.find({"session_id": sid}, {"_id": 0, "role": 1, "content": 1}).sort("created_at", -1).to_list(HISTORY_MESSAGES)
    history = [{"role": m["role"], "content": m["content"]} for m in reversed(prior)]
    text = body.text.strip()
    now = utcnow()
    await db.ask_messages.insert_one({"message_id": new_id("msg"), "session_id": sid, "user_id": user["user_id"], "role": "user",
                                      "content": text, "date": now.date().isoformat(), "created_at": now})
    if s["title"] == "New chat":
        await db.ask_sessions.update_one({"session_id": sid}, {"$set": {"title": text[:60]}})
    lang = (user.get("settings") or {}).get("interface_lang", "en")
    system = JILI_PROMPT.format(lang_name=LANG_NAMES.get(lang, LANG_NAMES["en"]), matches=await library_matches(text))
    chat = make_chat(sid, system, history)

    async def stream():
        parts = []
        try:
            async for ev in chat.stream_message(UserMessage(text=text)):
                if isinstance(ev, TextDelta) and ev.content:
                    parts.append(ev.content)
                    yield sse({"type": "delta", "content": ev.content})
                elif isinstance(ev, StreamDone):
                    break
        except Exception as e:
            logger.error(f"Ask Jili failed: {e}")
            yield sse({"type": "error", "detail": "Jili could not answer right now. Please try again."})
            return
        reply = "".join(parts).strip() or "Sorry, I could not think of an answer. Please ask again."
        msg = {"message_id": new_id("msg"), "session_id": sid, "user_id": user["user_id"], "role": "assistant", "content": reply,
               "source": "ai", "model": MODEL, "date": utcnow().date().isoformat(), "created_at": utcnow()}
        await db.ask_messages.insert_one(msg)
        await db.ask_sessions.update_one({"session_id": sid}, {"$set": {"updated_at": utcnow()}})
        msg.pop("_id", None)
        yield sse({"type": "done", "message": msg})

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


def parse_json(text: str) -> dict:
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise ValueError("no JSON")
    return json.loads(m.group(0))


@router.post("/admin/ai/suggest-word")
async def suggest_word(body: SuggestIn, user=Depends(require_admin)):
    given = {k: v.strip() for k, v in body.model_dump().items() if v.strip()}
    if not any(given.get(k) for k in ("english", "bengali", "santali", "roman")):
        raise HTTPException(status_code=400, detail="Type the word in at least one language first")
    cats = await db.categories.distinct("category_id")
    prompt = (
        "Fill in a vocabulary entry for a Santali (Ol Chiki) / English / Bengali learning app.\n"
        f"Known fields (do not change them): {json.dumps(given, ensure_ascii=False)}\n"
        "Return ONLY a JSON object with keys: english, bengali, santali (Ol Chiki script), roman (Roman transliteration of the Santali), "
        f"category (one of: {', '.join(cats)}), pronunciation_note (one short English tip on saying the Santali word), "
        "example (object with santali, roman, english, bengali: one short simple sentence using the word), "
        'confidence ("high", "medium" or "low" for the Santali parts), notes (short caveats such as regional variants). '
        "If unsure about Santali, still give your best guess and set confidence to low."
    )
    chat = make_chat(new_id("sug"), "You are a careful Santali–Bengali–English lexicographer. Output strict JSON only.")
    try:
        data = parse_json(await chat.send_message(UserMessage(text=prompt)))
    except Exception as e:
        logger.error(f"Word suggestion failed: {e}")
        raise HTTPException(status_code=502, detail="The AI helper could not suggest this word right now. Please try again.")
    ex = data.get("example") if isinstance(data.get("example"), dict) else {}
    clean = {k: str(data.get(k) or "")[:200] for k in ("english", "bengali", "santali", "roman", "category", "pronunciation_note", "notes")}
    clean.update({k: v for k, v in given.items() if k in clean})
    if clean["category"] not in cats:
        clean["category"] = given.get("category", "")
    conf: Literal["high", "medium", "low"] = data.get("confidence") if data.get("confidence") in ("high", "medium", "low") else "low"
    return {"suggestion": {**clean, "example": {k: str(ex.get(k) or "")[:400] for k in ("santali", "roman", "english", "bengali")},
                           "confidence": conf}, "model": MODEL, "label": AI_LABEL}
