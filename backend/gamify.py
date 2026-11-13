from datetime import date, timedelta

from pymongo import ReturnDocument

from core import db, utcnow, new_id, local_today, level_info, NO_ID, USER_PUBLIC

BADGES = [
    {"badge_id": "first_johar", "icon": "HandHeart", "color": "emerald", "target": 1,
     "title": {"en": "First Johar", "bn": "প্রথম জোহার"},
     "description": {"en": "Complete your first lesson", "bn": "তোমার প্রথম পাঠ শেষ করো"}},
    {"badge_id": "olchiki_explorer", "icon": "ScrollText", "color": "terracotta", "target": 3,
     "title": {"en": "Ol Chiki Explorer", "bn": "অল চিকি অভিযাত্রী"},
     "description": {"en": "Complete 3 Ol Chiki script lessons", "bn": "অল চিকি লিপির ৩টি পাঠ শেষ করো"}},
    {"badge_id": "vocab_champion", "icon": "BookOpenCheck", "color": "gold", "target": 25,
     "title": {"en": "Vocabulary Champion", "bn": "শব্দভান্ডার চ্যাম্পিয়ন"},
     "description": {"en": "Learn 25 words", "bn": "২৫টি শব্দ শেখো"}},
    {"badge_id": "english_beginner", "icon": "GraduationCap", "color": "sky", "target": 3,
     "title": {"en": "English Beginner", "bn": "ইংরেজি শিক্ষার্থী"},
     "description": {"en": "Complete 3 English lessons", "bn": "ইংরেজির ৩টি পাঠ শেষ করো"}},
    {"badge_id": "conversation_star", "icon": "MessagesSquare", "color": "rose", "target": 3,
     "title": {"en": "Conversation Star", "bn": "কথোপকথন তারকা"},
     "description": {"en": "Finish 3 conversations with Jili", "bn": "জিলির সাথে ৩টি কথোপকথন শেষ করো"}},
    {"badge_id": "seven_day_learner", "icon": "Flame", "color": "orange", "target": 7,
     "title": {"en": "Seven-Day Learner", "bn": "সাত দিনের শিক্ষার্থী"},
     "description": {"en": "Keep a 7-day learning streak", "bn": "টানা ৭ দিন শেখো"}},
    {"badge_id": "goal_keeper", "icon": "Target", "color": "emerald", "target": 5,
     "title": {"en": "Goal Keeper", "bn": "লক্ষ্য রক্ষক"},
     "description": {"en": "Reach your daily goal on 5 different days", "bn": "৫টি ভিন্ন দিনে দৈনিক লক্ষ্য পূরণ করো"}},
    {"badge_id": "language_guardian", "icon": "ShieldCheck", "color": "terracotta", "target": 1,
     "title": {"en": "Language Guardian", "bn": "ভাষা রক্ষক"},
     "description": {"en": "Have a contribution approved by reviewers", "bn": "তোমার একটি অবদান পর্যালোচকদের অনুমোদন পাক"}},
]


async def update_streak(user: dict, today: str) -> dict:
    s = dict(user.get("streak") or {"current": 0, "longest": 0, "last_active_date": None})
    last = s.get("last_active_date")
    if last == today:
        return s
    yesterday = (date.fromisoformat(today) - timedelta(days=1)).isoformat()
    cur = s.get("current", 0) + 1 if last == yesterday else 1
    s = {"current": cur, "longest": max(s.get("longest", 0), cur), "last_active_date": today}
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"streak": s}})
    user["streak"] = s
    return s


async def xp_on(user_id: str, day: str) -> int:
    rows = await db.xp_events.aggregate([
        {"$match": {"user_id": user_id, "date": day}},
        {"$group": {"_id": None, "xp": {"$sum": "$amount"}}},
    ]).to_list(1)
    return rows[0]["xp"] if rows else 0


async def badge_stats(user: dict) -> dict:
    uid = user["user_id"]
    return {
        "first_johar": await db.user_progress.count_documents({"user_id": uid}),
        "olchiki_explorer": await db.user_progress.count_documents({"user_id": uid, "unit_id": "unit_sat_1"}),
        "vocab_champion": await db.user_words.count_documents({"user_id": uid, "correct": {"$gte": 1}}),
        "english_beginner": await db.user_progress.count_documents({"user_id": uid, "course_slug": "english"}),
        "conversation_star": await db.conversation_progress.count_documents({"user_id": uid}),
        "seven_day_learner": (user.get("streak") or {}).get("longest", 0),
        "goal_keeper": await db.goal_days.count_documents({"user_id": uid}),
        "language_guardian": await db.contributions.count_documents({"user_id": uid, "status": "approved"}),
    }


async def check_badges(user: dict) -> list:
    uid = user["user_id"]
    have = {b["badge_id"] async for b in db.user_achievements.find({"user_id": uid}, {"badge_id": 1})}
    stats = await badge_stats(user)
    earned = []
    for b in BADGES:
        if b["badge_id"] not in have and stats[b["badge_id"]] >= b["target"]:
            await db.user_achievements.update_one(
                {"user_id": uid, "badge_id": b["badge_id"]},
                {"$setOnInsert": {"user_id": uid, "badge_id": b["badge_id"], "earned_at": utcnow()}}, upsert=True)
            earned.append({k: v for k, v in b.items()})
    return earned


async def award_xp(user: dict, amount: int, reason: str, meta: dict | None = None) -> dict:
    uid = user["user_id"]
    today = local_today(user)
    old_xp = user.get("xp_total", 0)
    if amount > 0:
        await db.xp_events.insert_one({"event_id": new_id("xp"), "user_id": uid, "amount": amount, "reason": reason,
                                       "meta": meta or {}, "date": today, "created_at": utcnow()})
    streak = await update_streak(user, today)
    updated = await db.users.find_one_and_update({"user_id": uid}, {"$inc": {"xp_total": amount}},
                                                 projection=USER_PUBLIC, return_document=ReturnDocument.AFTER)
    today_xp = await xp_on(uid, today)
    goal = (user.get("settings") or {}).get("daily_goal", 20)
    goal_met_now = amount > 0 and today_xp >= goal and today_xp - amount < goal
    if today_xp >= goal:
        await db.goal_days.update_one({"user_id": uid, "date": today},
                                      {"$setOnInsert": {"user_id": uid, "date": today, "created_at": utcnow()}}, upsert=True)
    new_badges = await check_badges(updated)
    new_level, old_level = level_info(updated["xp_total"]), level_info(old_xp)
    return {"xp_gained": amount, "xp_total": updated["xp_total"], "today_xp": today_xp, "daily_goal": goal,
            "goal_met_now": goal_met_now, "streak": streak, "level": new_level,
            "level_up": new_level["level"] > old_level["level"], "new_badges": new_badges}


async def daily_missions(user: dict) -> list:
    today = local_today(user)
    events = await db.xp_events.find({"user_id": user["user_id"], "date": today}, {"_id": 0}).to_list(1000)
    xp = sum(e["amount"] for e in events)
    count = lambda *reasons: sum(1 for e in events if e["reason"] in reasons)  # noqa: E731
    goal = (user.get("settings") or {}).get("daily_goal", 20)
    return [
        {"mission_id": "goal", "icon": "Target", "progress": min(xp, goal), "target": goal,
         "title": {"en": f"Earn {goal} XP", "bn": f"{goal} XP অর্জন করো"}},
        {"mission_id": "lesson", "icon": "BookOpen", "progress": min(count("lesson"), 1), "target": 1,
         "title": {"en": "Complete 1 lesson", "bn": "১টি পাঠ শেষ করো"}},
        {"mission_id": "review", "icon": "RotateCcw", "progress": min(count("review", "daily"), 1), "target": 1,
         "title": {"en": "Do 1 revision or daily challenge", "bn": "১টি পুনরাবৃত্তি বা দৈনিক চ্যালেঞ্জ করো"}},
        {"mission_id": "speak", "icon": "Mic", "progress": min(count("conversation", "speaking"), 1), "target": 1,
         "title": {"en": "Practise speaking or a conversation", "bn": "কথা বলা বা কথোপকথন অনুশীলন করো"}},
    ]


async def weekly_challenge(user: dict) -> list:
    today = date.fromisoformat(local_today(user))
    start = (today - timedelta(days=today.weekday())).isoformat()
    events = await db.xp_events.find({"user_id": user["user_id"], "date": {"$gte": start}}, {"_id": 0}).to_list(5000)
    xp = sum(e["amount"] for e in events)
    days = len({e["date"] for e in events})
    return [
        {"challenge_id": "weekly_xp", "progress": min(xp, 150), "target": 150,
         "title": {"en": "Earn 150 XP this week", "bn": "এই সপ্তাহে ১৫০ XP অর্জন করো"}},
        {"challenge_id": "weekly_days", "progress": min(days, 5), "target": 5,
         "title": {"en": "Learn on 5 days this week", "bn": "এই সপ্তাহে ৫ দিন শেখো"}},
    ]
