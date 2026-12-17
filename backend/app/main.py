"""HerShield backend: FastAPI app entry point.

Lean hackathon design: stateless support chat (abuse-pattern indicators +
optional LLM with rule-based fallback), keyword search over verified legal
documents, and static help-organisation data. Personal data (journal,
contacts, safety plan) never reaches this server — it stays on the device.
"""

import json
import re
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.support import SUGGESTIONS, build_reply, detect_immediate_danger, detect_indicators

BASE_DIR = Path(__file__).resolve().parent.parent
LEGAL_DIR = BASE_DIR / "data" / "legal"
ORGS_FILE = BASE_DIR / "data" / "organisations.json"
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"

app = FastAPI(title="HerShield API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# --- AI Support chat ---------------------------------------------------------

class ChatRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: str = Field(default="en", pattern="^(en|my)$")


class ChatResponse(BaseModel):
    reply: str
    indicators: list[str]
    suggestions: list[str]
    urgent: bool
    demo: bool = True


@app.post("/api/support/chat", response_model=ChatResponse)
def support_chat(body: ChatRequest) -> ChatResponse:
    indicators = detect_indicators(body.text, body.language)
    return ChatResponse(
        reply=build_reply(indicators, body.language),
        indicators=indicators,
        suggestions=SUGGESTIONS[body.language],
        urgent=detect_immediate_danger(body.text),
    )


# --- Legal information search (verified docs added later) --------------------

class LegalHit(BaseModel):
    source: str
    excerpt: str
    demo: bool


@app.get("/api/legal/search", response_model=list[LegalHit])
def legal_search(q: str = "") -> list[LegalHit]:
    """Keyword search over bundled markdown documents.

    Every document in data/legal/ is prefixed by its team; sample files are
    labelled demo. Excerpts are returned with the source filename so the UI
    can always show where information came from.
    """
    terms = [t for t in re.split(r"\s+", q.strip().lower()) if t]
    if not terms or not LEGAL_DIR.is_dir():
        return []
    hits: list[tuple[int, LegalHit]] = []
    for path in sorted(LEGAL_DIR.glob("*.md")):
        text = path.read_text(encoding="utf-8")
        lowered = text.lower()
        score = sum(lowered.count(term) for term in terms)
        demo = "SAMPLE DEMO" in text[:500]
        if score == 0:
            continue
        # Excerpt around the first matching term.
        first = min((lowered.find(t) for t in terms if t in lowered), default=0)
        start = max(0, first - 160)
        excerpt = text[start : start + 360].replace("\n", " ").strip()
        hits.append((score, LegalHit(source=path.name, excerpt=excerpt, demo=demo)))
    hits.sort(key=lambda item: -item[0])
    return [hit for _, hit in hits[:5]]


# --- Help finder (verified organisations added later) ------------------------

@app.get("/api/help")
def help_data() -> dict:
    if ORGS_FILE.is_file():
        return json.loads(ORGS_FILE.read_text(encoding="utf-8"))
    return {"demo": True, "organisations": []}


# --- Serve the built frontend (single-command demo) --------------------------
# Mounted last so /api/* routes win. In dev, Vite serves the frontend instead.

if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="static")
