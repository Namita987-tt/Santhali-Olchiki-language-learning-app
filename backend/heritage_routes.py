from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator

from core import db, require_admin, utcnow, new_id

router = APIRouter(prefix="/admin/heritage", tags=["admin-heritage"])
STORY_STATUSES = ("draft", "needs_review", "published")


class QuizIn(BaseModel):
    question_en: str = Field(min_length=1, max_length=300)
    question_bn: str = Field(default="", max_length=300)
    options: List[str] = Field(min_length=2, max_length=4)
    answer: int = Field(ge=0, le=3)
    explain_en: str = Field(default="", max_length=300)
    explain_bn: str = Field(default="", max_length=300)

    @model_validator(mode="after")
    def check(self):
        self.options = [o.strip()[:120] for o in self.options if o.strip()]
        if len(self.options) < 2 or self.answer >= len(self.options):
            raise ValueError("A quiz needs at least 2 options and a correct answer")
        return self


class StoryIn(BaseModel):
    title_en: str = Field(min_length=1, max_length=120)
    title_bn: str = Field(default="", max_length=120)
    summary_en: str = Field(default="", max_length=300)
    summary_bn: str = Field(default="", max_length=300)
    body_en: str = Field(min_length=1, max_length=8000)
    body_bn: str = Field(default="", max_length=8000)
    category: Literal["Festival", "History", "Community", "Language"] = "Community"
    scene: Literal["festival", "hool", "community", "language"] = "community"
    characters: List[str] = Field(default_factory=list, max_length=3)
    glyph: str = Field(default="", max_length=30)
    icon: str = Field(default="BookHeart", max_length=40)
    read_time: int = Field(default=2, ge=1, le=60)
    order: int = Field(default=99, ge=0, le=999)
    sources: List[str] = Field(default_factory=list, max_length=10)
    note: str = Field(default="", max_length=500)
    status: Literal[STORY_STATUSES] = "draft"
    quiz: Optional[QuizIn] = None


class StoryStatusIn(BaseModel):
    status: Literal[STORY_STATUSES]


COLORS = ["green", "gold", "blue"]


def to_doc(b: StoryIn) -> dict:
    chars = [c.strip()[:40] for c in b.characters if c.strip()]
    quiz = None
    if b.quiz:
        quiz = {"question": {"en": b.quiz.question_en, "bn": b.quiz.question_bn}, "options": b.quiz.options,
                "answer": b.quiz.answer, "explain": {"en": b.quiz.explain_en, "bn": b.quiz.explain_bn}}
    return {"title": {"en": b.title_en.strip(), "bn": b.title_bn.strip()}, "summary": {"en": b.summary_en.strip(), "bn": b.summary_bn.strip()},
            "body": {"en": b.body_en.strip(), "bn": b.body_bn.strip()}, "category": b.category, "scene": b.scene,
            "characters": chars, "colors": COLORS[:len(chars)], "glyph": b.glyph.strip(), "icon": b.icon, "read_time": b.read_time,
            "order": b.order, "sources": [s.strip()[:200] for s in b.sources if s.strip()], "note": b.note.strip(),
            "status": b.status, "quiz": quiz, "updated_at": utcnow()}


async def get_story(article_id: str) -> dict:
    doc = await db.heritage.find_one({"article_id": article_id, "is_deleted": {"$ne": True}}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Story not found")
    return doc


@router.get("")
async def list_stories(user=Depends(require_admin)):
    return await db.heritage.find({"is_deleted": {"$ne": True}}, {"_id": 0}).sort("order", 1).to_list(500)


@router.post("")
async def create_story(body: StoryIn, user=Depends(require_admin)):
    doc = {**to_doc(body), "article_id": new_id("story"), "created_by": user["name"], "created_at": utcnow()}
    await db.heritage.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/{article_id}")
async def update_story(article_id: str, body: StoryIn, user=Depends(require_admin)):
    await get_story(article_id)
    await db.heritage.update_one({"article_id": article_id}, {"$set": {**to_doc(body), "updated_by": user["name"]}})
    return await get_story(article_id)


@router.patch("/{article_id}/status")
async def set_story_status(article_id: str, body: StoryStatusIn, user=Depends(require_admin)):
    await get_story(article_id)
    await db.heritage.update_one({"article_id": article_id}, {"$set": {"status": body.status, "updated_by": user["name"], "updated_at": utcnow()}})
    return await get_story(article_id)


@router.delete("/{article_id}")
async def delete_story(article_id: str, user=Depends(require_admin)):
    await get_story(article_id)
    await db.heritage.update_one({"article_id": article_id}, {"$set": {"is_deleted": True, "status": "draft",
                                                                       "deleted_by": user["name"], "deleted_at": utcnow()}})
    return {"ok": True}
