import os
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import Question

router = APIRouter(prefix="/questions", tags=["questions"])

UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR", "./uploads"))


class QuestionOut(BaseModel):
    id: str
    paper_id: str
    question_number: str
    image_path: str
    topic: str | None
    subtopic: str | None
    marks: int | None
    course: str | None
    level: str | None
    difficulty: str | None
    ai_confidence: float | None
    year: int | None
    paper_number: int | None

    class Config:
        from_attributes = True


class QuestionUpdate(BaseModel):
    topic: Optional[str] = None
    subtopic: Optional[str] = None
    marks: Optional[int] = None
    course: Optional[str] = None
    level: Optional[str] = None
    difficulty: Optional[str] = None


@router.get("/", response_model=list[QuestionOut])
def list_questions(
    course: Optional[str] = Query(None),
    level: Optional[str] = Query(None),
    topic: Optional[str] = Query(None),
    difficulty: Optional[str] = Query(None),
    year: Optional[int] = Query(None),
    min_marks: Optional[int] = Query(None),
    max_marks: Optional[int] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    q = db.query(Question)
    if course:
        q = q.filter((Question.course == course) | (Question.course == "Both"))
    if level:
        q = q.filter((Question.level == level) | (Question.level == "Both"))
    if topic:
        q = q.filter(Question.topic == topic)
    if difficulty:
        q = q.filter(Question.difficulty == difficulty)
    if year:
        q = q.filter(Question.year == year)
    if min_marks is not None:
        q = q.filter(Question.marks >= min_marks)
    if max_marks is not None:
        q = q.filter(Question.marks <= max_marks)
    return q.order_by(Question.created_date.desc()).offset(skip).limit(limit).all()


@router.get("/{question_id}", response_model=QuestionOut)
def get_question(question_id: str, db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    return q


@router.patch("/{question_id}", response_model=QuestionOut)
def update_question(question_id: str, body: QuestionUpdate, db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(q, field, value)
    db.commit()
    db.refresh(q)
    return q


@router.delete("/{question_id}")
def delete_question(question_id: str, db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    try:
        os.remove(UPLOADS_DIR.parent / q.image_path)
    except OSError:
        pass
    db.delete(q)
    db.commit()
    return {"ok": True}


@router.get("/{question_id}/image")
def get_question_image(question_id: str, db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    img_path = UPLOADS_DIR.parent / q.image_path
    if not img_path.exists():
        raise HTTPException(status_code=404, detail="Image file not found")
    return FileResponse(str(img_path), media_type="image/png")
