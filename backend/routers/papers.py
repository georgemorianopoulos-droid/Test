import os
import uuid
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile, File, Form
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import Paper
from services.pdf_processor import process_paper

router = APIRouter(prefix="/papers", tags=["papers"])

UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR", "./uploads"))
PAPERS_DIR = UPLOADS_DIR / "papers"


class PaperOut(BaseModel):
    id: str
    original_filename: str
    year: int | None
    course: str | None
    level: str | None
    paper_number: int | None
    processing_status: str
    total_questions: int
    error_message: str | None

    class Config:
        from_attributes = True


@router.post("/upload", response_model=PaperOut)
async def upload_paper(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    year: int | None = Form(None),
    course: str | None = Form(None),
    level: str | None = Form(None),
    paper_number: int | None = Form(None),
    db: Session = Depends(get_db),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted")

    PAPERS_DIR.mkdir(parents=True, exist_ok=True)
    paper_id = str(uuid.uuid4())
    safe_name = f"{paper_id}_{file.filename}"
    file_path = PAPERS_DIR / safe_name

    contents = await file.read()
    with open(file_path, "wb") as f:
        f.write(contents)

    paper = Paper(
        id=paper_id,
        original_filename=file.filename,
        year=year,
        course=course,
        level=level,
        paper_number=paper_number,
        file_path=str(file_path),
        processing_status="pending",
    )
    db.add(paper)
    db.commit()
    db.refresh(paper)

    from database import SessionLocal
    background_tasks.add_task(
        process_paper,
        paper_id=paper_id,
        pdf_path=str(file_path),
        year=year,
        course=course,
        level=level,
        paper_number=paper_number,
        db_session_factory=SessionLocal,
    )

    return paper


@router.get("/", response_model=list[PaperOut])
def list_papers(db: Session = Depends(get_db)):
    return db.query(Paper).order_by(Paper.upload_date.desc()).all()


@router.get("/{paper_id}", response_model=PaperOut)
def get_paper(paper_id: str, db: Session = Depends(get_db)):
    paper = db.get(Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    return paper


@router.delete("/{paper_id}")
def delete_paper(paper_id: str, db: Session = Depends(get_db)):
    paper = db.get(Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    # Remove PDF file
    try:
        os.remove(paper.file_path)
    except OSError:
        pass
    db.delete(paper)
    db.commit()
    return {"ok": True}
