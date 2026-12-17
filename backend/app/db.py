"""SQLite storage (stdlib only, lean hackathon design).

Tables:
- legal_documents: law texts/summaries with sources (local Myanmar first, global comparative second)
- scenarios: anonymised illustrative scenarios based on public reports/judgments
- users / profiles / sessions: normal-user login + profile questionnaire.
  Journal content and media NEVER reach this database — they stay on the device.
"""

import sqlite3
import threading
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "hershield.db"
_lock = threading.Lock()


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


SCHEMA = """
CREATE TABLE IF NOT EXISTS legal_documents (
    id TEXT PRIMARY KEY,
    title_en TEXT NOT NULL,
    title_my TEXT NOT NULL,
    jurisdiction TEXT NOT NULL,
    category TEXT NOT NULL,
    year INTEGER,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL DEFAULT '',
    summary_en TEXT NOT NULL,
    summary_my TEXT NOT NULL,
    body_en TEXT NOT NULL DEFAULT '',
    body_my TEXT NOT NULL DEFAULT '',
    verified INTEGER NOT NULL DEFAULT 0,
    demo INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS scenarios (
    id TEXT PRIMARY KEY,
    title_en TEXT NOT NULL,
    title_my TEXT NOT NULL,
    category TEXT NOT NULL,
    summary_en TEXT NOT NULL,
    summary_my TEXT NOT NULL,
    next_steps_en TEXT NOT NULL,
    next_steps_my TEXT NOT NULL,
    source_name TEXT NOT NULL,
    illustrative INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    language TEXT NOT NULL DEFAULT 'my',
    region TEXT NOT NULL DEFAULT '',
    situation_category TEXT NOT NULL DEFAULT '',
    trusted_contact_name TEXT NOT NULL DEFAULT '',
    trusted_contact_phone TEXT NOT NULL DEFAULT '',
    discreet_default INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS support_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    preferred_contact TEXT NOT NULL DEFAULT '',
    urgency TEXT NOT NULL DEFAULT 'normal',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS knowledge_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL,
    category TEXT NOT NULL,
    language TEXT NOT NULL,
    sha256 TEXT NOT NULL UNIQUE,
    char_count INTEGER NOT NULL DEFAULT 0,
    chunk_count INTEGER NOT NULL DEFAULT 0,
    imported_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS knowledge_chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id INTEGER NOT NULL REFERENCES knowledge_sources(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    heading TEXT NOT NULL,
    text TEXT NOT NULL,
    language TEXT NOT NULL,
    category TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chunks_language ON knowledge_chunks(language);
CREATE INDEX IF NOT EXISTS idx_chunks_category ON knowledge_chunks(category);
"""


def init_db() -> None:
    with _lock:
        conn = connect()
        try:
            conn.executescript(SCHEMA)
            # Migration: users.role for normal-user vs admin (police dashboard).
            columns = {r[1] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
            if "role" not in columns:
                conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'")
                conn.commit()
            # Demo seed documents were removed from the codebase (2026-12-17):
            # purge any already seeded in existing local databases.
            conn.execute("DELETE FROM legal_documents WHERE demo = 1")
            conn.commit()
            count = conn.execute("SELECT COUNT(*) FROM legal_documents").fetchone()[0]
            if count == 0:
                from app.seed_data import LEGAL_DOCUMENTS, SCENARIOS

                conn.executemany(
                    "INSERT INTO legal_documents (id,title_en,title_my,jurisdiction,category,year,"
                    "source_name,source_url,summary_en,summary_my,body_en,body_my,verified,demo) "
                    "VALUES (:id,:title_en,:title_my,:jurisdiction,:category,:year,:source_name,"
                    ":source_url,:summary_en,:summary_my,:body_en,:body_my,:verified,:demo)",
                    LEGAL_DOCUMENTS,
                )
                conn.executemany(
                    "INSERT INTO scenarios (id,title_en,title_my,category,summary_en,summary_my,"
                    "next_steps_en,next_steps_my,source_name,illustrative) "
                    "VALUES (:id,:title_en,:title_my,:category,:summary_en,:summary_my,"
                    ":next_steps_en,:next_steps_my,:source_name,:illustrative)",
                    SCENARIOS,
                )
                conn.commit()
            # Team knowledge base (en/my partitioned chunks from data/team_sources/).
            conn.close()
            from app.ingest import ingest_team_sources

            ingest_team_sources()
            return
        finally:
            conn.close()


def rows_to_dicts(rows) -> list[dict]:
    return [dict(r) for r in rows]
