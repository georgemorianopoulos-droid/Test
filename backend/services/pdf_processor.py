"""
Converts an uploaded PDF into cropped question images, then calls AI to categorise each one.
All heavy work runs in a background thread so the API stays responsive.
"""
import os
import uuid
from pathlib import Path

import fitz  # PyMuPDF
from PIL import Image

from services.ai_service import analyse_page, categorise_question

UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR", "./uploads"))
QUESTIONS_DIR = UPLOADS_DIR / "questions"
PAGES_DIR = UPLOADS_DIR / "pages"


def _ensure_dirs():
    QUESTIONS_DIR.mkdir(parents=True, exist_ok=True)
    PAGES_DIR.mkdir(parents=True, exist_ok=True)


def render_pdf_pages(pdf_path: str, dpi: int = 200) -> list[str]:
    """Render every page of the PDF to a PNG and return the file paths."""
    _ensure_dirs()
    doc = fitz.open(pdf_path)
    scale = dpi / 72.0
    mat = fitz.Matrix(scale, scale)
    page_paths = []
    base = Path(pdf_path).stem
    for page_num in range(len(doc)):
        pix = doc[page_num].get_pixmap(matrix=mat, alpha=False)
        out_path = str(PAGES_DIR / f"{base}_page{page_num:03d}.png")
        pix.save(out_path)
        page_paths.append(out_path)
    doc.close()
    return page_paths


def crop_question(page_image_path: str, bbox: list[float], question_id: str) -> str:
    """Crop a question from a page image using normalised bbox [x0,y0,x1,y1]."""
    _ensure_dirs()
    img = Image.open(page_image_path)
    w, h = img.size
    x0 = max(0, int(bbox[0] * w) - 4)
    y0 = max(0, int(bbox[1] * h) - 4)
    x1 = min(w, int(bbox[2] * w) + 4)
    y1 = min(h, int(bbox[3] * h) + 4)
    cropped = img.crop((x0, y0, x1, y1))
    out_path = str(QUESTIONS_DIR / f"{question_id}.png")
    cropped.save(out_path, "PNG")
    return out_path


def process_paper(paper_id: str, pdf_path: str, year: int | None, course: str | None, level: str | None, paper_number: int | None, db_session_factory):
    """
    Full pipeline: render → detect questions → crop → categorise → persist.
    Designed to run in a BackgroundTask or thread.
    """
    from models import Paper, Question

    db = db_session_factory()
    try:
        paper = db.get(Paper, paper_id)
        if not paper:
            return
        paper.processing_status = "processing"
        db.commit()

        page_paths = render_pdf_pages(pdf_path)
        questions_created = 0

        for page_num, page_path in enumerate(page_paths):
            try:
                detected = analyse_page(page_path)
            except Exception as e:
                print(f"[processor] page {page_num} analysis failed: {e}")
                continue

            for item in detected:
                q_id = str(uuid.uuid4())
                bbox = item.get("bbox", [0, 0, 1, 1])
                try:
                    q_image_path = crop_question(page_path, bbox, q_id)
                except Exception as e:
                    print(f"[processor] crop failed for {item.get('label')}: {e}")
                    continue

                # Relative path stored in DB (so the app works regardless of install dir)
                rel_path = str(Path(q_image_path).relative_to(UPLOADS_DIR.parent))

                try:
                    meta = categorise_question(q_image_path)
                except Exception as e:
                    print(f"[processor] categorise failed for {item.get('label')}: {e}")
                    meta = {}

                question = Question(
                    id=q_id,
                    paper_id=paper_id,
                    question_number=item.get("label", f"Q{questions_created + 1}"),
                    image_path=rel_path,
                    topic=meta.get("topic"),
                    subtopic=meta.get("subtopic"),
                    marks=meta.get("marks") or item.get("marks"),
                    course=meta.get("course") or course,
                    level=meta.get("level") or level,
                    difficulty=meta.get("difficulty"),
                    ai_confidence=meta.get("confidence"),
                    year=year,
                    paper_number=paper_number,
                )
                db.add(question)
                questions_created += 1

        paper.processing_status = "completed"
        paper.total_questions = questions_created
        # Fill in AI-detected metadata if not supplied by user
        if not paper.year and questions_created > 0:
            paper.year = year
        db.commit()

    except Exception as e:
        db = db_session_factory()
        paper = db.get(Paper, paper_id)
        if paper:
            paper.processing_status = "failed"
            paper.error_message = str(e)
            db.commit()
        print(f"[processor] FATAL error for paper {paper_id}: {e}")
    finally:
        db.close()

    # Clean up temporary page renders to save disk space
    for p in page_paths:
        try:
            os.remove(p)
        except OSError:
            pass
