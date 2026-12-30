import re
from typing import List, Optional, Literal, Dict

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel, Field

from core import db, require_admin, utcnow, new_id
from exercises import public_entry
from audio_service import EMPTY_AUDIO, flag_changed_spelling, sync_word_audio

router = APIRouter(prefix="/admin", tags=["admin"])
STATUSES = ("draft", "needs_review", "verified")


class Example(BaseModel):
    santali: str = Field(default="", max_length=400)
    roman: str = Field(default="", max_length=400)
    english: str = Field(default="", max_length=400)
    bengali: str = Field(default="", max_length=400)


class VocabIn(BaseModel):
    santali: str = Field(default="", max_length=200)
    roman: str = Field(default="", max_length=200)
    english: str = Field(default="", max_length=200)
    bengali: str = Field(default="", max_length=200)
    category: str = Field(min_length=1, max_length=40)
    difficulty: int = Field(default=1, ge=1, le=3)
    picture: Optional[str] = Field(default=None, max_length=16)
    image_file_id: Optional[str] = Field(default=None, max_length=60)
    example: Example = Field(default_factory=Example)
    pronunciation_note: str = Field(default="", max_length=500)
    region_note: str = Field(default="", max_length=300)
    source_note: str = Field(default="", max_length=300)
    status: Literal[STATUSES] = "draft"
    ai_assisted: bool = False


class StatusIn(BaseModel):
    status: Literal[STATUSES]
    note: str = Field(default="", max_length=500)


class CategoryIn(BaseModel):
    category_id: str = Field(min_length=2, max_length=40, pattern=r"^[a-z0-9_]+$")
    name_en: str = Field(min_length=1, max_length=60)
    name_bn: str = Field(default="", max_length=60)
    icon: str = Field(default="Tag", max_length=40)


class UnitIn(BaseModel):
    course_slug: Literal["santhali", "english"]
    title_en: str = Field(min_length=1, max_length=120)
    title_bn: str = Field(default="", max_length=120)
    order: int = Field(default=99, ge=0, le=999)
    color: Literal["emerald", "terracotta", "gold", "sky", "rose"] = "emerald"


class LessonIn(BaseModel):
    unit_id: str = Field(min_length=1, max_length=60)
    title_en: str = Field(min_length=1, max_length=120)
    title_bn: str = Field(default="", max_length=120)
    order: int = Field(default=99, ge=0, le=999)
    kind: Literal["vocab", "alphabet", "grammar"] = "vocab"
    vocab_ids: List[str] = Field(default_factory=list, max_length=40)
    notes_en: str = Field(default="", max_length=2000)
    notes_bn: str = Field(default="", max_length=2000)


class QuestionIn(BaseModel):
    lesson_id: str = Field(min_length=1, max_length=60)
    type: Literal["mcq", "fill_blank", "sentence_order", "translation", "spelling", "listen_select", "complete_conversation"]
    prompt: str = Field(min_length=1, max_length=500)
    prompt_translation_bn: str = Field(default="", max_length=500)
    options: List[str] = Field(default_factory=list, max_length=6)
    answer: str = Field(min_length=1, max_length=300)
    explanation_en: str = Field(default="", max_length=600)
    explanation_bn: str = Field(default="", max_length=600)
    passage: str = Field(default="", max_length=3000)
    audio_text: str = Field(default="", max_length=300)
    lang: Literal["en", "sat", "bn"] = "en"
    status: Literal["draft", "verified_by_editor"] = "verified_by_editor"


class ConvOption(BaseModel):
    santali: str = Field(default="", max_length=300)
    roman: str = Field(default="", max_length=300)
    english: str = Field(default="", max_length=300)
    bengali: str = Field(default="", max_length=300)
    correct: bool = False


class ConvLine(BaseModel):
    speaker: Literal["jili", "learner"]
    santali: str = Field(default="", max_length=300)
    roman: str = Field(default="", max_length=300)
    english: str = Field(default="", max_length=300)
    bengali: str = Field(default="", max_length=300)
    options: List[ConvOption] = Field(default_factory=list, max_length=5)


class ConversationIn(BaseModel):
    course_slug: Literal["santhali", "english"]
    title_en: str = Field(min_length=1, max_length=120)
    title_bn: str = Field(default="", max_length=120)
    scenario: str = Field(default="custom", max_length=40)
    order: int = Field(default=99, ge=0, le=999)
    status: Literal[STATUSES] = "draft"
    lines: List[ConvLine] = Field(min_length=1, max_length=40)


class ReviewIn(BaseModel):
    action: Literal["approve", "reject"]
    note: str = Field(default="", max_length=500)


def validate_vocab(body: VocabIn):
    if not (body.santali.strip() or body.english.strip()):
        raise HTTPException(status_code=400, detail="Enter at least the Ol Chiki word or the English word")
    if body.status == "verified" and body.santali.strip() and not body.roman.strip():
        raise HTTPException(status_code=400, detail="A verified Santhali entry needs a Roman transliteration")


@router.get("/stats")
async def stats(user=Depends(require_admin)):
    by_status = {s: await db.vocabulary.count_documents({"status": s}) for s in STATUSES}
    return {
        "vocabulary": by_status,
        "vocabulary_total": sum(by_status.values()),
        "santhali_entries": await db.vocabulary.count_documents({"santali": {"$nin": ["", None]}}),
        "with_audio": await db.vocabulary.count_documents({"audio.sat.0": {"$exists": True}}),
        "audio_pending": await db.vocab_audio.count_documents({"status": "pending"}),
        "starter_unverified": await db.vocabulary.count_documents({"source": "starter", "status": {"$ne": "verified"}}),
        "lessons": await db.lessons.count_documents({}),
        "questions": await db.questions.count_documents({}),
        "conversations": await db.conversations.count_documents({}),
        "pending_contributions": await db.contributions.count_documents({"status": "pending"}),
        "users": await db.users.count_documents({}),
    }


@router.get("/vocabulary")
async def admin_vocab(q: str = Query("", max_length=80), status: str = Query("", max_length=20),
                      category: str = Query("", max_length=40), page: int = Query(1, ge=1), limit: int = Query(25, ge=1, le=100),
                      user=Depends(require_admin)):
    query = {}
    if status in STATUSES:
        query["status"] = status
    if category:
        query["category"] = category
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"santali": rx}, {"roman": rx}, {"english": rx}, {"bengali": rx}, {"vocab_id": rx}]
    total = await db.vocabulary.count_documents(query)
    docs = await db.vocabulary.find(query, {"_id": 0}).sort([("updated_at", -1)]).skip((page - 1) * limit).limit(limit).to_list(limit)
    items = [{**public_entry(d), "source": d.get("source"), "source_note": d.get("source_note"),
              "reviewed_by": d.get("reviewed_by"), "reviewed_at": d.get("reviewed_at"),
              "suggestions": d.get("suggestions", []), "status_history": d.get("status_history", [])[-5:]} for d in docs]
    return {"items": items, "total": total, "page": page}


@router.post("/vocabulary")
async def create_vocab(body: VocabIn, user=Depends(require_admin)):
    if body.ai_assisted:
        body.status = "needs_review"
    validate_vocab(body)
    data = body.model_dump(exclude={"ai_assisted"})
    if body.ai_assisted and not body.source_note.strip():
        data["source_note"] = "Drafted with AI suggestions. Check with a fluent speaker."
    doc = {**data, "vocab_id": new_id("v"), "source": "ai_suggested" if body.ai_assisted else "admin", "order": 999,
           "suggestions": [], "audio": EMPTY_AUDIO, "audio_file_id": None,
           "status_history": [{"status": body.status, "by": user["name"], "at": utcnow(), "note": "created"}],
           "reviewed_by": user["name"] if body.status == "verified" else None,
           "reviewed_at": utcnow() if body.status == "verified" else None,
           "created_by": user["user_id"], "created_at": utcnow(), "updated_at": utcnow()}
    await db.vocabulary.insert_one(doc)
    return public_entry(doc)


@router.put("/vocabulary/{vocab_id}")
async def update_vocab(vocab_id: str, body: VocabIn, user=Depends(require_admin)):
    validate_vocab(body)
    old = await db.vocabulary.find_one({"vocab_id": vocab_id}, {"_id": 0})
    if not old:
        raise HTTPException(status_code=404, detail="Word not found")
    if body.ai_assisted and body.status == "verified":
        body.status = "needs_review"
    upd = {**body.model_dump(exclude={"ai_assisted"}), "updated_at": utcnow()}
    push = None
    if body.status != old.get("status"):
        push = {"status_history": {"status": body.status, "by": user["name"], "at": utcnow(), "note": "edited"}}
        upd["reviewed_by"], upd["reviewed_at"] = user["name"], utcnow()
    await db.vocabulary.update_one({"vocab_id": vocab_id}, {"$set": upd, **({"$push": push} if push else {})})
    await flag_changed_spelling(old, {**old, **upd})
    return public_entry(await db.vocabulary.find_one({"vocab_id": vocab_id}, {"_id": 0}))


@router.patch("/vocabulary/{vocab_id}/status")
async def set_status(vocab_id: str, body: StatusIn, user=Depends(require_admin)):
    old = await db.vocabulary.find_one({"vocab_id": vocab_id}, {"_id": 0})
    if not old:
        raise HTTPException(status_code=404, detail="Word not found")
    if body.status == "verified" and old.get("santali") and not old.get("roman"):
        raise HTTPException(status_code=400, detail="Add a Roman transliteration before verifying")
    await db.vocabulary.update_one({"vocab_id": vocab_id}, {
        "$set": {"status": body.status, "reviewed_by": user["name"], "reviewed_at": utcnow(), "review_note": body.note,
                 "updated_at": utcnow()},
        "$push": {"status_history": {"status": body.status, "by": user["name"], "at": utcnow(), "note": body.note}}})
    return {"vocab_id": vocab_id, "status": body.status}


@router.delete("/vocabulary/{vocab_id}")
async def delete_vocab(vocab_id: str, user=Depends(require_admin)):
    res = await db.vocabulary.delete_one({"vocab_id": vocab_id})
    if not res.deleted_count:
        raise HTTPException(status_code=404, detail="Word not found")
    await db.lessons.update_many({}, {"$pull": {"vocab_ids": vocab_id}})
    await db.user_words.delete_many({"vocab_id": vocab_id})
    files = await db.vocab_audio.distinct("file_id", {"vocab_id": vocab_id})
    await db.files.update_many({"file_id": {"$in": files}}, {"$set": {"is_deleted": True}})
    await db.vocab_audio.delete_many({"vocab_id": vocab_id})
    return {"ok": True}


@router.delete("/starter-vocabulary")
async def remove_starter(user=Depends(require_admin)):
    ids = [d["vocab_id"] async for d in db.vocabulary.find({"source": "starter", "status": {"$ne": "verified"},
                                                             "santali": {"$nin": ["", None]}}, {"vocab_id": 1})]
    await db.vocabulary.delete_many({"vocab_id": {"$in": ids}})
    await db.lessons.update_many({}, {"$pull": {"vocab_ids": {"$in": ids}}})
    await db.user_words.delete_many({"vocab_id": {"$in": ids}})
    return {"removed": len(ids)}


@router.post("/categories")
async def create_category(body: CategoryIn, user=Depends(require_admin)):
    if await db.categories.find_one({"category_id": body.category_id}, {"_id": 1}):
        raise HTTPException(status_code=400, detail="Category already exists")
    doc = {"category_id": body.category_id, "name": {"en": body.name_en, "bn": body.name_bn or body.name_en},
           "icon": body.icon, "order": await db.categories.count_documents({})}
    await db.categories.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/categories/{category_id}")
async def update_category(category_id: str, body: CategoryIn, user=Depends(require_admin)):
    res = await db.categories.update_one({"category_id": category_id}, {"$set": {
        "name": {"en": body.name_en, "bn": body.name_bn or body.name_en}, "icon": body.icon}})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Category not found")
    return {"ok": True}


@router.delete("/categories/{category_id}")
async def delete_category(category_id: str, user=Depends(require_admin)):
    if await db.vocabulary.count_documents({"category": category_id}):
        raise HTTPException(status_code=400, detail="Move or delete the words in this category first")
    await db.categories.delete_one({"category_id": category_id})
    return {"ok": True}


@router.get("/units")
async def list_units(course: str = Query("santhali", max_length=20), user=Depends(require_admin)):
    units = await db.units.find({"course_slug": course}, {"_id": 0}).sort("order", 1).to_list(200)
    lessons = await db.lessons.find({"course_slug": course}, {"_id": 0}).sort("order", 1).to_list(2000)
    for u in units:
        u["lessons"] = [lsn for lsn in lessons if lsn["unit_id"] == u["unit_id"]]
    return units


@router.post("/units")
async def create_unit(body: UnitIn, user=Depends(require_admin)):
    doc = {"unit_id": new_id("unit"), "course_slug": body.course_slug, "order": body.order, "color": body.color,
           "title": {"en": body.title_en, "bn": body.title_bn or body.title_en}, "description": {"en": "", "bn": ""},
           "created_at": utcnow()}
    await db.units.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/units/{unit_id}")
async def update_unit(unit_id: str, body: UnitIn, user=Depends(require_admin)):
    res = await db.units.update_one({"unit_id": unit_id}, {"$set": {
        "order": body.order, "color": body.color, "title": {"en": body.title_en, "bn": body.title_bn or body.title_en}}})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Unit not found")
    return {"ok": True}


def lesson_doc(body: LessonIn, unit: dict) -> dict:
    notes = {"en": body.notes_en, "bn": body.notes_bn or body.notes_en} if body.notes_en.strip() else None
    return {"unit_id": body.unit_id, "course_slug": unit["course_slug"], "order": body.order, "kind": body.kind,
            "title": {"en": body.title_en, "bn": body.title_bn or body.title_en},
            "vocab_ids": list(dict.fromkeys(body.vocab_ids)), "notes": notes}


@router.post("/lessons")
async def create_lesson(body: LessonIn, user=Depends(require_admin)):
    unit = await db.units.find_one({"unit_id": body.unit_id}, {"_id": 0})
    if not unit:
        raise HTTPException(status_code=404, detail="Unit not found")
    doc = {**lesson_doc(body, unit), "lesson_id": new_id("les"), "dialogues": [], "link": None, "created_at": utcnow()}
    await db.lessons.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/lessons/{lesson_id}")
async def update_lesson(lesson_id: str, body: LessonIn, user=Depends(require_admin)):
    unit = await db.units.find_one({"unit_id": body.unit_id}, {"_id": 0})
    if not unit:
        raise HTTPException(status_code=404, detail="Unit not found")
    res = await db.lessons.update_one({"lesson_id": lesson_id}, {"$set": lesson_doc(body, unit)})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return await db.lessons.find_one({"lesson_id": lesson_id}, {"_id": 0})


@router.delete("/lessons/{lesson_id}")
async def delete_lesson(lesson_id: str, user=Depends(require_admin)):
    await db.lessons.delete_one({"lesson_id": lesson_id})
    await db.questions.delete_many({"lesson_id": lesson_id})
    return {"ok": True}


@router.get("/questions")
async def list_questions(lesson_id: str = Query(..., max_length=60), user=Depends(require_admin)):
    return await db.questions.find({"lesson_id": lesson_id}, {"_id": 0}).sort("order", 1).to_list(200)


def question_doc(body: QuestionIn) -> dict:
    opts = [o.strip() for o in body.options if o.strip()]
    if body.type in ("mcq", "fill_blank", "listen_select", "complete_conversation"):
        if len(opts) < 2:
            raise HTTPException(status_code=400, detail="Add at least two options")
        if body.answer.strip() not in opts:
            raise HTTPException(status_code=400, detail="The correct answer must be one of the options")
    if body.type == "listen_select" and body.lang == "sat":
        raise HTTPException(status_code=400, detail="Santhali listening needs a verified native recording. Add the word's audio in Word audio instead.")
    if body.type == "listen_select" and not body.audio_text.strip():
        raise HTTPException(status_code=400, detail="Listening questions need the sentence to be spoken")
    expl = {"en": body.explanation_en, "bn": body.explanation_bn or body.explanation_en} if body.explanation_en.strip() else None
    return {"lesson_id": body.lesson_id, "type": body.type, "prompt": body.prompt.strip(), "answer": body.answer.strip(),
            "options": opts, "prompt_translation": {"bn": body.prompt_translation_bn} if body.prompt_translation_bn else {},
            "explanation": expl, "passage": body.passage or None, "audio_text": body.audio_text or None,
            "lang": body.lang, "status": body.status, "distractors": [],
            "answer_lang": "bn" if body.type == "translation" else body.lang}


@router.post("/questions")
async def create_question(body: QuestionIn, user=Depends(require_admin)):
    if not await db.lessons.find_one({"lesson_id": body.lesson_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Lesson not found")
    doc = {**question_doc(body), "question_id": new_id("q"), "order": await db.questions.count_documents({"lesson_id": body.lesson_id}),
           "created_at": utcnow()}
    await db.questions.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/questions/{question_id}")
async def update_question(question_id: str, body: QuestionIn, user=Depends(require_admin)):
    res = await db.questions.update_one({"question_id": question_id}, {"$set": question_doc(body)})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Question not found")
    return await db.questions.find_one({"question_id": question_id}, {"_id": 0})


@router.delete("/questions/{question_id}")
async def delete_question(question_id: str, user=Depends(require_admin)):
    await db.questions.delete_one({"question_id": question_id})
    return {"ok": True}


@router.get("/conversations")
async def admin_conversations(user=Depends(require_admin)):
    return await db.conversations.find({}, {"_id": 0}).sort([("course_slug", -1), ("order", 1)]).to_list(500)


def conversation_doc(body: ConversationIn) -> dict:
    for i, ln in enumerate(body.lines):
        if ln.speaker == "learner":
            if len(ln.options) < 2 or sum(1 for o in ln.options if o.correct) != 1:
                raise HTTPException(status_code=400, detail=f"Line {i + 1}: learner turns need 2+ options with exactly one correct")
        elif not (ln.santali.strip() or ln.english.strip()):
            raise HTTPException(status_code=400, detail=f"Line {i + 1}: Jili's line needs text")
    return {"course_slug": body.course_slug, "scenario": body.scenario, "order": body.order, "status": body.status,
            "title": {"en": body.title_en, "bn": body.title_bn or body.title_en},
            "lines": [ln.model_dump() for ln in body.lines]}


@router.post("/conversations")
async def create_conversation(body: ConversationIn, user=Depends(require_admin)):
    doc = {**conversation_doc(body), "conversation_id": new_id("cv"), "created_at": utcnow()}
    await db.conversations.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/conversations/{cid}")
async def update_conversation(cid: str, body: ConversationIn, user=Depends(require_admin)):
    res = await db.conversations.update_one({"conversation_id": cid}, {"$set": conversation_doc(body)})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return await db.conversations.find_one({"conversation_id": cid}, {"_id": 0})


@router.delete("/conversations/{cid}")
async def delete_conversation(cid: str, user=Depends(require_admin)):
    await db.conversations.delete_one({"conversation_id": cid})
    await db.conversation_progress.delete_many({"conversation_id": cid})
    return {"ok": True}


@router.get("/contributions")
async def list_contributions(status: str = Query("pending", max_length=20), user=Depends(require_admin)):
    q = {"status": status} if status in ("pending", "approved", "rejected") else {}
    docs = await db.contributions.find(q, {"_id": 0}).sort("created_at", -1).to_list(300)
    ids = [d["vocab_id"] for d in docs if d.get("vocab_id")]
    words = {w["vocab_id"]: public_entry(w) async for w in db.vocabulary.find({"vocab_id": {"$in": ids}}, {"_id": 0})}
    for d in docs:
        d["word"] = words.get(d.get("vocab_id"))
    return docs


async def add_contributed_audio(c: dict, vocab_id: str):
    word = await db.vocabulary.find_one({"vocab_id": vocab_id}, {"_id": 0})
    await db.files.update_one({"file_id": c["audio_file_id"]}, {"$set": {"kind": "vocab_audio"}})
    await db.vocab_audio.insert_one({
        "audio_id": new_id("aud"), "vocab_id": vocab_id, "lang": "sat", "file_id": c["audio_file_id"], "source": "native_speaker",
        "speaker": c.get("user_name") or "Community member", "region": c.get("region", ""), "status": "pending",
        "santali": word.get("santali") or "", "roman": word.get("roman") or "", "text": word.get("santali") or "",
        "note": "Community recording. Listen and verify the speaker is fluent.", "uploaded_by": c.get("user_name"),
        "verified_by": None, "verified_at": None, "created_at": utcnow(), "updated_at": utcnow()})
    await sync_word_audio(vocab_id)


@router.post("/contributions/{cid}/review")
async def review_contribution(cid: str, body: ReviewIn, user=Depends(require_admin)):
    c = await db.contributions.find_one({"contribution_id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Contribution not found")
    if c["status"] != "pending":
        raise HTTPException(status_code=400, detail="This contribution was already reviewed")
    created_vocab = None
    if body.action == "approve":
        hist = {"status": "needs_review", "by": user["name"], "at": utcnow(), "note": f"community contribution {cid}"}
        if c["type"] == "new_word":
            created_vocab = new_id("v")
            await db.vocabulary.insert_one({
                "vocab_id": created_vocab, "santali": c["santali"], "roman": c["roman"], "english": c["english"],
                "bengali": c["bengali"], "category": "culture" if not c.get("vocab_id") else "phrases", "difficulty": 1,
                "picture": None, "image_file_id": None, "audio_file_id": None, "audio": EMPTY_AUDIO,
                "example": {"santali": c.get("example", ""), "roman": "", "english": "", "bengali": ""},
                "pronunciation_note": "", "region_note": c.get("region", ""), "status": "needs_review",
                "source": "community", "source_note": f"Suggested by {c.get('user_name') or 'a learner'}",
                "order": 999, "suggestions": [], "status_history": [hist], "created_at": utcnow(), "updated_at": utcnow()})
            if c.get("audio_file_id"):
                await add_contributed_audio(c, created_vocab)
        elif c.get("vocab_id"):
            upd = {"$set": {"status": "needs_review", "updated_at": utcnow()}, "$push": {
                "suggestions": {"contribution_id": cid, "type": c["type"], "santali": c["santali"], "roman": c["roman"],
                                "english": c["english"], "bengali": c["bengali"], "example": c.get("example", ""),
                                "region": c.get("region", ""), "note": c.get("note", ""), "by": c.get("user_name"),
                                "approved_by": user["name"], "at": utcnow()},
                "status_history": hist}}
            await db.vocabulary.update_one({"vocab_id": c["vocab_id"]}, upd)
            if c["type"] == "audio" and c.get("audio_file_id"):
                await add_contributed_audio(c, c["vocab_id"])
    await db.contributions.update_one({"contribution_id": cid}, {"$set": {
        "status": "approved" if body.action == "approve" else "rejected", "review_note": body.note,
        "reviewed_by": user["name"], "reviewed_at": utcnow(), "created_vocab_id": created_vocab}})
    return {"ok": True, "status": "approved" if body.action == "approve" else "rejected", "created_vocab_id": created_vocab}


@router.get("/users")
async def list_users(q: str = Query("", max_length=80), user=Depends(require_admin)):
    query = {}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"email": rx}, {"name": rx}]
    docs = await db.users.find(query, {"_id": 0, "password_hash": 0, "settings": 0}).sort("created_at", -1).to_list(100)
    return [{k: d.get(k) for k in ("user_id", "name", "email", "role", "xp_total", "created_at", "auth_providers")} for d in docs]


@router.get("/export")
async def export_content(user=Depends(require_admin)) -> Dict:
    out = {"exported_at": utcnow().isoformat()}
    for coll in ("categories", "vocabulary", "courses", "units", "lessons", "questions", "conversations", "heritage"):
        out[coll] = await db[coll].find({}, {"_id": 0}).to_list(100000)
    return out
