import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from database import init_db
from routers import papers, questions, exams, generate
from topics import IB_TOPICS, TOPICS, COURSES, LEVELS

UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR", "./uploads"))

app = FastAPI(title="IB Exam Builder", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(papers.router, prefix="/api")
app.include_router(questions.router, prefix="/api")
app.include_router(exams.router, prefix="/api")
app.include_router(generate.router, prefix="/api")

# Serve uploaded question images
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")


@app.on_event("startup")
def startup():
    init_db()
    (UPLOADS_DIR / "papers").mkdir(parents=True, exist_ok=True)
    (UPLOADS_DIR / "questions").mkdir(parents=True, exist_ok=True)
    (UPLOADS_DIR / "pages").mkdir(parents=True, exist_ok=True)


@app.get("/api/topics")
def get_topics():
    return {"topics": TOPICS, "courses": COURSES, "levels": LEVELS, "by_course": IB_TOPICS}


@app.get("/api/health")
def health():
    return {"status": "ok"}
