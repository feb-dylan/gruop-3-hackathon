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

Total (team batch): **42 chunks** (17 en + 25 my). See Batch 2 below for the official-source additions (KB total now 119 chunks).

## Batch 2 — official sources found & ingested (2026-12-17)

Extracted from official/public PDFs into `data/team_sources/` (extractor kept
out of the repo; texts are the ingested sources of record):

| File | KB | Category | Chunks | Source (official) |
|---|---|---|---|---|
| `Myanmar Penal Code 1860 (MLIS 2019) EN.txt` | en | physical/sexual/emotional per section | 35 | Myanmar Law Information System via UNODC SHERLOC — Penal Code incorporating amendments to 25 March 2019. Sections 319–338, 351–355, 375–376, 499–506. **Authoritative §376** ("Punishment for rape", incl. wife sub-sections) — supersedes the team docx §376 text where they differ. |
| `Telecommunications Law 2013 (EN).txt` | en | digital | 4 | Myanmar Trade Portal (Ministry of Transport and Communications). §66 incl. (d) extortion/coercion/unlawful restriction/defamation via network. Note: this translation predates the 2017 amendment (max 3 years → 2 years, bail, affected-person complaints per Library of Congress). |
| `Child Rights Law 2019 (EN).txt` | en | sexual | 7 | Child Rights Law No. 22/2019, unofficial English translation via IOM/Watchlist mirror (MLIS original). Definition windows: sexual/emotional violence, protection chapter, offences. |
| `GEN Service Provision Myanmar (EN).txt` | en | services | 31 | Gender Equality Network (LIFT), *Service Provision for GBV Survivors in Myanmar* — service mapping/survivor-centred approach. **Contacts are NOT auto-published to Find Help** — team must verify current details first (directory describes services circa 2018). |

KB totals after Batch 2: **119 chunks (94 en + 25 my)** across 8 files.
Retrieval scoring now uses token coverage (presence, not repetition) so
short precise sections (e.g. Telecom §66) outrank long repetitive ones.

## Batch 3 — safety guidance + real case (2026-12-17)

| File | KB | Category | Chunks | Source |
|---|---|---|---|---|
| `NNEDV Technology Safety (EN).txt` | en | digital | 14 | NNEDV Safety Net — Technology Safety Plan + Internet & Computer Safety (spyware, safer devices, password/account safety) |
| `WHO RESPECT Framework (EN).txt` | en | prevention | 25 | WHO/UN Women *RESPECT women* 2nd ed. (2025) — facts + seven prevention strategies |
| `Case SGHC 119-2017 Hurt (EN).txt` | en | physical | 58 | *Public Prosecutor v Ang Lilian* [2017] SGHC 119 (Singapore High Court) — voluntarily causing hurt to a Myanmar domestic worker; evidence/credibility findings inc. failure-to-seek-help reasoning |

KB totals after Batch 3: **216 chunks (191 en + 25 my)** across 11 files.

## Batch 4 — Myanmar abuse-case books + Istanbul Convention (2026-12-17)

Team-provided Burmese documents (all verified clean Myanmar Unicode,
zawgyi probability 0.000) plus one fetched international law book:

| File | KB | Category | Chunks | Notes |
|---|---|---|---|---|
| `Myanmar_physical_abuse_MM.docx` | my | physical | 11 | Team Burmese Penal Code extract (WIPO Lex cited in source) |
| `Myanmar_emotional_abuse_MM.docx` | my | emotional | 7 | Team Burmese extract |
| `Myanmar_economic_abuse_MM.docx` | my | economic | 20 | Team Burmese extract |
| `Myanmar_digital_abuse_MM.docx` | my | digital | 13 | Team Burmese extract |
| `Sexual_Abuse_MM.docx` | my | sexual | 2 | Self-labelled draft translation, not official legal text |
| `Istanbul Convention (EN).txt` | en | prevention | 28 | Council of Europe 2011, official PDF extracts (Arts. 3–4, prevention, protection/support, 51–53) |

KB totals after Batch 4: **297 chunks (219 en + 78 my)** across 17 files.
Burmese chat/Rights answers now ground in these team books first-class.

Demo data removed (2026-12-17, user direction): fictional organisations
deleted (Find Help now honestly empty until verified), sample legal
documents deleted from seed + purged from existing DBs at startup, journal
sample-entry button removed, local test cases wiped. Scenario cards were
expanded to 17 (3 distinct patterns × the 5 abuses + 2 coercive-control)
so tapped choices cover every abuse type without long questionnaires.
LLM replies also pass a phone-number scrubber (invented hotline numbers
observed once from the model are removed; section numbers preserved).

## Pivot notes (2026-12-17, user direction)

- **Spoken-guidance (Tab-focus) layer and blind arrival gate removed** —
  the audience is women generally, not blind students. Voice remains as
  chat input (mic button for everyone) plus a per-answer **Hear** button
  (TTS on demand only, never auto-spoken).
- **Admin role ("police") added**: normal `user` accounts plus an `admin`
  seeded from `ADMIN_USERNAME`/`ADMIN_PASSWORD` in `backend/.env`.
  Demo seed created for the hackathon: username `police` — **change the
  password in `.env` before any real deployment** (value intentionally not
  stored in this repo).
- **Support cases**: only what a woman explicitly submits (consent-gated)
  from AI Support is stored (`support_cases`); chat transcripts, journals
  and checker answers are never visible on the admin dashboard.
- UI restyled warmer/less template-like (serif headings, warm ivory
  background, softer demo banner).

Blind/voice mode (2026-12-17): ASR/TTS services copied/adapted from the
sibling MyETSI project (freococo ASR + MyanmarTTS for Burmese, Whisper +
Piper for English; weights copied to gitignored `backend/models/`). Chat
voice questions are transcribed locally — audio is never stored. Deps are
opt-in via `backend/requirements-blind.txt`; without them voice endpoints
answer 503 and the app otherwise works unchanged.

Still wanted (future batches): Burmese official PDFs with clean text
(MLIS Burmese PDFs OCR poorly), Supreme Court judgment PDFs (sample cases),
NNEDV/WHO safety-planning guides, UN Women VAW handbook excerpts.

## Burmese batch attempt (2026-12-17) — blocked sources, manual path

Goal was to grow the Burmese KB (still 25 chunks from team `Laws.txt`).
Every programmatic route failed for an honest, recorded reason:

| Attempt | Result |
|---|---|
| MLIS law pages (Penal Code Sn=16636, Telecom Sn=1075, amendment Sn=19176) via urllib/curl/webfetch | Connection reset / transport error — MLIS blocks automated clients from this network |
| MIMU "Protect from Violence (MMR)" PDF text layer | **Zawgyi** (myanmartools probability 1.0) — rejected and deleted per Unicode-only policy |
| UNFPA GBV Pocket Guide (Burmese, scanned PDF) | OCR produced 42k chars but two-column layout interleaves/garbles — not citable, not ingested |
| Gender Glossary Myanmar (scanned) | Multi-column OCR interleaved/garbled — not ingested |
| Korean World Law mirror of Penal Code translation | Korean text, wrong language — discarded |
| ILO NATLEX Burmese Child Rights PDF | Cloudflare challenge page, not the PDF |

**Manual path (works in a normal browser, ~5 minutes):** open each MLIS law
page below, click the **Word file download** button (cleanest text), save to
Downloads, then tell the developer the filenames to ingest:

- Penal Code (latest, 24.08.2021): https://mlis.gov.mm/mLsView.do?lawordSn=16636
- Telecommunications Law (Burmese): https://mlis.gov.mm/mLsView.do?lawordSn=1075
- Telecom amendment 2017: https://mlis.gov.mm/mLsView.do?lawordSn=19176

Alternative that already works: team-written Burmese summaries in the
`Laws.txt` style (clean Myanmar Unicode `.txt`/`.docx`) ingest immediately.
Burmese official PDFs downloaded manually should be checked for Zawgyi
(myanmartools `get_zawgyi_probability >= 0.8` => reject) before ingestion.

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
