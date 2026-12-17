# HerShield

**Your Safety. Your Rights. Your Voice.**

An AI-powered Domestic Violence and Digital Abuse Support Platform for Women
(24-hour hackathon MVP).

HerShield helps women recognis​e abuse, understand their rights, protect their
digital privacy, create a personal safety plan, and find trustworthy support —
in Burmese or English.

## Privacy-first by design

- **Anonymous access.** No account is needed for any core feature.
- **Device-only personal data.** The incident journal, trusted contacts and the
  safety plan live in the browser on the user's own device. Nothing sensitive
  is uploaded to the server. The user can export or delete everything at any
  time (see Privacy Controls).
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

1. **AI Support** — chat in Burmese or English, with explainable abuse-pattern
   indicators (physical, emotional, sexual, economic, digital, coercive
   control) phrased as signs that *can* appear, never as a verdict.
2. **Safety Plan** — trusted people, emergency contacts, safe places,
   documents/supplies, safe communication (device-local).
3. **Digital Protection** — account-security checklist, location-privacy
   guide, cyber-harassment and non-consensual-image-abuse guidance.
4. **Know Your Rights** — plain-language legal information search over
   verified documents, with references (content pending verified sources).
5. **Find Help** — women's organisations, counselling, medical and legal-aid
   categories (content pending verified sources).
6. **Incident Journal** — dated private records on the device, export/delete.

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

Optional AI: set `LLM_API_KEY` (and optionally `LLM_BASE_URL` / `LLM_MODEL`)
in `backend/.env` (see `.env.example`). Without a key the support chat uses
built-in rule-based guidance, so the demo works offline too.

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
