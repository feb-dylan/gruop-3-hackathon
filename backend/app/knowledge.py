"""Knowledge-base retrieval for the AI Support chat.

Two KBs, partitioned by chunk.language ('en' | 'my'). The chat query searches
its own language first and only falls back to the other language when nothing
matches. Scoring is deterministic keyword overlap (words for English,
tokens + character-trigram overlap for Burmese) plus a boost when the chunk
category matches a detected abuse indicator. Every hit carries provenance
(source file + heading) so answers can always show where text came from.
"""

import re

_WORD = re.compile(r"[a-z0-9]+")
_STOP = {
    "the", "and", "for", "with", "has", "have", "was", "were", "are", "will",
    "whoever", "said", "shall", "any", "his", "her", "him", "she", "who",
}


def _tokens(query: str, language: str) -> list[str]:
    lowered = query.lower()
    if language == "my":
        raw = re.split(r"[\s,.;:!?()\[\]\"'’/]+", lowered)
        return [t for t in raw if len(t) >= 2]
    return [t for t in _WORD.findall(lowered) if len(t) >= 3 and t not in _STOP]


def _trigrams(text: str) -> set[str]:
    compact = re.sub(r"\s+", "", text.lower())
    return {compact[i : i + 3] for i in range(len(compact) - 2)}


def _score(query: str, tokens: list[str], heading: str, text: str) -> float:
    score = 0.0
    haystack = text.lower()
    heading_low = heading.lower()
    for token in tokens:
        if token.isdigit() and token in heading_low:
            score += 10.0  # section-number match is a strong signal
        if token in heading_low:
            score += 3.0
        elif token in haystack:
            # Presence counts, repetition barely does: a chunk covering more
            # distinct query terms beats a repetitive chunk repeating one term.
            score += 1.0 + min(haystack.count(token), 3) * 0.1
    if tokens and any("\u1000" <= c <= "\u109f" for c in query):
        overlap = len(_trigrams(query) & _trigrams(text))
        score += overlap * 0.5
    return score


def _excerpt(text: str, tokens: list[str], width: int = 320) -> str:
    lowered = text.lower()
    positions = [lowered.find(t) for t in tokens if t in lowered]
    if not positions:
        return text[:width].replace("\n", " ").strip()
    start = max(0, min(positions) - 80)
    return text[start : start + width].replace("\n", " ").strip()


def search_knowledge(
    query: str,
    language: str,
    categories: list[str] | None = None,
    limit: int = 3,
    conn=None,
) -> list[dict]:
    from app import db as dbmod

    own = conn is None
    conn = conn or dbmod.connect()
    try:
        rows = conn.execute(
            "SELECT kc.heading, kc.text, kc.language, kc.category, ks.file_name "
            "FROM knowledge_chunks kc JOIN knowledge_sources ks ON ks.id = kc.source_id"
        ).fetchall()
    finally:
        if own:
            conn.close()

    wanted = "my" if language == "my" else "en"
    tokens = _tokens(query, wanted if rows else language)
    # Tokenise against the query's own script too (mixed-language queries).
    if not tokens:
        tokens = _tokens(query, "en") + _tokens(query, "my")

    def rank(subset):
        scored = []
        for row in subset:
            s = _score(query, tokens, row["heading"], row["text"])
            if categories and row["category"] in categories:
                s += 2.0
            if s > 0:
                scored.append((s, row))
        scored.sort(key=lambda item: -item[0])
        return scored

    ranked = rank([r for r in rows if r["language"] == wanted])
    if not ranked:
        ranked = rank(rows)  # fallback: the other language KB
    return [
        {
            "source_file": row["file_name"],
            "heading": row["heading"],
            "category": row["category"],
            "language": row["language"],
            "excerpt": _excerpt(row["text"], tokens),
            "score": round(score, 2),
        }
        for score, row in ranked[:limit]
    ]
