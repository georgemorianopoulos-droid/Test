import base64
import json
import os
import re
from pathlib import Path

import anthropic

_client = None


def get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        api_key = os.getenv("ANTHROPIC_API_KEY")
        if not api_key:
            raise RuntimeError("ANTHROPIC_API_KEY is not set in environment")
        _client = anthropic.Anthropic(api_key=api_key)
    return _client


def _encode_image(image_path: str) -> tuple[str, str]:
    """Return (base64_data, media_type)."""
    path = Path(image_path)
    ext = path.suffix.lower()
    media_map = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}
    media_type = media_map.get(ext, "image/png")
    with open(image_path, "rb") as f:
        return base64.standard_b64encode(f.read()).decode(), media_type


def _parse_json_response(text: str) -> dict:
    """Extract the first JSON object or array from a Claude response."""
    text = text.strip()
    # Try direct parse first
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    # Strip markdown code fences
    match = re.search(r"```(?:json)?\s*([\s\S]+?)```", text)
    if match:
        try:
            return json.loads(match.group(1).strip())
        except json.JSONDecodeError:
            pass
    # Grab first {...} or [...]
    match = re.search(r"(\{[\s\S]+\}|\[[\s\S]+\])", text)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass
    raise ValueError(f"Could not parse JSON from response: {text[:300]}")


PAGE_ANALYSIS_PROMPT = """You are analyzing a page from an IB Mathematics exam paper.

Identify every distinct question unit visible on this page. A "unit" is the smallest self-contained item a student would answer — for example, if Question 2 has parts (a), (b), (c), return each part separately. If a question has no sub-parts, return it as a single unit.

For each unit return:
- label: the question identifier exactly as printed (e.g. "1", "2a", "2 (b)(i)", "3")
- bbox: bounding box as [x_min, y_min, x_max, y_max] in PERCENTAGE of image dimensions (0.0–1.0), where (0,0) is TOP-LEFT. Make the box tight around the question content including any diagrams and mark allocations.
- marks: integer number of marks if shown in brackets, otherwise null

Return ONLY valid JSON, no explanation:
{
  "questions": [
    {"label": "1", "bbox": [0.03, 0.02, 0.96, 0.22], "marks": 6},
    {"label": "2a", "bbox": [0.03, 0.24, 0.96, 0.41], "marks": 3}
  ]
}
"""

CATEGORISE_PROMPT = """You are categorising a question from an IB Mathematics exam paper.

Analyse the question image and return:
- course: "AA" (Analysis & Approaches), "AI" (Applications & Interpretation), or "Both"
- level: "SL", "HL", or "Both"
- topic: exactly one of ["Number & Algebra", "Functions", "Geometry & Trigonometry", "Statistics & Probability", "Calculus"]
- subtopic: the specific subtopic within that topic (e.g. "Binomial Theorem", "Integration by Parts")
- marks: integer number of marks (read from the question if shown, otherwise estimate)
- difficulty: "Easy", "Medium", or "Hard" relative to IB standards
- confidence: your confidence in the categorisation from 0.0 to 1.0

Return ONLY valid JSON, no explanation:
{
  "course": "AA",
  "level": "SL",
  "topic": "Calculus",
  "subtopic": "Integration by Substitution",
  "marks": 7,
  "difficulty": "Medium",
  "confidence": 0.92
}
"""

GENERATE_PROMPT = """You are an experienced IB Mathematics examiner.

Based on the question shown in the image, write a NEW original question that:
- Tests the same mathematical concept(s) and skills
- Has the same difficulty level and mark allocation
- Uses DIFFERENT numbers, scenarios, or real-world contexts
- Follows IB exam style and command terms exactly
- Includes all necessary diagrams described precisely in words (e.g. "A triangle ABC where AB = 5 cm, angle BAC = 40°, angle ABC = 65°")

After the question write a MARKSCHEME section with:
- Each mark-earning step clearly shown
- Method marks (M), Answer marks (A), and Reasoning marks (R) labelled
- Accept equivalent correct methods noted

Use LaTeX for all maths: inline with $...$ and display with $$...$$

Format your response exactly as:

## Question

[question text here]

## Markscheme

[markscheme here]
"""


def analyse_page(page_image_path: str) -> list[dict]:
    """Return list of {label, bbox, marks} for each question on the page."""
    client = get_client()
    data, media_type = _encode_image(page_image_path)

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=2048,
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": data}},
                {"type": "text", "text": PAGE_ANALYSIS_PROMPT},
            ],
        }],
    )
    result = _parse_json_response(response.content[0].text)
    return result.get("questions", [])


def categorise_question(question_image_path: str) -> dict:
    """Return categorisation dict for a cropped question image."""
    client = get_client()
    data, media_type = _encode_image(question_image_path)

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1024,
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": data}},
                {"type": "text", "text": CATEGORISE_PROMPT},
            ],
        }],
    )
    return _parse_json_response(response.content[0].text)


def generate_question(source_image_path: str) -> dict:
    """Return {content, markscheme} for a newly generated similar question."""
    client = get_client()
    data, media_type = _encode_image(source_image_path)

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4096,
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": data}},
                {"type": "text", "text": GENERATE_PROMPT},
            ],
        }],
    )
    text = response.content[0].text

    # Split on ## Markscheme
    parts = re.split(r"##\s*Markscheme", text, maxsplit=1, flags=re.IGNORECASE)
    content = parts[0].replace("## Question", "").strip() if len(parts) >= 1 else text.strip()
    markscheme = parts[1].strip() if len(parts) == 2 else ""
    return {"content": content, "markscheme": markscheme}
