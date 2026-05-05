from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import GeneratedQuestion, Question
from services.ai_service import generate_question

router = APIRouter(prefix="/generate", tags=["generate"])


class GenerateRequest(BaseModel):
    source_question_id: str


class GeneratedQuestionOut(BaseModel):
    id: str
    source_question_id: str | None
    content: str
    markscheme: str | None
    topic: str | None
    subtopic: str | None
    marks: int | None
    level: str | None
    course: str | None

    class Config:
        from_attributes = True


@router.post("/", response_model=GeneratedQuestionOut)
def create_generated_question(req: GenerateRequest, db: Session = Depends(get_db)):
    source = db.get(Question, req.source_question_id)
    if not source:
        raise HTTPException(status_code=404, detail="Source question not found")

    import os
    from pathlib import Path
    uploads_dir = Path(os.getenv("UPLOADS_DIR", "./uploads"))
    img_path = uploads_dir.parent / source.image_path
    if not img_path.exists():
        raise HTTPException(status_code=404, detail="Source question image not found on disk")

    try:
        result = generate_question(str(img_path))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI generation failed: {e}")

    gq = GeneratedQuestion(
        source_question_id=source.id,
        content=result["content"],
        markscheme=result.get("markscheme"),
        topic=source.topic,
        subtopic=source.subtopic,
        marks=source.marks,
        level=source.level,
        course=source.course,
    )
    db.add(gq)
    db.commit()
    db.refresh(gq)
    return gq


@router.get("/", response_model=list[GeneratedQuestionOut])
def list_generated(db: Session = Depends(get_db)):
    return db.query(GeneratedQuestion).order_by(GeneratedQuestion.created_date.desc()).all()


@router.get("/{gq_id}", response_model=GeneratedQuestionOut)
def get_generated(gq_id: str, db: Session = Depends(get_db)):
    gq = db.get(GeneratedQuestion, gq_id)
    if not gq:
        raise HTTPException(status_code=404, detail="Generated question not found")
    return gq


@router.delete("/{gq_id}")
def delete_generated(gq_id: str, db: Session = Depends(get_db)):
    gq = db.get(GeneratedQuestion, gq_id)
    if not gq:
        raise HTTPException(status_code=404, detail="Generated question not found")
    db.delete(gq)
    db.commit()
    return {"ok": True}
