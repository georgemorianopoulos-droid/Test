import random
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import Exam, ExamQuestion, Question

router = APIRouter(prefix="/exams", tags=["exams"])


class ExamCreate(BaseModel):
    name: str
    course: Optional[str] = None
    level: Optional[str] = None
    target_marks: Optional[int] = None
    topics: Optional[list[str]] = None


class ExamQuestionOut(BaseModel):
    id: str
    question_id: str | None
    generated_question_id: str | None
    order_index: int

    class Config:
        from_attributes = True


class ExamOut(BaseModel):
    id: str
    name: str
    course: str | None
    level: str | None
    target_marks: int | None
    actual_marks: int
    topics: list[str] | None
    exam_questions: list[ExamQuestionOut]

    class Config:
        from_attributes = True


class BuildRequest(BaseModel):
    name: str
    course: str
    level: str
    target_marks: int
    topics: list[str]


@router.post("/build", response_model=ExamOut)
def build_exam(req: BuildRequest, db: Session = Depends(get_db)):
    """
    Auto-select questions from the question bank to match the requested
    topics and mark total as closely as possible.
    """
    q = db.query(Question)
    q = q.filter((Question.course == req.course) | (Question.course == "Both"))
    q = q.filter((Question.level == req.level) | (Question.level == "Both"))
    if req.topics:
        q = q.filter(Question.topic.in_(req.topics))
    candidates = q.filter(Question.marks.isnot(None)).all()

    if not candidates:
        raise HTTPException(status_code=404, detail="No questions found matching the criteria")

    selected = _knapsack_select(candidates, req.target_marks)

    exam = Exam(
        name=req.name,
        course=req.course,
        level=req.level,
        target_marks=req.target_marks,
        actual_marks=sum(s.marks or 0 for s in selected),
        topics=req.topics,
    )
    db.add(exam)
    db.flush()

    for idx, question in enumerate(selected):
        eq = ExamQuestion(exam_id=exam.id, question_id=question.id, order_index=idx)
        db.add(eq)

    db.commit()
    db.refresh(exam)
    return exam


def _knapsack_select(candidates: list[Question], target: int) -> list[Question]:
    """
    Greedy approximation: spread marks across topics, then fill remaining budget
    with randomly sampled questions. Ensures variety.
    """
    by_topic: dict[str, list[Question]] = {}
    for q in candidates:
        by_topic.setdefault(q.topic or "Other", []).append(q)

    selected = []
    remaining = target
    topics = list(by_topic.keys())
    random.shuffle(topics)

    # Take at least one question per topic if budget allows
    for topic in topics:
        pool = sorted(by_topic[topic], key=lambda x: x.marks or 0)
        for q in pool:
            if (q.marks or 0) <= remaining:
                selected.append(q)
                remaining -= q.marks or 0
                break
        if remaining <= 0:
            break

    # Fill remaining budget
    used_ids = {q.id for q in selected}
    remaining_pool = [q for q in candidates if q.id not in used_ids and (q.marks or 0) <= remaining]
    random.shuffle(remaining_pool)
    for q in remaining_pool:
        if remaining <= 0:
            break
        if (q.marks or 0) <= remaining:
            selected.append(q)
            remaining -= q.marks or 0

    return selected


@router.get("/", response_model=list[ExamOut])
def list_exams(db: Session = Depends(get_db)):
    return db.query(Exam).order_by(Exam.created_date.desc()).all()


@router.get("/{exam_id}", response_model=ExamOut)
def get_exam(exam_id: str, db: Session = Depends(get_db)):
    exam = db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    return exam


@router.delete("/{exam_id}")
def delete_exam(exam_id: str, db: Session = Depends(get_db)):
    exam = db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    db.delete(exam)
    db.commit()
    return {"ok": True}


@router.post("/{exam_id}/questions/{question_id}")
def add_question_to_exam(exam_id: str, question_id: str, db: Session = Depends(get_db)):
    exam = db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    question = db.get(Question, question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    next_idx = len(exam.exam_questions)
    eq = ExamQuestion(exam_id=exam_id, question_id=question_id, order_index=next_idx)
    db.add(eq)
    exam.actual_marks = (exam.actual_marks or 0) + (question.marks or 0)
    db.commit()
    return {"ok": True}


@router.delete("/{exam_id}/questions/{eq_id}")
def remove_question_from_exam(exam_id: str, eq_id: str, db: Session = Depends(get_db)):
    eq = db.get(ExamQuestion, eq_id)
    if not eq or eq.exam_id != exam_id:
        raise HTTPException(status_code=404, detail="Not found")
    exam = db.get(Exam, exam_id)
    if exam and eq.question:
        exam.actual_marks = max(0, (exam.actual_marks or 0) - (eq.question.marks or 0))
    db.delete(eq)
    db.commit()
    return {"ok": True}
