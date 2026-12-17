# Knowledge Sources — provenance report

Team-provided searchable data, saved in `backend/data/team_sources/` and
ingested into SQLite (`knowledge_sources` + `knowledge_chunks`) by
`python -m scripts.ingest_team_data` (idempotent by SHA-256; also runs
automatically at backend startup).

## System decision: two language-partitioned knowledge bases

One database, two KBs separated by each chunk's `language` (`en` / `my`):

- **English KB** — team `.docx` Penal Code extracts, one chunk per section.
- **Burmese KB** — team `Laws.txt`, one chunk per paragraph under its
  category heading (Physical / Emotional / Sexual / Economic / Digital).

AI Support chat retrieval (`app/knowledge.py`) searches the **user's
language first** and only falls back to the other KB when nothing matches.
Scoring: keyword overlap (words for English; tokens + character-trigram
overlap for Burmese), section-number match boost, and a boost when the chunk
category matches a detected abuse indicator. Every hit returns its source
file + heading, shown in the chat under "From our knowledge base".

## Which file is which

| File | KB | Category | Chunks | Content (headings) |
|---|---|---|---|---|
| `Physical Abuse.docx` | en | physical | 8 | §319 Hurt · §320 Grievous hurt · §321 Voluntarily causing hurt · §322 Voluntarily causing grievous hurt · §324 Hurt by dangerous weapons/means · §325 Punishment · §351 Assault · §352 Punishment for assault |
| `Sexual Abuse.docx` | en | sexual | 3 | §375 Rape · §376 (see note) · §354 Assault/criminal force to woman with intent to outrage modesty |
| `Emotional Abuse.docx` | en | emotional | 6 | §499 Defamation · §500 Punishment for defamation · §503 Criminal intimidation · §504 Intentional insult · §505 Public mischief · §506 Punishment for criminal intimidation |
| `Laws.txt` | my | physical/emotional/sexual/economic/digital | 25 | Burmese summaries: Physical (§321/323, §322/325, §351/352) · Emotional (§503/506, §499/500, §504) · Sexual (§375/376, §354, Child Rights Law 2019) · Economic (property/labour/family provisions) · Digital (Communications Act §66(d), §503/506/499, password/phone notes) |

Total: **42 chunks** (17 en + 25 my).

## Flags for the team

1. **`Sexual Abuse.docx` §376**: the heading in the source file reads
   *"Assault or criminal force in attempt to commit theft of property carried
   by a person."* Ingested faithfully as-is — please verify this section text
   against the official Penal Code; the neighbouring §375/§354 look correct.
2. `Laws.txt` is the team's own Burmese summary (not official law text).
   It is stored and cited as a team source; the app also keeps the separate
   official-source summaries in Know Your Rights (Constitution, Penal Code,
   CEDAW, PoVAW draft explainer, UN Women, UK/US comparative) — the two
   layers are distinct in the DB (`legal_documents` vs `knowledge_chunks`).
3. Burmese text is ingested as-is (UTF-8). Please confirm `Laws.txt` is
   Myanmar Unicode (not Zawgyi) before wider use.

## Adding more team data

Drop files into `backend/data/team_sources/` and run
`python -m scripts.ingest_team_data` from `backend/`. `.docx` files are
chunked per numbered section; `.txt` files per paragraph (numbered Burmese
headings `၁။` … set chunk categories). Language is detected per chunk.
