"""Availability rules shared by exam, practice and administration routes."""
from pathlib import Path
from functools import lru_cache
import re

from sqlalchemy import select, exists, or_
from app.models.models import Question, Exam, ExamQuestion

DATA = Path(__file__).resolve().parents[2] / "data"
# Reserve numbers from the full original bank, including archived questions.
ORIGINAL_MAX_REFERENCE = 1735


@lru_cache(maxsize=1)
def catalog_rows():
    rows = {}
    for name in ("questions.sql", "questions-expanded.sql"):
        for line in (DATA / name).read_text(encoding="utf-8").splitlines():
            if not line.strip() or line.startswith("--"):
                continue
            match = re.match(r"INSERT INTO questions \(.*?\) VALUES \((\d+), ", line)
            if not match or int(match[1]) in rows:
                raise ValueError("Invalid or duplicate question catalog row")
            rows[int(match[1])] = line
    return rows


def available_exam():
    """An exam is playable only when all its questions are still active."""
    has_questions = exists(select(ExamQuestion.id).where(ExamQuestion.exam_id == Exam.id))
    invalid = exists(select(ExamQuestion.id).outerjoin(Question, Question.id == ExamQuestion.question_id).where(
        ExamQuestion.exam_id == Exam.id, or_(Question.id.is_(None), Question.is_active.is_not(True))
    ))
    return has_questions & ~invalid
