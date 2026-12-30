import hashlib
import random
import re

from fastapi import APIRouter, HTTPException, Depends, Query

from core import db, NO_ID, get_current_user, get_optional_user, refresh_hearts, local_today, utcnow
from exercises import build_lesson, public_entry, txt

router = APIRouter(tags=["content"])
LEARNER_VISIBLE = {"$ne": "draft"}


def parse_direction(user) -> tuple:
    d = ((user or {}).get("settings") or {}).get("direction") or "sat_via_en"
    target, known = d.split("_via_")
    return target, known


def course_target(slug: str) -> str:
    return "sat" if slug == "santhali" else "en"


def known_for(user, target: str) -> str:
    dt, dk = parse_direction(user)
    if dt == target:
        return dk
    return "bn" if dk == "bn" else "en"


async def entries_by_ids(ids: list, include_drafts=False) -> list:
    if not ids:
        return []
    q = {"vocab_id": {"$in": ids}}
    if not include_drafts:
        q["status"] = LEARNER_VISIBLE
    docs = await db.vocabulary.find(q, {"_id": 0}).to_list(len(ids) + 5)
    by = {d["vocab_id"]: d for d in docs}
    return [by[i] for i in ids if i in by]


async def vocab_pool(target: str, categories: list, limit=80) -> list:
    field = "santali" if target == "sat" else "english"
    q = {"status": LEARNER_VISIBLE, field: {"$nin": ["", None]}}
    same = await db.vocabulary.find({**q, "category": {"$in": categories}}, {"_id": 0}).to_list(limit)
    other = await db.vocabulary.find({**q, "category": {"$nin": categories + ["alphabet", "digits"]}}, {"_id": 0}).to_list(limit)
    return same + other


async def course_path(slug: str, user: dict) -> list:
    units = await db.units.find({"course_slug": slug}, {"_id": 0}).sort("order", 1).to_list(200)
    uorder = {u["unit_id"]: u["order"] for u in units}
    lessons = await db.lessons.find({"course_slug": slug}, {"_id": 0}).to_list(2000)
    lessons.sort(key=lambda lsn: (uorder.get(lsn["unit_id"], 999), lsn.get("order", 0)))
    all_ids = list({v for lsn in lessons for v in lsn.get("vocab_ids", [])})
    field = "santali" if slug == "santhali" else "english"
    visible = {d["vocab_id"] async for d in db.vocabulary.find(
        {"vocab_id": {"$in": all_ids}, "status": LEARNER_VISIBLE, field: {"$nin": ["", None]}}, {"vocab_id": 1})}
    qcounts = {r["_id"]: r["n"] async for r in db.questions.aggregate([
        {"$match": {"lesson_id": {"$in": [lsn["lesson_id"] for lsn in lessons]}, "status": {"$ne": "draft"}}},
        {"$group": {"_id": "$lesson_id", "n": {"$sum": 1}}}])}
    done = {p["lesson_id"]: p async for p in db.user_progress.find({"user_id": user["user_id"], "course_slug": slug}, {"_id": 0})} if user else {}
    found_current = False
    by_unit = {u["unit_id"]: {**u, "lessons": []} for u in units}
    for lsn in lessons:
        n_words = sum(1 for v in lsn.get("vocab_ids", []) if v in visible)
        playable = n_words >= 2 or qcounts.get(lsn["lesson_id"], 0) >= 1
        if lsn.get("kind") == "link":
            state = "link"
        elif not playable:
            state = "empty"
        elif lsn["lesson_id"] in done:
            state = "completed"
        elif not found_current:
            state, found_current = "current", True
        else:
            state = "locked"
        prog = done.get(lsn["lesson_id"]) or {}
        item = {k: lsn.get(k) for k in ("lesson_id", "unit_id", "order", "title", "kind", "link")}
        item.update({"state": state, "word_count": n_words, "question_count": qcounts.get(lsn["lesson_id"], 0),
                     "best_accuracy": prog.get("best_accuracy"), "attempts": prog.get("attempts", 0)})
        if lsn["unit_id"] in by_unit:
            by_unit[lsn["unit_id"]]["lessons"].append(item)
    return [by_unit[u["unit_id"]] for u in units]


def flat_lessons(path: list) -> list:
    return [lsn for u in path for lsn in u["lessons"]]


async def word_of_day(target: str, day: str):
    field = "santali" if target == "sat" else "english"
    q = {"status": LEARNER_VISIBLE, field: {"$nin": ["", None]}, "category": {"$nin": ["alphabet", "digits", "phrases"]}}
    n = await db.vocabulary.count_documents(q)
    if not n:
        return None
    idx = int(hashlib.sha256(f"{day}:{target}".encode()).hexdigest(), 16) % n
    docs = await db.vocabulary.find(q, {"_id": 0}).sort("vocab_id", 1).skip(idx).limit(1).to_list(1)
    return public_entry(docs[0]) if docs else None


@router.get("/categories")
async def categories():
    return await db.categories.find({}, {"_id": 0}).sort("order", 1).to_list(500)


@router.get("/courses")
async def courses():
    out = await db.courses.find({}, {"_id": 0}).sort("order", 1).to_list(20)
    for c in out:
        c["unit_count"] = await db.units.count_documents({"course_slug": c["slug"]})
        c["lesson_count"] = await db.lessons.count_documents({"course_slug": c["slug"]})
    return out


@router.get("/courses/{slug}/path")
async def get_path(slug: str, user=Depends(get_current_user)):
    course = await db.courses.find_one({"slug": slug}, {"_id": 0})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    return {"course": course, "units": await course_path(slug, user)}


async def lesson_state(lesson: dict, user: dict) -> str:
    path = await course_path(lesson["course_slug"], user)
    return next((lsn["state"] for lsn in flat_lessons(path) if lsn["lesson_id"] == lesson["lesson_id"]), "locked")


@router.get("/lessons/{lesson_id}/session")
async def lesson_session(lesson_id: str, user=Depends(get_current_user)):
    lesson = await db.lessons.find_one({"lesson_id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    state = await lesson_state(lesson, user)
    if state == "locked":
        raise HTTPException(status_code=403, detail="Complete the previous lessons to unlock this one.")
    if state in ("empty", "link"):
        raise HTTPException(status_code=400, detail="This lesson is waiting for reviewed content.")
    hearts = await refresh_hearts(user)
    if hearts["count"] <= 0:
        raise HTTPException(status_code=403, detail="no_hearts")
    target = course_target(lesson["course_slug"])
    known = known_for(user, target)
    entries = await entries_by_ids(lesson.get("vocab_ids", []))
    questions = await db.questions.find({"lesson_id": lesson_id, "status": {"$ne": "draft"}}, {"_id": 0}).sort("order", 1).to_list(50)
    pool = entries if lesson.get("kind") == "alphabet" else entries + await vocab_pool(target, list({e["category"] for e in entries}))
    seen = {w["vocab_id"] async for w in db.user_words.find({"user_id": user["user_id"]}, {"vocab_id": 1})}
    rng = random.Random(f"{user['user_id']}:{lesson_id}:{utcnow().timestamp()}")
    exercises = build_lesson(lesson, entries, questions, target, known, pool, seen, rng)
    hearts.pop("updated_at", None)
    return {"lesson": lesson, "exercises": exercises, "hearts": hearts, "mode": "lesson", "target": target, "known": known,
            "state": state}


@router.get("/vocabulary")
async def list_vocabulary(q: str = Query("", max_length=80), category: str = Query("", max_length=40),
                          status: str = Query("", max_length=20), course: str = Query("", max_length=20),
                          page: int = Query(1, ge=1, le=500), limit: int = Query(24, ge=1, le=100)):
    query = {"status": LEARNER_VISIBLE}
    if status in ("verified", "needs_review"):
        query["status"] = status
    if category:
        query["category"] = category
    if course == "santhali":
        query["santali"] = {"$nin": ["", None]}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"santali": rx}, {"roman": rx}, {"english": rx}, {"bengali": rx}]
    total = await db.vocabulary.count_documents(query)
    docs = await db.vocabulary.find(query, {"_id": 0}).sort([("category", 1), ("order", 1)]).skip((page - 1) * limit).limit(limit).to_list(limit)
    return {"items": [public_entry(d) for d in docs], "total": total, "page": page, "limit": limit}


@router.get("/vocabulary/word-of-day")
async def get_word_of_day(user=Depends(get_optional_user)):
    target = parse_direction(user)[0] if user else "sat"
    day = local_today(user) if user else utcnow().date().isoformat()
    return await word_of_day(target, day)


@router.get("/vocabulary/{vocab_id}")
async def get_vocab(vocab_id: str):
    doc = await db.vocabulary.find_one({"vocab_id": vocab_id, "status": LEARNER_VISIBLE}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Word not found")
    return public_entry(doc)


@router.get("/alphabet")
async def alphabet():
    letters = await db.vocabulary.find({"category": "alphabet", "santali": {"$nin": ["", None]}, "status": LEARNER_VISIBLE}, {"_id": 0}).sort("order", 1).to_list(100)
    digits = await db.vocabulary.find({"category": "digits", "status": LEARNER_VISIBLE}, {"_id": 0}).sort("order", 1).to_list(20)
    return {"letters": [public_entry(x) for x in letters], "digits": [public_entry(x) for x in digits]}


@router.get("/conversations")
async def list_conversations(course: str = Query("", max_length=20), user=Depends(get_optional_user)):
    q = {"status": LEARNER_VISIBLE}
    if course:
        q["course_slug"] = course
    docs = await db.conversations.find(q, {"_id": 0}).sort([("course_slug", -1), ("order", 1)]).to_list(500)
    done = set()
    if user:
        done = {p["conversation_id"] async for p in db.conversation_progress.find({"user_id": user["user_id"]}, {"_id": 0})}
    return [{"conversation_id": d["conversation_id"], "course_slug": d["course_slug"], "scenario": d.get("scenario"),
             "title": d["title"], "status": d["status"], "line_count": len(d.get("lines", [])),
             "completed": d["conversation_id"] in done} for d in docs]


@router.get("/conversations/{cid}")
async def get_conversation(cid: str):
    doc = await db.conversations.find_one({"conversation_id": cid, "status": LEARNER_VISIBLE}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return doc


@router.get("/heritage")
async def heritage():
    articles = await db.heritage.find({"status": {"$in": ["published", None]}, "is_deleted": {"$ne": True}}, {"_id": 0}).sort("order", 1).to_list(100)
    culture = await db.vocabulary.find({"category": {"$in": ["culture", "greetings"]}, "santali": {"$nin": ["", None]},
                                        "status": LEARNER_VISIBLE}, {"_id": 0}).to_list(50)
    stats = {
        "verified_words": await db.vocabulary.count_documents({"status": "verified", "santali": {"$nin": ["", None]}}),
        "words_in_review": await db.vocabulary.count_documents({"status": "needs_review", "santali": {"$nin": ["", None]}}),
        "approved_contributions": await db.contributions.count_documents({"status": "approved"}),
        "contributors": len(await db.contributions.distinct("user_id")),
    }
    return {"articles": articles, "culture_words": [public_entry(x) for x in culture], "stats": stats}
