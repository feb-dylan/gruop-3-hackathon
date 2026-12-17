"""HerShield backend: FastAPI app entry point.

- Support chat: deterministic abuse-pattern indicators + safe templated replies
  (LLM optional later; indicators and safety rules stay deterministic).
- Guided flow data: category quiz for AI Support (categories -> questions ->
  next steps -> free chat).
- Legal knowledge: SQLite-backed law summaries + illustrative scenarios with
  sources (seeded from public official/CSO sources; see app/seed_data.py).
- Accounts: normal-user login + profile questionnaire. Only profile/preference
  data lives on the server; the journal and its media stay on the user's device.
"""

import hashlib
import json
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from app import db
from app.quiz import assess, build_safe_steps, quiz_for, safety_check, scenario_cards, triage
from app.support import (
    SUGGESTIONS,
    build_assessment,
    build_reply,
    detect_evidence,
    detect_immediate_danger,
    detect_indicators,
)

FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"

app = FastAPI(title="HerShield API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Content-Type"],
    allow_credentials=True,
)


# Idempotent: creates tables + seeds on first run (works under uvicorn and tests).
db.init_db()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# --- AI Support chat ---------------------------------------------------------

class ChatRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: str = Field(default="en", pattern="^(en|my)$")


class KnowledgeHit(BaseModel):
    source_file: str
    heading: str
    category: str
    language: str
    excerpt: str
    score: float


class ChatResponse(BaseModel):
    reply: str
    indicators: list[str]
    suggestions: list[str]
    urgent: bool
    knowledge: list[KnowledgeHit] = []
    assessment: dict = {}
    demo: bool = True


@app.post("/api/support/chat", response_model=ChatResponse)
def support_chat(body: ChatRequest) -> ChatResponse:
    indicators = detect_indicators(body.text, body.language)
    from app.knowledge import search_knowledge

    knowledge_hits = search_knowledge(body.text, body.language, indicators)
    reply = build_reply(indicators, body.language)
    # Optional LLM phrasing (SEA-LION via env key). Deterministic safety layer
    # above always applies; any LLM failure falls back to the template reply.
    try:
        from app import llm

        if llm.is_configured():
            reply = llm.generate_reply(
                user_text=body.text,
                language=body.language,
                indicators=indicators,
                knowledge=knowledge_hits,
            )
    except Exception:
        pass  # fall back to template reply — chat must never die
    return ChatResponse(
        reply=reply,
        indicators=indicators,
        suggestions=SUGGESTIONS[body.language],
        urgent=detect_immediate_danger(body.text),
        knowledge=[KnowledgeHit(**hit) for hit in knowledge_hits],
        assessment=build_assessment(detect_evidence(body.text), [], body.language),
    )


@app.get("/api/knowledge/search", response_model=list[KnowledgeHit])
def knowledge_search(q: str = "", language: str = "en", category: str = "") -> list[KnowledgeHit]:
    """Search the team knowledge base (en/my partitioned). Same retriever the chat uses."""
    from app.knowledge import search_knowledge

    hits = search_knowledge(q, language, [category] if category else None, limit=8)
    return [KnowledgeHit(**hit) for hit in hits]


@app.get("/api/support/quiz")
def support_quiz(language: str = "en") -> dict:
    return quiz_for(language)


class AssessRequest(BaseModel):
    category: str
    answers: list[str] = Field(default_factory=list)
    language: str = Field(default="en", pattern="^(en|my)$")


@app.post("/api/support/assess")
def support_assess(body: AssessRequest) -> dict:
    return assess(body.category, body.answers, body.language)


class SafetyCheckRequest(BaseModel):
    answers: list[str] = Field(default_factory=list)


@app.post("/api/support/safety-check")
def support_safety_check(body: SafetyCheckRequest) -> dict:
    return safety_check(body.answers)


@app.get("/api/support/scenario-cards")
def support_scenario_cards(language: str = "en") -> dict:
    return scenario_cards(language)


class TriageRequest(BaseModel):
    text: str = ""
    scenario_ids: list[str] = Field(default_factory=list)
    known_categories: list[str] = Field(default_factory=list)
    checker: dict = Field(default_factory=dict)
    language: str = Field(default="en", pattern="^(en|my)$")

@app.post("/api/support/triage")
def support_triage(body: TriageRequest) -> dict:
    return triage(body.text, body.scenario_ids, body.known_categories, body.checker, body.language)


class SafePlanRequest(BaseModel):
    indicators: list[str] = Field(default_factory=list)
    safety_messages: list[str] = Field(default_factory=list)
    checker: dict = Field(default_factory=dict)
    language: str = Field(default="en", pattern="^(en|my)$")


@app.post("/api/support/plan")
def support_plan(body: SafePlanRequest) -> dict:
    return build_safe_steps(body.indicators, body.safety_messages, body.checker, body.language)


# --- Legal knowledge (DB-backed, sourced) ------------------------------------

def _doc_public(row: dict) -> dict:
    return {
        "id": row["id"],
        "kind": "document",
        "title_en": row["title_en"],
        "title_my": row["title_my"],
        "jurisdiction": row["jurisdiction"],
        "category": row["category"],
        "year": row["year"],
        "source_name": row["source_name"],
        "source_url": row["source_url"],
        "verified": bool(row["verified"]),
        "demo": bool(row["demo"]),
    }


@app.get("/api/legal/categories")
def legal_categories() -> list[dict]:
    conn = db.connect()
    try:
        rows = conn.execute(
            "SELECT category, jurisdiction, COUNT(*) AS n FROM legal_documents GROUP BY category, jurisdiction"
        ).fetchall()
        return db.rows_to_dicts(rows)
    finally:
        conn.close()


@app.get("/api/legal/search")
def legal_search(q: str = "", jurisdiction: str = "", category: str = "") -> list[dict]:
    """Unified Rights search: legal_documents + knowledge-base chunks.

    Every item carries kind ('document' | 'knowledge') so the UI can badge
    team/official KB excerpts (e.g. Laws.txt, MLIS Penal Code sections)
    separately from curated document summaries. Scoring reuses the chat
    retriever's coverage scoring so both kinds rank comparably.
    """
    from app.knowledge import _score, _tokens, search_knowledge

    conn = db.connect()
    try:
        rows = conn.execute("SELECT * FROM legal_documents").fetchall()
    finally:
        conn.close()

    lang = "my" if any("\u1000" <= c <= "\u109f" for c in q) else "en"
    tokens = _tokens(q, lang) if q.strip() else []

    scored: list[dict] = []
    for row in rows:
        d = dict(row)
        if jurisdiction == "Global":
            if d["jurisdiction"] == "Myanmar":
                continue
        elif jurisdiction and d["jurisdiction"] != jurisdiction:
            continue
        if category and d["category"] != category:
            continue
        title = f"{d['title_en']} {d['title_my']}"
        text = f"{d['summary_en']} {d['summary_my']} {d['body_en']} {d['body_my']}"
        score = _score(q, tokens, title, text) if tokens else 1.0
        if tokens and score == 0:
            continue
        item = _doc_public(d)
        item.update(
            {
                "kind": "document",
                "summary_en": d["summary_en"],
                "summary_my": d["summary_my"],
                "score": score,
            }
        )
        scored.append(item)

    # Knowledge chunks (team Laws.txt + official extracts), same-language first.
    kb_category_map = {
        "domestic_violence": ["physical", "emotional"],
        "sexual_violence": ["sexual"],
        "economic": ["economic"],
        "digital_abuse": ["digital"],
        "comparative_law": ["prevention"],
    }
    kb_categories = kb_category_map.get(category) if category else None
    if not category or kb_categories is not None:
        kb_jurisdiction = {
            "Myanmar Penal Code": ("Myanmar", 1860),
            "Telecommunications Law": ("Myanmar", 2013),
            "Child Rights Law": ("Myanmar", 2019),
            "Laws.txt": ("Myanmar", None),
        }
        for hit in search_knowledge(q, lang, kb_categories, limit=8):
            if kb_categories is not None and hit["category"] not in kb_categories:
                continue
            jur, year = ("Global", None)
            for prefix, meta in kb_jurisdiction.items():
                if hit["source_file"].startswith(prefix):
                    jur, year = meta
                    break
            if jurisdiction == "Global" and jur == "Myanmar":
                continue
            if jurisdiction == "Myanmar" and jur != "Myanmar":
                continue
            scored.append(
                {
                    "id": f"kb:{hit['source_file']}:{hit['heading']}",
                    "kind": "knowledge",
                    "title_en": hit["heading"],
                    "title_my": hit["heading"],
                    "jurisdiction": jur,
                    "category": hit["category"],
                    "year": year,
                    "source_name": hit["source_file"],
                    "source_url": "",
                    "summary_en": hit["excerpt"],
                    "summary_my": hit["excerpt"],
                    "verified": False,
                    "demo": False,
                    "score": hit["score"],
                }
            )

    scored.sort(key=lambda x: -x["score"])
    return scored[:20]


@app.get("/api/legal/documents/{doc_id}")
def legal_document(doc_id: str) -> dict:
    conn = db.connect()
    try:
        row = conn.execute("SELECT * FROM legal_documents WHERE id = ?", (doc_id,)).fetchone()
    finally:
        conn.close()
    if row is None:
        return JSONResponse(status_code=404, content={"detail": "not_found"})
    d = dict(row)
    item = _doc_public(d)
    item.update(
        {"summary_en": d["summary_en"], "summary_my": d["summary_my"],
         "body_en": d["body_en"], "body_my": d["body_my"]}
    )
    return item


@app.get("/api/scenarios")
def scenarios(category: str = "") -> list[dict]:
    conn = db.connect()
    try:
        if category:
            rows = conn.execute("SELECT * FROM scenarios WHERE category = ?", (category,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM scenarios").fetchall()
    finally:
        conn.close()
    return db.rows_to_dicts(rows)


# --- Help finder (verified organisations added later) ------------------------

ORGS_FILE = Path(__file__).resolve().parent.parent / "data" / "organisations.json"


@app.get("/api/help")
def help_data() -> dict:
    if ORGS_FILE.is_file():
        return json.loads(ORGS_FILE.read_text(encoding="utf-8"))
    return {"demo": True, "organisations": []}


# --- Accounts: normal-user login + profile questionnaire ---------------------
# Passwords: PBKDF2-HMAC-SHA256 (stdlib). Sessions: opaque token in an httpOnly
# cookie; only its SHA-256 is stored. Swap for Argon2 before any real deployment.

COOKIE_NAME = "hershield_session"
SESSION_DAYS = 30
_PBKDF2_ROUNDS = 200_000
_USERNAME_RE = re.compile(r"^[a-z0-9._-]{3,32}$")


def _hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, _PBKDF2_ROUNDS)
    return f"{salt.hex()}${digest.hex()}"


def _check_password(password: str, stored: str) -> bool:
    try:
        salt_hex, digest_hex = stored.split("$", 1)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), _PBKDF2_ROUNDS)
        return secrets.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


def _seed_admin() -> None:
    """Create/promote the police supporter account from ADMIN_USERNAME/ADMIN_PASSWORD
    in backend/.env (gitignored). Role 'police' = supporter dashboard only; this
    account is not a survivor account. Demo credential — change before real use."""
    try:
        from dotenv import load_dotenv

        load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    except Exception:
        pass
    username = os.environ.get("ADMIN_USERNAME", "").strip().lower()
    password = os.environ.get("ADMIN_PASSWORD", "")
    if not username or len(password) < 8:
        return
    conn = db.connect()
    try:
        existing = conn.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone()
        if existing:
            conn.execute("UPDATE users SET role = 'police' WHERE id = ?", (existing["id"],))
            conn.execute(
                "UPDATE users SET display_name = 'Support Officer' WHERE id = ? AND display_name = 'Police Support'",
                (existing["id"],),
            )
        else:
            cur = conn.execute(
                "INSERT INTO users (username, password_hash, display_name, role) VALUES (?, ?, ?, 'police')",
                (username, _hash_password(password), "Support Officer"),
            )
            conn.execute("INSERT INTO profiles (user_id) VALUES (?)", (cur.lastrowid,))
        conn.commit()
    finally:
        conn.close()


_seed_admin()


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _public_user(row) -> dict:
    return {
        "id": row["id"],
        "username": row["username"],
        "display_name": row["display_name"],
        "role": row["role"] if "role" in row.keys() else "user",
    }


def _public_profile(row) -> dict:
    if row is None:
        return {"completed": False}
    return {
        "language": row["language"],
        "region": row["region"],
        "situation_category": row["situation_category"],
        "trusted_contact_name": row["trusted_contact_name"],
        "trusted_contact_phone": row["trusted_contact_phone"],
        "discreet_default": bool(row["discreet_default"]),
        "completed": bool(row["completed"]),
    }


def _session_user(request: Request):
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        return None, None
    conn = db.connect()
    try:
        row = conn.execute(
            "SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?",
            (_token_hash(token),),
        ).fetchone()
        if row is None:
            return None, None
        expires = datetime.fromisoformat(row["expires_at"])
        if expires < datetime.now(timezone.utc):
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))
            conn.commit()
            return None, None
        profile = conn.execute("SELECT * FROM profiles WHERE user_id = ?", (row["id"],)).fetchone()
        return row, profile
    finally:
        conn.close()


def _unauthorized() -> JSONResponse:
    return JSONResponse(status_code=401, content={"detail": {"code": "not_authenticated"}})


class RegisterRequest(BaseModel):
    username: str
    password: str
    display_name: str = ""


class LoginRequest(BaseModel):
    username: str
    password: str


def _start_session(response: Response, user_id: int) -> None:
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)
    conn = db.connect()
    try:
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (_token_hash(token), user_id, expires.isoformat()),
        )
        conn.commit()
    finally:
        conn.close()
    response.set_cookie(
        COOKIE_NAME,
        token,
        httponly=True,
        samesite="lax",
        path="/",
        max_age=SESSION_DAYS * 24 * 3600,
    )


@app.post("/api/auth/register", status_code=201)
def register(body: RegisterRequest, response: Response) -> dict:
    username = body.username.strip().lower()
    if not _USERNAME_RE.match(username):
        return JSONResponse(status_code=422, content={"detail": {"code": "invalid_username"}})
    if len(body.password) < 8 or len(body.password) > 128:
        return JSONResponse(status_code=422, content={"detail": {"code": "weak_password"}})
    conn = db.connect()
    try:
        existing = conn.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone()
        if existing:
            return JSONResponse(status_code=409, content={"detail": {"code": "username_taken"}})
        cur = conn.execute(
            "INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)",
            (username, _hash_password(body.password), body.display_name.strip()[:100]),
        )
        user_id = cur.lastrowid
        conn.execute("INSERT INTO profiles (user_id) VALUES (?)", (user_id,))
        conn.commit()
        user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        profile = conn.execute("SELECT * FROM profiles WHERE user_id = ?", (user_id,)).fetchone()
    finally:
        conn.close()
    _start_session(response, user_id)
    return {"user": _public_user(user), "profile": _public_profile(profile)}


@app.post("/api/auth/login")
def login(body: LoginRequest, response: Response):
    username = body.username.strip().lower()
    conn = db.connect()
    try:
        user = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
        profile = (
            conn.execute("SELECT * FROM profiles WHERE user_id = ?", (user["id"],)).fetchone() if user else None
        )
    finally:
        conn.close()
    if user is None or not _check_password(body.password, user["password_hash"]):
        # Same response either way (no username enumeration).
        return JSONResponse(status_code=401, content={"detail": {"code": "invalid_credentials"}})
    _start_session(response, user["id"])
    return {"user": _public_user(user), "profile": _public_profile(profile)}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response) -> dict:
    token = request.cookies.get(COOKIE_NAME)
    if token:
        conn = db.connect()
        try:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))
            conn.commit()
        finally:
            conn.close()
    response.delete_cookie(COOKIE_NAME, path="/")
    return {"status": "logged_out"}


@app.get("/api/auth/me")
def me(request: Request):
    user, profile = _session_user(request)
    if user is None:
        return _unauthorized()
    return {"user": _public_user(user), "profile": _public_profile(profile)}


class ProfileUpdate(BaseModel):
    display_name: str | None = None
    language: str | None = None
    region: str | None = None
    situation_category: str | None = None
    trusted_contact_name: str | None = None
    trusted_contact_phone: str | None = None
    discreet_default: bool | None = None
    completed: bool | None = None


@app.put("/api/profiles/me")
def update_profile(body: ProfileUpdate, request: Request):
    user, _ = _session_user(request)
    if user is None:
        return _unauthorized()
    conn = db.connect()
    try:
        if body.display_name is not None:
            conn.execute("UPDATE users SET display_name = ? WHERE id = ?",
                         (body.display_name.strip()[:100], user["id"]))
        fields = {
            "language": body.language if body.language in ("my", "en") else None,
            "region": body.region.strip()[:100] if isinstance(body.region, str) else None,
            "situation_category": body.situation_category.strip()[:60] if isinstance(body.situation_category, str) else None,
            "trusted_contact_name": body.trusted_contact_name.strip()[:100] if isinstance(body.trusted_contact_name, str) else None,
            "trusted_contact_phone": body.trusted_contact_phone.strip()[:40] if isinstance(body.trusted_contact_phone, str) else None,
            "discreet_default": (1 if body.discreet_default else 0) if body.discreet_default is not None else None,
            "completed": (1 if body.completed else 0) if body.completed is not None else None,
        }
        sets = [f"{k} = ?" for k, v in fields.items() if v is not None]
        if sets:
            conn.execute(
                f"UPDATE profiles SET {', '.join(sets)}, updated_at = datetime('now') WHERE user_id = ?",
                (*[v for v in fields.values() if v is not None], user["id"]),
            )
        conn.commit()
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        profile = conn.execute("SELECT * FROM profiles WHERE user_id = ?", (user["id"],)).fetchone()
    finally:
        conn.close()
    return {"user": _public_user(user_row), "profile": _public_profile(profile)}


# --- Blind mode: speech-to-text / text-to-speech (lazy MyETSI models) --------
# Audio is processed transiently in memory and never stored or logged.

MAX_AUDIO_BYTES = 10 * 1024 * 1024


def _voice_error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"detail": {"code": code, "message": message}})


@app.get("/api/speech/capabilities")
def speech_capabilities() -> dict:
    from app.voice import capabilities

    return capabilities()


@app.post("/api/speech/transcribe")
async def speech_transcribe(request: Request, language: str = "my"):
    from fastapi.concurrency import run_in_threadpool

    from app.utils.audio import format_for_content_type, sniff_format
    from app.voice import VoiceUnavailableError, get_stt

    data = await request.body()
    if len(data) > MAX_AUDIO_BYTES:
        return _voice_error(413, "too_large", "Recording is too large.")
    fmt = format_for_content_type(request.headers.get("content-type")) or sniff_format(data)
    if fmt is None:
        return _voice_error(415, "unsupported_type", "Unsupported audio format.")
    try:
        service = get_stt("en" if language == "en" else "my")
    except VoiceUnavailableError:
        return _voice_error(503, "voice_unavailable", "Voice recognition is not available on this server.")
    from app.services.audio_processor import AudioError

    try:
        result = await run_in_threadpool(service.transcribe, data, fmt)
    except AudioError as exc:
        return _voice_error(422, exc.code, "Could not understand the recording.")
    except Exception:
        return _voice_error(500, "transcription_failed", "Speech recognition failed.")
    return {
        "text": result.text,
        "language": result.language,
        "engine": result.engine,
        "duration_seconds": result.duration_seconds,
    }


class SynthesizeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=600)
    language: str = Field(default="my", pattern="^(en|my)$")


@app.post("/api/speech/synthesize")
async def speech_synthesize(body: SynthesizeRequest):
    from fastapi.concurrency import run_in_threadpool
    from fastapi.responses import Response as StarletteResponse

    from app.voice import VoiceUnavailableError, get_tts

    try:
        service = get_tts(body.language)
    except VoiceUnavailableError:
        return _voice_error(503, "voice_unavailable", "The speaking voice is not available on this server.")
    from app.services.text_to_speech import NothingToSayError
    try:
        result = await run_in_threadpool(service.synthesize, body.text.strip())
    except NothingToSayError:
        return _voice_error(422, "nothing_to_say", "Nothing to say.")
    except Exception:
        return _voice_error(500, "synthesis_failed", "Speech synthesis failed.")
    return StarletteResponse(
        content=result.audio,
        media_type="audio/wav",
        headers={
            "X-Audio-Duration": str(result.duration_seconds),
            "X-TTS-Engine": result.engine,
            "Cache-Control": "no-store",
        },
    )


# --- Support cases + police/admin dashboard ----------------------------------
# A case exists ONLY when a woman explicitly sends one from AI Support
# (consent checkbox). Chat transcripts, journal and checker answers are
# never shared here. Guests may submit; the linked account (if any) is shown
# to the admin so follow-up is possible.

class CaseCreate(BaseModel):
    category: str = Field(default="general", max_length=40)
    summary: str = Field(min_length=10, max_length=2000)
    preferred_contact: str = Field(default="", max_length=120)
    urgency: str = Field(default="normal", pattern="^(normal|urgent)$")
    consent: bool = False
    consent_police: bool = False
    consent_medical: bool = False
    details: dict = Field(default_factory=dict)


_case_hits: dict[str, list[float]] = {}


def _case_rate_ok(key: str) -> bool:
    import time as _time

    now = _time.monotonic()
    hits = [t for t in _case_hits.get(key, []) if t > now - 3600]
    if len(hits) >= 10:
        _case_hits[key] = hits
        return False
    hits.append(now)
    _case_hits[key] = hits
    return True


@app.post("/api/cases", status_code=201)
def create_case(body: CaseCreate, request: Request):
    if not body.consent:
        return JSONResponse(status_code=422, content={"detail": {"code": "consent_required"}})
    ip = request.client.host if request.client else "unknown"
    if not _case_rate_ok(ip):
        return JSONResponse(status_code=429, content={"detail": {"code": "rate_limited"}})
    user, _profile = _session_user(request)
    details = {
        str(k)[:40]: (v if isinstance(v, bool) else str(v)[:500])
        for k, v in list((body.details or {}).items())[:30]
        if isinstance(v, (str, bool))
    }
    conn = db.connect()
    try:
        # Human reference code (HS-XXXXXX) + one-time access code (hashed at rest).
        for _attempt in range(5):
            ref = "HS-" + secrets.token_hex(3).upper()
            exists = conn.execute("SELECT id FROM support_cases WHERE ref_code = ?", (ref,)).fetchone()
            if not exists:
                break
        access_code = secrets.token_urlsafe(18)
        cur = conn.execute(
            "INSERT INTO support_cases (user_id, category, summary, preferred_contact, urgency, status, "
            "ref_code, access_hash, consent_police, consent_medical, details_json) "
            "VALUES (?, ?, ?, ?, ?, 'submitted', ?, ?, ?, ?, ?)",
            (
                user["id"] if user else None,
                body.category.strip()[:40] or "general",
                body.summary.strip(),
                body.preferred_contact.strip()[:120],
                body.urgency,
                ref,
                _token_hash(access_code),
                1 if body.consent_police else 0,
                1 if body.consent_medical else 0,
                json.dumps(details),
            ),
        )
        conn.commit()
        return {
            "id": cur.lastrowid,
            "ref_code": ref,
            "access_code": access_code,
            "status": "submitted",
        }
    finally:
        conn.close()


def _require_admin(request: Request):
    user, _profile = _session_user(request)
    if user is None:
        return None, _unauthorized()
    role = user["role"] if "role" in user.keys() else "user"
    if role != "police":
        return None, JSONResponse(status_code=403, content={"detail": {"code": "forbidden"}})
    return user, None


def _case_row(conn, case_id: int):
    return conn.execute(
        "SELECT c.*, u.username FROM support_cases c LEFT JOIN users u ON u.id = c.user_id WHERE c.id = ?",
        (case_id,),
    ).fetchone()


def _case_detail(conn, case_id: int) -> dict | None:
    row = _case_row(conn, case_id)
    if row is None:
        return None
    d = dict(row)
    d.pop("access_hash", None)
    try:
        d["details"] = json.loads(d.pop("details_json") or "{}")
    except (ValueError, TypeError):
        d["details"] = {}
    d["packet"] = d.pop("packet_text", "")
    d["consent_police"] = bool(d.get("consent_police"))
    d["consent_medical"] = bool(d.get("consent_medical"))
    msgs = conn.execute(
        "SELECT id, sender, body, created_at FROM case_messages WHERE case_id = ? ORDER BY id",
        (case_id,),
    ).fetchall()
    d["messages"] = db.rows_to_dicts(msgs)
    return d


def _case_access_ok(request: Request, row) -> bool:
    user, _profile = _session_user(request)
    if user is not None and row["user_id"] == user["id"]:
        return True
    code = request.headers.get("x-case-access") or ""
    stored = row["access_hash"] if "access_hash" in row.keys() else ""
    return bool(code) and bool(stored) and secrets.compare_digest(_token_hash(code), stored)


@app.get("/api/admin/cases")
def admin_cases(request: Request, status: str = ""):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        if status:
            rows = conn.execute(
                "SELECT c.*, u.username FROM support_cases c LEFT JOIN users u ON u.id = c.user_id "
                "WHERE c.status = ? ORDER BY c.id DESC LIMIT 200",
                (status,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT c.*, u.username FROM support_cases c LEFT JOIN users u ON u.id = c.user_id "
                "ORDER BY c.id DESC LIMIT 200"
            ).fetchall()
        return db.rows_to_dicts(rows)
    finally:
        conn.close()


@app.get("/api/admin/cases/{case_id}")
def admin_case_detail(case_id: int, request: Request):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        detail = _case_detail(conn, case_id)
        if detail is None:
            return JSONResponse(status_code=404, content={"detail": {"code": "case_not_found"}})
        return detail
    finally:
        conn.close()


class CaseUpdate(BaseModel):
    status: str = Field(
        pattern="^(submitted|reviewing|needs_info|info_provided|packet_ready|pending|reviewed|referred|closed)$"
    )
    admin_note: str | None = Field(default=None, max_length=1000)


@app.patch("/api/admin/cases/{case_id}")
def admin_update_case(case_id: int, body: CaseUpdate, request: Request):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        if body.admin_note is not None:
            cur = conn.execute(
                "UPDATE support_cases SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?",
                (body.status, body.admin_note.strip(), case_id),
            )
        else:
            cur = conn.execute(
                "UPDATE support_cases SET status = ?, updated_at = datetime('now') WHERE id = ?",
                (body.status, case_id),
            )
        conn.commit()
        if cur.rowcount == 0:
            return JSONResponse(status_code=404, content={"detail": {"code": "case_not_found"}})
        return _case_detail(conn, case_id)
    finally:
        conn.close()


@app.get("/api/cases/mine")
def my_cases(request: Request):
    user, _profile = _session_user(request)
    if user is None:
        return _unauthorized()
    conn = db.connect()
    try:
        rows = conn.execute(
            "SELECT c.*, u.username FROM support_cases c LEFT JOIN users u ON u.id = c.user_id "
            "WHERE c.user_id = ? ORDER BY c.id DESC",
            (user["id"],),
        ).fetchall()
        out = []
        for row in rows:
            d = dict(row)
            d.pop("access_hash", None)
            try:
                d["details"] = json.loads(d.pop("details_json") or "{}")
            except (ValueError, TypeError):
                d["details"] = {}
            d["packet"] = d.pop("packet_text", "")
            out.append(d)
        return out
    finally:
        conn.close()


@app.get("/api/cases/{case_id}")
def survivor_case_detail(case_id: int, request: Request):
    conn = db.connect()
    try:
        row = _case_row(conn, case_id)
        if row is None:
            return JSONResponse(status_code=404, content={"detail": {"code": "case_not_found"}})
        if not _case_access_ok(request, row):
            return JSONResponse(status_code=403, content={"detail": {"code": "case_access_denied"}})
        return _case_detail(conn, case_id)
    finally:
        conn.close()


class CaseMessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


@app.post("/api/cases/{case_id}/messages")
def survivor_reply(case_id: int, body: CaseMessageCreate, request: Request):
    conn = db.connect()
    try:
        row = _case_row(conn, case_id)
        if row is None:
            return JSONResponse(status_code=404, content={"detail": {"code": "case_not_found"}})
        if not _case_access_ok(request, row):
            return JSONResponse(status_code=403, content={"detail": {"code": "case_access_denied"}})
        conn.execute(
            "INSERT INTO case_messages (case_id, sender, body) VALUES (?, 'survivor', ?)",
            (case_id, body.body.strip()),
        )
        if row["status"] == "needs_info":
            conn.execute(
                "UPDATE support_cases SET status = 'info_provided', updated_at = datetime('now') WHERE id = ?",
                (case_id,),
            )
        conn.commit()
        return _case_detail(conn, case_id)
    finally:
        conn.close()


@app.post("/api/admin/cases/{case_id}/messages")
def helper_reply(case_id: int, body: CaseMessageCreate, request: Request):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        row = _case_row(conn, case_id)
        if row is None:
            return JSONResponse(status_code=404, content={"detail": {"code": "case_not_found"}})
        conn.execute(
            "INSERT INTO case_messages (case_id, sender, body) VALUES (?, 'helper', ?)",
            (case_id, body.body.strip()),
        )
        if row["status"] not in ("closed", "referred"):
            conn.execute(
                "UPDATE support_cases SET status = 'needs_info', updated_at = datetime('now') WHERE id = ?",
                (case_id,),
            )
        conn.commit()
        return _case_detail(conn, case_id)
    finally:
        conn.close()


@app.post("/api/admin/cases/{case_id}/packet")
def prepare_packet(case_id: int, request: Request):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        detail = _case_detail(conn, case_id)
        if detail is None:
            return JSONResponse(status_code=404, content={"detail": {"code": "case_not_found"}})
        from app.knowledge import search_knowledge
        from app.packet import build_packet

        lang = "my" if any("\u1000" <= c <= "\u109f" for c in detail["summary"]) else "en"
        related = search_knowledge(detail["summary"], lang, limit=3, conn=conn)
        packet = build_packet(detail, detail.get("details", {}), detail.get("messages", []), related)
        conn.execute(
            "UPDATE support_cases SET packet_text = ?, status = 'packet_ready', updated_at = datetime('now') WHERE id = ?",
            (packet, case_id),
        )
        conn.commit()
        return {"packet": packet, "case": _case_detail(conn, case_id)}
    finally:
        conn.close()


# --- Feedback + survivor data controls ---------------------------------------
# Feedback stores only a rating (+ optional short comment). The AI text and
# the user's words are NOT stored (privacy: they may contain disclosures).

class FeedbackCreate(BaseModel):
    rating: str = Field(pattern="^(up|down)$")
    category: str = Field(default="", max_length=40)
    comment: str = Field(default="", max_length=300)


@app.post("/api/feedback", status_code=201)
def create_feedback(body: FeedbackCreate) -> dict:
    conn = db.connect()
    try:
        conn.execute(
            "INSERT INTO ai_feedback (rating, category, comment) VALUES (?, ?, ?)",
            (body.rating, body.category.strip()[:40], body.comment.strip()[:300]),
        )
        conn.commit()
        return {"status": "recorded"}
    finally:
        conn.close()


@app.delete("/api/profiles/me/data")
def delete_my_data(request: Request):
    """Erase server-side data for this account: cases (+ messages), profile
    answers. The account itself stays. Device-only data (journal etc.) is
    cleared by the frontend on this device."""
    user, _profile = _session_user(request)
    if user is None:
        return _unauthorized()
    conn = db.connect()
    try:
        conn.execute("DELETE FROM support_cases WHERE user_id = ?", (user["id"],))
        conn.execute(
            "UPDATE profiles SET language = 'my', region = '', situation_category = '', "
            "trusted_contact_name = '', trusted_contact_phone = '', discreet_default = 0, "
            "updated_at = datetime('now') WHERE user_id = ?",
            (user["id"],),
        )
        conn.commit()
        return {"status": "deleted"}
    finally:
        conn.close()


class DeleteAccountRequest(BaseModel):
    password: str


@app.delete("/api/profiles/me")
def delete_my_account(body: DeleteAccountRequest, request: Request, response: Response):
    user, _profile = _session_user(request)
    if user is None:
        return _unauthorized()
    if not _check_password(body.password, user["password_hash"]):
        return JSONResponse(status_code=403, content={"detail": {"code": "wrong_password"}})
    conn = db.connect()
    try:
        # Cases are removed with her account (they are hers); sessions/profile cascade.
        conn.execute("DELETE FROM support_cases WHERE user_id = ?", (user["id"],))
        conn.execute("DELETE FROM users WHERE id = ?", (user["id"],))
        conn.commit()
    finally:
        conn.close()
    response.delete_cookie(COOKIE_NAME, path="/")
    return {"status": "deleted"}


# --- Helper network (survivor-controlled human support) ---------------------
# Helpers apply; only an admin can verify or block them. The public list shows
# verified helpers only. Helpers see only cases a survivor explicitly sent.

class HelperApply(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)
    bio: str = Field(default="", max_length=500)
    region: str = Field(default="", max_length=80)
    languages: str = Field(default="", max_length=80)


def _helper_public(row) -> dict:
    keys = row.keys()
    return {
        "user_id": row["user_id"],
        "display_name": row["display_name"],
        "bio": row["bio"],
        "region": row["region"],
        "languages": row["languages"],
        "status": row["status"],
        "verified_at": row["verified_at"],
        "letter_name": row["letter_name"] if "letter_name" in keys else "",
    }


@app.post("/api/helpers/apply", status_code=201)
def helper_apply(body: HelperApply, request: Request):
    user, _profile = _session_user(request)
    if user is None:
        return _unauthorized()
    conn = db.connect()
    try:
        existing = conn.execute("SELECT status FROM helpers WHERE user_id = ?", (user["id"],)).fetchone()
        if existing and existing["status"] == "verified":
            return JSONResponse(status_code=409, content={"detail": {"code": "already_verified"}})
        conn.execute(
            "INSERT INTO helpers (user_id, display_name, bio, region, languages, status) "
            "VALUES (?, ?, ?, ?, ?, 'pending') "
            "ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name, "
            "bio = excluded.bio, region = excluded.region, languages = excluded.languages, "
            "status = CASE WHEN helpers.status = 'blocked' THEN 'blocked' ELSE 'pending' END",
            (
                user["id"],
                body.display_name.strip(),
                body.bio.strip(),
                body.region.strip(),
                body.languages.strip(),
            ),
        )
        conn.commit()
        return {"status": "pending", "note": "An administrator will review your application."}
    finally:
        conn.close()


@app.get("/api/helpers")
def helpers_public() -> list[dict]:
    conn = db.connect()
    try:
        rows = conn.execute("SELECT * FROM helpers WHERE status = 'verified' ORDER BY display_name").fetchall()
        return [_helper_public(r) for r in rows]
    finally:
        conn.close()


# The NGO recommendation letter proves a helper is vouched for. Stored on the
# server (not device-only) because the admin must read it; never listed publicly.
HELPER_LETTER_DIR = Path(__file__).resolve().parent.parent / "data" / "helper_letters"
MAX_LETTER_BYTES = 5 * 1024 * 1024
LETTER_TYPES = {
    "application/pdf": ".pdf",
    "image/png": ".png",
    "image/jpeg": ".jpg",
}


@app.post("/api/helpers/letter")
async def upload_helper_letter(request: Request):
    user, _profile = _session_user(request)
    if user is None:
        return _unauthorized()
    conn = db.connect()
    try:
        row = conn.execute("SELECT user_id FROM helpers WHERE user_id = ?", (user["id"],)).fetchone()
        if row is None:
            return JSONResponse(status_code=422, content={"detail": {"code": "apply_first"}})
        data = await request.body()
        if len(data) > MAX_LETTER_BYTES:
            return JSONResponse(status_code=413, content={"detail": {"code": "too_large"}})
        content_type = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
        if content_type not in LETTER_TYPES:
            return JSONResponse(status_code=415, content={ "detail": {"code": "unsupported_type"}})
        if not data.startswith((b"%PDF", b"\x89PNG", b"\xff\xd8")):
            return JSONResponse(status_code=415, content={"detail": {"code": "unsupported_type"}})
        HELPER_LETTER_DIR.mkdir(parents=True, exist_ok=True)
        digest = hashlib.sha256(data).hexdigest()[:12]
        suffix = LETTER_TYPES[content_type]
        path = HELPER_LETTER_DIR / f"helper-{user['id']}-{digest}{suffix}"
        path.write_bytes(data)
        original = (request.headers.get("x-file-name") or f"letter{suffix}")[:100]
        conn.execute(
            "UPDATE helpers SET letter_name = ?, letter_path = ? WHERE user_id = ?",
            (original, path.name, user["id"]),
        )
        conn.commit()
        return {"status": "saved", "letter_name": original}
    finally:
        conn.close()


@app.get("/api/admin/helpers/{user_id}/letter")
def admin_helper_letter(user_id: int, request: Request):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        row = conn.execute("SELECT letter_name, letter_path FROM helpers WHERE user_id = ?", (user_id,)).fetchone()
    finally:
        conn.close()
    if row is None or not row["letter_path"]:
        return JSONResponse(status_code=404, content={"detail": {"code": "letter_not_found"}})
    path = HELPER_LETTER_DIR / row["letter_path"]
    if not path.is_file():
        return JSONResponse(status_code=404, content={"detail": {"code": "letter_not_found"}})
    return FileResponse(path, filename=row["letter_name"] or path.name)


@app.get("/api/admin/helpers")
def helpers_admin(request: Request):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        rows = conn.execute(
            "SELECT h.*, u.username FROM helpers h JOIN users u ON u.id = h.user_id ORDER BY h.status, h.display_name"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


class HelperStatus(BaseModel):
    status: str = Field(pattern="^(pending|verified|blocked)$")


@app.patch("/api/admin/helpers/{user_id}")
def helper_set_status(user_id: int, body: HelperStatus, request: Request):
    _admin, err = _require_admin(request)
    if err:
        return err
    conn = db.connect()
    try:
        cur = conn.execute(
            "UPDATE helpers SET status = ?, verified_at = CASE WHEN ? = 'verified' THEN datetime('now') ELSE NULL END WHERE user_id = ?",
            (body.status, body.status, user_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return JSONResponse(status_code=404, content={"detail": {"code": "helper_not_found"}})
        row = conn.execute("SELECT * FROM helpers WHERE user_id = ?", (user_id,)).fetchone()
        return _helper_public(row)
    finally:
        conn.close()


# --- Serve the built frontend (single-command demo) --------------------------
# /api/* routes are registered above and win. Any other path serves the SPA:
# real files (assets, favicon) from dist, everything else index.html so deep
# links like /support or /journal survive a reload (client router takes over).

if FRONTEND_DIST.is_dir():
    _DIST_ROOT = FRONTEND_DIST.resolve()

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            # Unknown API path: JSON 404, never the website.
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        candidate = (_DIST_ROOT / full_path).resolve()
        inside = str(candidate).startswith(str(_DIST_ROOT))
        if full_path and inside and candidate.is_file():
            return FileResponse(candidate)
        if full_path and "." in Path(full_path).name:
            # Missing file with an extension (e.g. /assets/old-hash.js): honest 404.
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        return FileResponse(_DIST_ROOT / "index.html", headers={"Cache-Control": "no-cache"})
