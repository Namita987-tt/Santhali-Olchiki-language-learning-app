import asyncio
import logging
import os
from contextlib import suppress
from urllib.parse import urlparse

from core import db, client, logger  # loads .env first
from fastapi import FastAPI, APIRouter, Request
from fastapi.responses import JSONResponse
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

from auth_routes import router as auth_router
from content_routes import router as content_router
from progress_routes import router as progress_router
from user_routes import router as user_router
from admin_routes import router as admin_router
from audio_routes import router as audio_router
from ai_routes import router as ai_router
from heritage_routes import router as heritage_router
from audio_service import ensure_audio_fields
from seed import seed_all, secure_admin, seed_heritage_stories
from storage import init_storage

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True),
              IndexModel([("email", ASCENDING)], name="email", unique=True)],
    "user_sessions": [IndexModel([("session_token", ASCENDING)], name="session_token", unique=True),
                      IndexModel([("expires_at", ASCENDING)], name="expires_ttl", expireAfterSeconds=0)],
    "password_reset_tokens": [IndexModel([("token", ASCENDING)], name="token", unique=True),
                              IndexModel([("expires_at", ASCENDING)], name="expires_ttl", expireAfterSeconds=0),
                              IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "login_attempts": [IndexModel([("identifier", ASCENDING)], name="identifier")],
    "vocabulary": [IndexModel([("vocab_id", ASCENDING)], name="vocab_id", unique=True),
                   IndexModel([("category", ASCENDING), ("order", ASCENDING)], name="category_order"),
                   IndexModel([("status", ASCENDING)], name="status"),
                   IndexModel([("english", ASCENDING)], name="english"),
                   IndexModel([("updated_at", DESCENDING)], name="updated_desc"),
                   IndexModel([("source", ASCENDING)], name="source")],
    "categories": [IndexModel([("category_id", ASCENDING)], name="category_id", unique=True)],
    "units": [IndexModel([("unit_id", ASCENDING)], name="unit_id", unique=True),
              IndexModel([("course_slug", ASCENDING), ("order", ASCENDING)], name="course_order")],
    "lessons": [IndexModel([("lesson_id", ASCENDING)], name="lesson_id", unique=True),
                IndexModel([("course_slug", ASCENDING), ("unit_id", ASCENDING)], name="course_unit")],
    "questions": [IndexModel([("question_id", ASCENDING)], name="question_id", unique=True),
                  IndexModel([("lesson_id", ASCENDING), ("order", ASCENDING)], name="lesson_order")],
    "conversations": [IndexModel([("conversation_id", ASCENDING)], name="conversation_id", unique=True),
                      IndexModel([("course_slug", ASCENDING), ("order", ASCENDING)], name="course_order")],
    "user_progress": [IndexModel([("user_id", ASCENDING), ("lesson_id", ASCENDING)], name="user_lesson", unique=True),
                      IndexModel([("user_id", ASCENDING), ("course_slug", ASCENDING)], name="user_course")],
    "xp_events": [IndexModel([("user_id", ASCENDING), ("date", ASCENDING)], name="user_date"),
                  IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "user_words": [IndexModel([("user_id", ASCENDING), ("vocab_id", ASCENDING)], name="user_vocab", unique=True),
                   IndexModel([("user_id", ASCENDING), ("due_at", ASCENDING)], name="user_due")],
    "user_achievements": [IndexModel([("user_id", ASCENDING), ("badge_id", ASCENDING)], name="user_badge", unique=True)],
    "conversation_progress": [IndexModel([("user_id", ASCENDING), ("conversation_id", ASCENDING)], name="user_conv", unique=True)],
    "goal_days": [IndexModel([("user_id", ASCENDING), ("date", ASCENDING)], name="user_date", unique=True)],
    "daily_challenges": [IndexModel([("user_id", ASCENDING), ("date", ASCENDING)], name="user_date", unique=True)],
    "contributions": [IndexModel([("contribution_id", ASCENDING)], name="contribution_id", unique=True),
                      IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"),
                      IndexModel([("user_id", ASCENDING)], name="user_id")],
    "files": [IndexModel([("file_id", ASCENDING)], name="file_id", unique=True)],
    "recordings": [IndexModel([("recording_id", ASCENDING)], name="recording_id", unique=True),
                   IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "heritage": [IndexModel([("article_id", ASCENDING)], name="article_id", unique=True)],
    "meta": [IndexModel([("key", ASCENDING)], name="key", unique=True)],
    "vocab_audio": [IndexModel([("audio_id", ASCENDING)], name="audio_id", unique=True),
                    IndexModel([("vocab_id", ASCENDING), ("lang", ASCENDING)], name="vocab_lang"),
                    IndexModel([("lang", ASCENDING), ("status", ASCENDING)], name="lang_status")],
    "ask_sessions": [IndexModel([("session_id", ASCENDING)], name="session_id", unique=True),
                     IndexModel([("user_id", ASCENDING), ("updated_at", DESCENDING)], name="user_updated")],
    "ask_messages": [IndexModel([("session_id", ASCENDING), ("created_at", ASCENDING)], name="session_created"),
                     IndexModel([("user_id", ASCENDING), ("role", ASCENDING), ("date", ASCENDING)], name="user_role_date")],
    "tts_cache": [IndexModel([("key", ASCENDING)], name="key", unique=True),
                  IndexModel([("created_by", ASCENDING), ("date", ASCENDING)], name="user_date")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI(title="Johar Language API")
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "Johar Language API", "status": "ok"}


@api_router.get("/health")
async def health():
    await db.command("ping")
    return {"status": "ok"}


for r in (auth_router, content_router, progress_router, user_router, admin_router, audio_router, ai_router, heritage_router):
    api_router.include_router(r)
app.include_router(api_router)

ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]


@app.middleware("http")
async def origin_guard(request: Request, call_next):
    # SameSite=None cookies: reject state-changing requests from foreign origins.
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        origin = request.headers.get("origin")
        if origin and origin != "null":
            hosts = {request.headers.get("host", ""), request.headers.get("x-forwarded-host", "")}
            if urlparse(origin).netloc not in hosts and origin not in ALLOWED_ORIGINS:
                return JSONResponse(status_code=403, content={"detail": "Request origin not allowed"})
    return await call_next(request)


app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=ALLOWED_ORIGINS,
                   allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    try:
        await seed_all()
        await secure_admin()
        await ensure_audio_fields()
        await seed_heritage_stories()
    except Exception as e:
        logger.error(f"Seeding failed: {e}")
    try:
        await asyncio.to_thread(init_storage)
        logger.info("Storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
