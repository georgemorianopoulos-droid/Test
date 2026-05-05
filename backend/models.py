import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from database import Base


def new_uuid():
    return str(uuid.uuid4())


class Paper(Base):
    __tablename__ = "papers"

    id = Column(String, primary_key=True, default=new_uuid)
    original_filename = Column(String, nullable=False)
    year = Column(Integer, nullable=True)
    course = Column(String, nullable=True)       # AA, AI, Unknown
    level = Column(String, nullable=True)        # SL, HL, Unknown
    paper_number = Column(Integer, nullable=True)  # 1, 2, 3
    upload_date = Column(DateTime, default=datetime.utcnow)
    processing_status = Column(String, default="pending")  # pending, processing, completed, failed
    file_path = Column(String, nullable=False)
    error_message = Column(Text, nullable=True)
    total_questions = Column(Integer, default=0)

    questions = relationship("Question", back_populates="paper", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(String, primary_key=True, default=new_uuid)
    paper_id = Column(String, ForeignKey("papers.id"), nullable=False)
    question_number = Column(String, nullable=False)   # "1", "2a", "3b(i)"
    image_path = Column(String, nullable=False)        # relative path to cropped image
    topic = Column(String, nullable=True)
    subtopic = Column(String, nullable=True)
    marks = Column(Integer, nullable=True)
    course = Column(String, nullable=True)             # AA, AI, Both
    level = Column(String, nullable=True)              # SL, HL, Both
    difficulty = Column(String, nullable=True)         # Easy, Medium, Hard
    ai_confidence = Column(Float, nullable=True)
    year = Column(Integer, nullable=True)
    paper_number = Column(Integer, nullable=True)
    created_date = Column(DateTime, default=datetime.utcnow)

    paper = relationship("Paper", back_populates="questions")
    exam_questions = relationship("ExamQuestion", back_populates="question")


class Exam(Base):
    __tablename__ = "exams"

    id = Column(String, primary_key=True, default=new_uuid)
    name = Column(String, nullable=False)
    created_date = Column(DateTime, default=datetime.utcnow)
    course = Column(String, nullable=True)
    level = Column(String, nullable=True)
    target_marks = Column(Integer, nullable=True)
    actual_marks = Column(Integer, default=0)
    topics = Column(JSON, nullable=True)               # list of selected topics

    exam_questions = relationship("ExamQuestion", back_populates="exam", order_by="ExamQuestion.order_index", cascade="all, delete-orphan")


class ExamQuestion(Base):
    __tablename__ = "exam_questions"

    id = Column(String, primary_key=True, default=new_uuid)
    exam_id = Column(String, ForeignKey("exams.id"), nullable=False)
    question_id = Column(String, ForeignKey("questions.id"), nullable=True)
    generated_question_id = Column(String, ForeignKey("generated_questions.id"), nullable=True)
    order_index = Column(Integer, default=0)

    exam = relationship("Exam", back_populates="exam_questions")
    question = relationship("Question", back_populates="exam_questions")
    generated_question = relationship("GeneratedQuestion")


class GeneratedQuestion(Base):
    __tablename__ = "generated_questions"

    id = Column(String, primary_key=True, default=new_uuid)
    source_question_id = Column(String, ForeignKey("questions.id"), nullable=True)
    content = Column(Text, nullable=False)             # LaTeX/markdown question text
    markscheme = Column(Text, nullable=True)
    topic = Column(String, nullable=True)
    subtopic = Column(String, nullable=True)
    marks = Column(Integer, nullable=True)
    level = Column(String, nullable=True)
    course = Column(String, nullable=True)
    created_date = Column(DateTime, default=datetime.utcnow)

    source_question = relationship("Question")
