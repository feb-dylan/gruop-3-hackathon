"""Ingest team source files (data/team_sources/) and print the provenance report.

Run from backend/:  python -m scripts.ingest_team_data
Idempotent: files are skipped when their SHA-256 is already ingested.
"""

from app import db
from app.ingest import ingest_team_sources


def main() -> None:
    db.init_db()
    ingest_team_sources()

    conn = db.connect()
    try:
        sources = conn.execute(
            "SELECT file_name, category, language, chunk_count, char_count, sha256 "
            "FROM knowledge_sources ORDER BY file_name"
        ).fetchall()
        print(f"{'FILE':<26} {'CATEGORY':<10} {'LANG':<5} {'CHUNKS':<7} {'CHARS':<7} SHA")
        for s in sources:
            print(
                f"{s['file_name']:<26} {s['category']:<10} {s['language']:<5} "
                f"{s['chunk_count']:<7} {s['char_count']:<7} {s['sha256'][:12]}"
            )
        print()
        for s in sources:
            print(f"== {s['file_name']} ({s['language']} KB, {s['category']}) ==")
            for chunk in conn.execute(
                "SELECT heading, language, category FROM knowledge_chunks WHERE source_id = "
                "(SELECT id FROM knowledge_sources WHERE file_name = ?) ORDER BY chunk_index",
                (s["file_name"],),
            ).fetchall():
                print(f"  [{chunk['language']}/{chunk['category']}] {chunk['heading']}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
