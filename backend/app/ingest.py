"""Ingest the team's searchable source files into the knowledge base.

Two language-partitioned KBs in one SQLite DB (decided design):
- English KB: Penal Code extracts from the team .docx files (§319–352 physical,
  §375/376/354 sexual, §499–506 emotional), chunked per section.
- Burmese KB: team Laws.txt — Burmese summaries mapping abuse categories to
  Penal Code sections plus the Communications Act and Child Rights Law,
  chunked per section/paragraph.

Every chunk keeps provenance: source file + heading/section. Ingestion is
idempotent by SHA-256 of the source file. Originals live in data/team_sources/.
"""

import hashlib
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

TEAM_DIR = Path(__file__).resolve().parent.parent / "data" / "team_sources"
_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
_SECTION_NUM = re.compile(r"^\d{3,4}$")
_MY_SECTION = re.compile(r"^[၀-၉0-9]+။\s*(.+)$")

FILE_CATEGORY = {
    "sexual abuse.docx": "sexual",
    "sexual_abuse_mm.docx": "sexual",
    "myanmar_digital_abuse_mm.docx": "digital",
    "myanmar_economic_abuse_mm.docx": "economic",
    "myanmar_emotional_abuse_mm.docx": "emotional",
    "myanmar_physical_abuse_mm.docx": "physical",
    "istanbul convention (en).txt": "prevention",
    "emotional abuse.docx": "emotional",
    "physical abuse.docx": "physical",
    "telecommunications law 2013 (en).txt": "digital",
    "child rights law 2019 (en).txt": "sexual",
    "gen service provision myanmar (en).txt": "services",
    "myanmar penal code 1860 (mlis 2019) en.txt": "laws_generic",
    "nnedv technology safety (en).txt": "digital",
    "who respect framework (en).txt": "prevention",
    "case sghc 119-2017 hurt (en).txt": "physical",
}


def penal_section_category(num: int) -> str:
    if 319 <= num <= 338 or num in (351, 352):
        return "physical"
    if num in (354, 355, 375, 376):
        return "sexual"
    if 499 <= num <= 506:
        return "emotional"
    return "laws_generic"

_SECTION_CATEGORY_WORDS = [
    ("physical", ("physical", "ကိုယ်ထိလက်ရောက်")),
    ("emotional", ("emotional", "စိတ်ပိုင်း")),
    ("sexual", ("sexual", "လိင်ပိုင်း")),
    ("economic", ("economic", "စီးပွားရေး")),
    ("digital", ("digital", "ဒစ်ဂျစ်တယ်")),
]


def detect_language(text: str) -> str:
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return "en"
    myanmar = sum(1 for c in letters if "\u1000" <= c <= "\u109f")
    return "my" if myanmar / len(letters) >= 0.25 else "en"


def extract_docx_paragraphs(path: Path) -> list[str]:
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    paras: list[str] = []
    for p in root.iter(f"{_W}p"):
        text = "".join(t.text or "" for t in p.findall(f".//{_W}t")).strip()
        if text:
            paras.append(text)
    return paras


def chunk_english_docx(paras: list[str], category: str, section_category=None) -> list[dict]:
    """One chunk per Penal Code section (number paragraph starts a chunk)."""
    chunks: list[dict] = []
    current: dict | None = None

    def flush():
        if current and "\n".join(current["lines"]).strip():
            chunks.append(current)

    i = 0
    while i < len(paras):
        para = paras[i]
        if _SECTION_NUM.match(para):
            flush()
            title = paras[i + 1] if i + 1 < len(paras) else ""
            chunk_category = section_category(int(para)) if section_category else category
            current = {
                "heading": f"Section {para} — {title}".strip(" —"),
                "category": chunk_category,
                "language": "en",
                "lines": [title] if title else [],
            }
            if title:
                i += 1  # title consumed as heading start
        elif current is None:
            current = {"heading": para[:80], "category": category, "language": "en", "lines": [para]}
        else:
            current["lines"].append(para)
        i += 1
    flush()
    for c in chunks:
        c["text"] = "\n".join(c.pop("lines")).strip()
    return [c for c in chunks if c["text"]]


def chunk_generic_text(text: str, category: str) -> list[dict]:
    """Paragraph/window chunking for extracted English texts without section lines."""
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text) if b.strip()]
    chunks: list[dict] = []
    buf: list[str] = []
    buf_len = 0

    def flush():
        nonlocal buf, buf_len
        if buf:
            joined = "\n".join(buf).strip()
            if joined:
                chunks.append(
                    {
                        "heading": joined.splitlines()[0][:70],
                        "category": category,
                        "language": detect_language(joined),
                        "text": joined,
                    }
                )
            buf, buf_len = [], 0

    for block in blocks:
        for line in block.splitlines():
            line = line.strip()
            if not line:
                continue
            if buf_len + len(line) > 1200 and buf:
                flush()
            buf.append(line)
            buf_len += len(line)
    flush()
    return chunks


def _category_for_heading(heading: str, fallback: str) -> str:
    low = heading.lower()
    for category, words in _SECTION_CATEGORY_WORDS:
        if any(w.lower() in low for w in words):
            return category
    return fallback


def chunk_burmese_txt(text: str) -> list[dict]:
    """Laws.txt: one chunk per paragraph; numbered headings set the category."""
    chunks: list[dict] = []
    section = "Laws"
    category = "laws_generic"
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        m = _MY_SECTION.match(line)
        if m:
            section = m.group(1).strip()
            category = _category_for_heading(section, category)
            chunks.append(
                {"heading": section, "category": category, "language": detect_language(line), "text": line}
            )
        else:
            chunks.append(
                {
                    "heading": f"{section} — {line[:48]}",
                    "category": category,
                    "language": detect_language(line),
                    "text": line,
                }
            )
    return chunks


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ingest_team_sources(conn=None) -> list[dict]:
    """Ingest every file in data/team_sources/. Returns a provenance report."""
    from app import db as dbmod

    own_conn = conn is None
    conn = conn or dbmod.connect()
    report: list[dict] = []
    try:
        files = sorted(p for p in TEAM_DIR.iterdir() if p.is_file()) if TEAM_DIR.is_dir() else []
        for path in files:
            digest = _sha256(path)
            existing = conn.execute(
                "SELECT id FROM knowledge_sources WHERE sha256 = ?", (digest,)
            ).fetchone()
            if existing:
                count = conn.execute(
                    "SELECT COUNT(*) FROM knowledge_chunks WHERE source_id = ?", (existing["id"],)
                ).fetchone()[0]
                report.append(
                    {"file": path.name, "status": "already_ingested", "chunks": count, "sha256": digest[:12]}
                )
                continue

            lower = path.name.lower()
            default_category = FILE_CATEGORY.get(lower, "laws_generic")
            if path.suffix.lower() == ".docx":
                paras = extract_docx_paragraphs(path)
                joined = "\n".join(paras)
                if detect_language(joined) == "my":
                    chunks = chunk_generic_text(joined, default_category)
                    title = paras[0][:60] if paras else path.stem
                    for c in chunks:
                        c["heading"] = f"{title} — {c['heading'][:40]}" if not c["heading"].startswith(title) else c["heading"]
                else:
                    chunks = chunk_english_docx(paras, default_category)
            elif path.suffix.lower() == ".txt":
                text = path.read_text(encoding="utf-8")
                if detect_language(text) == "my":
                    chunks = chunk_burmese_txt(text)
                else:
                    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
                    has_sections = any(_SECTION_NUM.match(ln) for ln in lines)
                    if "penal code" in lower:
                        chunks = chunk_english_docx(lines, default_category, penal_section_category)
                    elif has_sections:
                        chunks = chunk_english_docx(lines, default_category)
                    else:
                        chunks = chunk_generic_text(text, default_category)
            else:
                continue

            # Replace any older copy of the same filename (edited source file).
            old = conn.execute(
                "SELECT id FROM knowledge_sources WHERE file_name = ?", (path.name,)
            ).fetchone()
            if old:
                conn.execute("DELETE FROM knowledge_chunks WHERE source_id = ?", (old["id"],))
                conn.execute("DELETE FROM knowledge_sources WHERE id = ?", (old["id"],))

            languages = [c["language"] for c in chunks]
            majority = "my" if languages.count("my") >= languages.count("en") else "en"
            category = chunks[0]["category"] if chunks else FILE_CATEGORY.get(lower, "laws_generic")
            cur = conn.execute(
                "INSERT INTO knowledge_sources (file_name, category, language, sha256, char_count, chunk_count, imported_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    path.name,
                    category,
                    majority,
                    digest,
                    sum(len(c["text"]) for c in chunks),
                    len(chunks),
                    datetime.now(timezone.utc).isoformat(),
                ),
            )
            source_id = cur.lastrowid
            conn.executemany(
                "INSERT INTO knowledge_chunks (source_id, chunk_index, heading, text, language, category) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                [
                    (source_id, idx, c["heading"], c["text"], c["language"], c["category"])
                    for idx, c in enumerate(chunks)
                ],
            )
            conn.commit()
            report.append(
                {
                    "file": path.name,
                    "status": "ingested",
                    "chunks": len(chunks),
                    "language": majority,
                    "category": category,
                    "headings": [c["heading"] for c in chunks],
                    "sha256": digest[:12],
                }
            )
    finally:
        if own_conn:
            conn.close()
    return report
