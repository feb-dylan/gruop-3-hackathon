# HerShield

**Your Safety. Your Rights. Your Voice.**

An AI-powered Domestic Violence and Digital Abuse Support Platform for Women
(24-hour hackathon MVP).

HerShield helps women recognis​e abuse, understand their rights, protect their
digital privacy, create a personal safety plan, and find trustworthy support —
in Burmese or English.

## Privacy-first by design

- **Anonymous access.** No account is needed for support, help or rights
  information. Optional normal-user login stores only the profile/preferences
  (language, region, discreet-mode default) — see below.
- **Device-only personal data.** The incident journal (text **and**
  photo/audio/video attachments, in IndexedDB), trusted contacts and the
  safety plan live in the browser on the user's own device. Nothing personal
  is uploaded to the server. The user can export or delete everything at any
  time (see Privacy Controls). Login never uploads journal content.
- **Quick Exit** leaves sensitive screens immediately for a neutral page.
  Honest note: Quick Exit cannot erase browser history, network logs or
  notifications — the app says so plainly.
- **No location collection.** Location-based help is a manual town/region
  choice, never automatic tracking.
- **AI honesty.** The assistant never claims an accurate "danger level",
  never guarantees a situation is safe, and gives general information —
  not legal advice. Legal and organisation content is only published once
  sources are verified; unverified slots are marked as placeholders.

## Modules (MVP)

1. **AI Support** — guided flow (choose a category → short test questions →
   indicators + next steps) then free chat in Burmese or English, with
   explainable abuse-pattern indicators (physical, emotional, sexual,
   economic, digital, coercive control) phrased as signs that *can* appear,
   never as a verdict. A "skip to chat" shortcut is always visible.
2. **Safety Plan** — trusted people, emergency contacts, safe places,
   documents/supplies, safe communication (device-local).
3. **Digital Protection** — account-security checklist, location-privacy
   guide, cyber-harassment and non-consensual-image-abuse guidance.
4. **Know Your Rights** — search over a SQLite knowledge base of law
   summaries (Myanmar first: Constitution, Penal Code, CEDAW, the *draft*
   PoVAW bill clearly labelled not-enacted; plus global comparative entries
   via UN Women), each with its source, plus illustrative scenarios.
   Summaries are flagged "check source" until the team verifies them.
5. **Find Help** — women's organisations, counselling, medical and legal-aid
   categories (content pending verified sources).
6. **Incident Journal** — dated private records on the device with
   photo/audio/video attachments, export/delete.
7. **Accounts (optional)** — normal-user login; first login asks a short,
   skippable profile questionnaire (language, region, situation category,
   trusted contact, discreet-mode default) personalising the UX. Only the
   profile is stored server-side.
8. **Team knowledge base** — searchable sources in
   `backend/data/team_sources/` (team Penal Code extracts EN + Burmese law
   summaries, plus official MLIS Penal Code/Child Rights/Telecommunications
   texts and the GEN service-provision report) ingested into two
   language-partitioned KBs (119 chunks) and retrieved by the AI Support
   chat with per-hit provenance. See `docs/KNOWLEDGE_SOURCES.md`.
9. **Blind / voice mode** — on first arrival the site asks whether she is
   blind or visually impaired; if yes, she chooses her voice language
   (Burmese/English) and can ask questions by voice on AI Support and hear
   answers spoken (local MyETSI ASR/TTS models, copied/adapted; opt-in deps
   in `backend/requirements-blind.txt`, weights in gitignored
   `backend/models/`). Toggle anytime in the header (🎧).

## Run locally

Backend (in `backend/`):

```
python -m venv .venv
.venv\Scripts\activate        (PowerShell:  ;  separates commands)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (in `frontend/`):

```
npm install
npm run dev                    http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:8000`.

Optional AI (SEA-LION recommended): set `LLM_API_KEY` in `backend/.env`
(see `.env.example` — defaults to SEA-LION's free OpenAI-compatible API).
With a key, AI Support replies are phrased by the LLM over the detected
patterns + knowledge excerpts; indicators, urgent flags and citations stay
deterministic, and any LLM failure falls back to rule-based guidance.
Without a key the demo works offline. Privacy: only chat text typed into
AI Support is ever sent to the provider — journal, media, profile and
checker answers never leave the device/server settings described above.

## Try the prototype (demo data)

This build is a **team-testing prototype with demo/sample data only**:
sample legal documents (labelled "SAMPLE — not real law"), fictional
organisations with placeholder phone numbers, and a rule-based support chat
(no API key needed). Real, verified content replaces the samples later.
The incident journal and safety plan are stored only in each browser —
each teammate sees only what they enter on their own device.

Option A — clone and run (one command serves app + API):

```
git clone https://github.com/feb-dylan/gruop-3-hackathon.git
cd gruop-3-hackathon\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
cd ..\frontend
npm install
npm run build
cd ..\backend
uvicorn app.main:app --port 8000
```

Then open http://localhost:8000 (or use `npm run dev` in `frontend/` for the
hot-reload version on http://localhost:5173).

Demo scenario to try in AI Support (works in Burmese too):

> "My husband keeps asking for my Facebook password. He checks everyone I
> talk to and demands that I share my live location whenever I go outside."

## Status

Hackathon MVP prototype built (demo data). Burmese UI strings need
native-speaker review. Legal/organisation content is intentionally not
published until verified sources are supplied.
