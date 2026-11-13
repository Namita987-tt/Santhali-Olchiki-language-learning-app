import random
from datetime import timedelta, date
from typing import List, Optional, Literal

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel, Field

from core import db, NO_ID, MAX_HEARTS, get_current_user, refresh_hearts, utcnow, local_today, as_aware
from gamify import award_xp, daily_missions, weekly_challenge, BADGES, badge_stats
from content_routes import (course_path, flat_lessons, lesson_state, parse_direction, course_target, known_for,
                            entries_by_ids, vocab_pool, word_of_day)
from exercises import build_review

router = APIRouter(tags=["progress"])
INTERVALS = [0, 1, 2, 4, 7, 15, 30]


class ResultItem(BaseModel):
    vocab_id: Optional[str] = Field(default=None, max_length=60)
    correct: bool


class CompleteIn(BaseModel):
    results: List[ResultItem] = Field(default_factory=list, max_length=200)
    correct: int = Field(ge=0, le=200)
    total: int = Field(ge=1, le=200)


class PracticeCompleteIn(CompleteIn):
    mode: Literal["review", "daily"]


class ConversationCompleteIn(BaseModel):
    correct: int = Field(ge=0, le=50)
    total: int = Field(ge=1, le=50)


class SpeakingIn(BaseModel):
    label: str = Field(default="", max_length=200)


async def update_srs(user: dict, results: List[ResultItem]):
    agg = {}
    for r in results:
        if r.vocab_id:
            agg[r.vocab_id] = agg.get(r.vocab_id, True) and r.correct
    valid = {d["vocab_id"] async for d in db.vocabulary.find({"vocab_id": {"$in": list(agg)}}, {"vocab_id": 1})}
    now = utcnow()
    for vid, ok in agg.items():
        if vid not in valid:
            continue
        w = await db.user_words.find_one({"user_id": user["user_id"], "vocab_id": vid}, {"_id": 0}) or {}
        box = min(w.get("box", 0) + 1, 6) if ok else 0
        due = now + (timedelta(days=INTERVALS[box]) if ok else timedelta(minutes=10))
        await db.user_words.update_one(
            {"user_id": user["user_id"], "vocab_id": vid},
            {"$set": {"box": box, "due_at": due, "last_seen": now, "last_result": ok},
             "$inc": {"correct": 1 if ok else 0, "wrong": 0 if ok else 1},
             "$setOnInsert": {"user_id": user["user_id"], "vocab_id": vid, "favourite": False, "first_seen": now}},
            upsert=True)


@router.post("/lessons/{lesson_id}/complete")
async def complete_lesson(lesson_id: str, body: CompleteIn, user=Depends(get_current_user)):
    lesson = await db.lessons.find_one({"lesson_id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    if await lesson_state(lesson, user) in ("locked", "empty", "link"):
        raise HTTPException(status_code=403, detail="This lesson is not available yet.")
    correct = min(body.correct, body.total)
    accuracy = round(correct / body.total, 3)
    prev = await db.user_progress.find_one({"user_id": user["user_id"], "lesson_id": lesson_id}, {"_id": 0})
    xp = 5 + min(correct, 15) + (5 if accuracy == 1 else 0)
    if prev:
        xp = max(3, xp // 2)
    await db.user_progress.update_one(
        {"user_id": user["user_id"], "lesson_id": lesson_id},
        {"$set": {"completed_at": utcnow(), "course_slug": lesson["course_slug"], "unit_id": lesson["unit_id"],
                  "best_accuracy": max(accuracy, (prev or {}).get("best_accuracy", 0))},
         "$inc": {"attempts": 1, "xp_earned": xp},
         "$setOnInsert": {"user_id": user["user_id"], "lesson_id": lesson_id, "first_completed_at": utcnow()}},
        upsert=True)
    await update_srs(user, body.results)
    award = await award_xp(user, xp, "lesson", {"lesson_id": lesson_id, "accuracy": accuracy})
    return {**award, "accuracy": accuracy, "correct": correct, "total": body.total, "first_time": prev is None}


@router.post("/me/hearts/lose")
async def lose_heart(user=Depends(get_current_user)):
    h = await refresh_hearts(user)
    count = max(0, h["count"] - 1)
    upd = utcnow() if h["count"] >= MAX_HEARTS else h["updated_at"]
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"hearts": {"count": count, "updated_at": upd}}})
    user["hearts"] = {"count": count, "updated_at": upd}
    out = await refresh_hearts(user)
    out.pop("updated_at", None)
    return out


async def practice_target(user: dict) -> tuple:
    target, _ = parse_direction(user)
    return target, known_for(user, target)


@router.get("/practice/review")
async def practice_review(user=Depends(get_current_user)):
    uid = user["user_id"]
    target, known = await practice_target(user)
    due = await db.user_words.find({"user_id": uid, "due_at": {"$lte": utcnow()}}, {"_id": 0}).sort("due_at", 1).to_list(12)
    ids = [w["vocab_id"] for w in due]
    if len(ids) < 6:
        extra = await db.user_words.find({"user_id": uid, "vocab_id": {"$nin": ids}}, {"_id": 0}).sort(
            [("wrong", -1), ("box", 1), ("last_seen", -1)]).to_list(8 - len(ids))
        ids += [w["vocab_id"] for w in extra]
    entries = await entries_by_ids(ids)
    field = "santali" if target == "sat" else "english"
    if entries and not any(e.get(field) for e in entries):
        target = "en" if target == "sat" else "sat"
        known = known_for(user, target)
    if not entries:
        return {"mode": "review", "exercises": [], "empty": True, "due_count": 0}
    pool = entries + await vocab_pool(target, list({e["category"] for e in entries}))
    exercises = build_review(entries, target, known, pool, random.Random(), mode="review")
    return {"mode": "review", "exercises": exercises, "empty": not exercises, "due_count": len(due), "target": target, "known": known}


@router.get("/practice/daily")
async def practice_daily(user=Depends(get_current_user)):
    uid, today = user["user_id"], local_today(user)
    target, known = await practice_target(user)
    claimed = bool(await db.daily_challenges.find_one({"user_id": uid, "date": today}))
    wod = await word_of_day(target, today)
    learned = await db.user_words.find({"user_id": uid}, {"_id": 0}).sort("last_seen", -1).to_list(20)
    ids = ([wod["vocab_id"]] if wod else []) + [w["vocab_id"] for w in learned]
    entries = await entries_by_ids(list(dict.fromkeys(ids)))
    field = "santali" if target == "sat" else "english"
    entries = [e for e in entries if e.get(field) and e["category"] not in ("alphabet",)]
    rng = random.Random(f"{uid}:{today}")
    if len(entries) < 5:
        pool = await vocab_pool(target, ["greetings", "numbers", "family", "animals"], limit=30)
        rng.shuffle(pool)
        for e in pool:
            if e["vocab_id"] not in {x["vocab_id"] for x in entries}:
                entries.append(e)
            if len(entries) >= 6:
                break
    pool = entries + await vocab_pool(target, list({e["category"] for e in entries}))
    exercises = build_review(entries[:8], target, known, pool, rng, limit=6, mode="daily")
    return {"mode": "daily", "exercises": exercises, "claimed": claimed, "word_of_day": wod, "empty": not exercises,
            "target": target, "known": known}


@router.post("/practice/complete")
async def practice_complete(body: PracticeCompleteIn, user=Depends(get_current_user)):
    await update_srs(user, body.results)
    correct = min(body.correct, body.total)
    heart_restored, already = False, False
    if body.mode == "daily":
        today = local_today(user)
        res = await db.daily_challenges.update_one({"user_id": user["user_id"], "date": today},
                                                   {"$setOnInsert": {"user_id": user["user_id"], "date": today,
                                                                     "correct": correct, "total": body.total,
                                                                     "created_at": utcnow()}}, upsert=True)
        already = res.upserted_id is None
        xp = 0 if already else 5 + min(correct, 10) * 2
    else:
        xp = 3 + min(correct, 12)
        h = await refresh_hearts(user)
        if h["count"] < MAX_HEARTS:
            await db.users.update_one({"user_id": user["user_id"]},
                                      {"$set": {"hearts": {"count": h["count"] + 1, "updated_at": h["updated_at"]}}})
            heart_restored = True
    award = await award_xp(user, xp, body.mode)
    return {**award, "accuracy": round(correct / body.total, 3), "correct": correct, "total": body.total,
            "heart_restored": heart_restored, "already_claimed": already}


@router.post("/conversations/{cid}/complete")
async def complete_conversation(cid: str, body: ConversationCompleteIn, user=Depends(get_current_user)):
    if not await db.conversations.find_one({"conversation_id": cid}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Conversation not found")
    prev = await db.conversation_progress.find_one({"user_id": user["user_id"], "conversation_id": cid})
    await db.conversation_progress.update_one(
        {"user_id": user["user_id"], "conversation_id": cid},
        {"$set": {"completed_at": utcnow()}, "$inc": {"attempts": 1},
         "$setOnInsert": {"user_id": user["user_id"], "conversation_id": cid}}, upsert=True)
    correct = min(body.correct, body.total)
    xp = 5 + correct * 2 if not prev else 2
    award = await award_xp(user, xp, "conversation", {"conversation_id": cid})
    return {**award, "correct": correct, "total": body.total, "first_time": prev is None}


@router.post("/me/speaking-practice")
async def speaking_practice(body: SpeakingIn, user=Depends(get_current_user)):
    today = local_today(user)
    n = await db.xp_events.count_documents({"user_id": user["user_id"], "date": today, "reason": "speaking"})
    xp = 2 if n < 5 else 0
    award = await award_xp(user, xp, "speaking", {"label": body.label})
    return {**award, "capped": xp == 0}


@router.get("/home")
async def home(user=Depends(get_current_user)):
    target, _ = parse_direction(user)
    slug = "santhali" if target == "sat" else "english"
    path = await course_path(slug, user)
    lessons = flat_lessons(path)
    playable = [lsn for lsn in lessons if lsn["state"] in ("completed", "current", "locked")]
    completed = [lsn for lsn in playable if lsn["state"] == "completed"]
    current = next((lsn for lsn in lessons if lsn["state"] == "current"), None)
    unit_title = None
    if current:
        unit_title = next((u["title"] for u in path if u["unit_id"] == current["unit_id"]), None)
    today = local_today(user)
    events = await db.xp_events.find({"user_id": user["user_id"], "date": today}, {"_id": 0}).to_list(1000)
    earned = await db.user_achievements.find({"user_id": user["user_id"]}, {"_id": 0}).sort("earned_at", -1).to_list(50)
    bmap = {b["badge_id"]: b for b in BADGES}
    return {
        "course_slug": slug,
        "lessons_completed": await db.user_progress.count_documents({"user_id": user["user_id"]}),
        "course_progress": {"completed": len(completed), "total": len(playable)},
        "continue_lesson": {**current, "unit_title": unit_title} if current else None,
        "today_xp": sum(e["amount"] for e in events),
        "daily_goal": (user.get("settings") or {}).get("daily_goal", 20),
        "word_of_day": await word_of_day(target, today),
        "missions": await daily_missions(user),
        "weekly": await weekly_challenge(user),
        "daily_claimed": bool(await db.daily_challenges.find_one({"user_id": user["user_id"], "date": today})),
        "review_due": await db.user_words.count_documents({"user_id": user["user_id"], "due_at": {"$lte": utcnow()}}),
        "words_learned": await db.user_words.count_documents({"user_id": user["user_id"], "correct": {"$gte": 1}}),
        "badges_earned": len(earned),
        "badges_total": len(BADGES),
        "recent_badges": [{**bmap[e["badge_id"]], "earned_at": e["earned_at"]} for e in earned[:3] if e["badge_id"] in bmap],
    }


@router.get("/me/xp-history")
async def xp_history(days: int = Query(14, ge=1, le=60), user=Depends(get_current_user)):
    today = date.fromisoformat(local_today(user))
    start = (today - timedelta(days=days - 1)).isoformat()
    rows = await db.xp_events.aggregate([
        {"$match": {"user_id": user["user_id"], "date": {"$gte": start}}},
        {"$group": {"_id": "$date", "xp": {"$sum": "$amount"}}}]).to_list(100)
    by = {r["_id"]: r["xp"] for r in rows}
    series = [{"date": (today - timedelta(days=i)).isoformat()} for i in range(days - 1, -1, -1)]
    for s in series:
        s["xp"] = by.get(s["date"], 0)
    recent = await db.xp_events.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(15)
    return {"series": series, "recent": [{k: e.get(k) for k in ("amount", "reason", "date", "created_at")} for e in recent]}


@router.get("/me/achievements")
async def achievements(user=Depends(get_current_user)):
    earned = {e["badge_id"]: e["earned_at"] async for e in db.user_achievements.find({"user_id": user["user_id"]}, {"_id": 0})}
    stats = await badge_stats(user)
    return [{**b, "progress": min(stats[b["badge_id"]], b["target"]), "earned": b["badge_id"] in earned,
             "earned_at": earned.get(b["badge_id"])} for b in BADGES]


@router.get("/me/progress-summary")
async def progress_summary(user=Depends(get_current_user)):
    out = {}
    for slug in ("santhali", "english"):
        lessons = flat_lessons(await course_path(slug, user))
        playable = [x for x in lessons if x["state"] in ("completed", "current", "locked")]
        out[slug] = {"completed": sum(1 for x in playable if x["state"] == "completed"), "total": len(playable)}
    out["words_learned"] = await db.user_words.count_documents({"user_id": user["user_id"], "correct": {"$gte": 1}})
    out["favourites"] = await db.user_words.count_documents({"user_id": user["user_id"], "favourite": True})
    out["conversations"] = await db.conversation_progress.count_documents({"user_id": user["user_id"]})
    created = as_aware(user.get("created_at"))
    out["member_since"] = created.isoformat() if created else None
    return out
