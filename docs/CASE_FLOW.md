# Case flow design — Survivor → Helper → Police (v3 proposal)

## Roles (corrected)
- **Survivor (user)** — anonymous or logged-in. Owns her data; nothing is
  shared without her explicit, per-destination consent.
- **Helper (admin)** — trained support officer / case worker, *not* police.
  Reviews submitted cases, messages the survivor back, builds a referral
  packet, and only then involves police. UI label: **Support Desk**.
- **Police** — outside the system in v1. Receives the helper's referral
  packet (export). No police login in v1; hospitals/GSB services likewise
  receive referrals, not accounts.

## Why this is better than "user form → police dashboard"
- A frightened woman will not report to "police" first. A helper is a safe
  first door; police involvement becomes *her* informed choice.
- Helpers filter and prepare: police receive usable packets (timeline,
  evidence inventory, applicable sections, risk flags) instead of raw forms.
- Two-way help: helper can ask for missing info through an in-app case
  thread — she replies when safe, on her device/time.

## Flow
1. **Safety gate** (existing 3 essentials). If not safe now → stop, show
   discreet/quick-exit + in-person options. **Some cases cannot be filed
   online yet** — imminent danger and recent sexual assault go first to
   emergency/medical/trusted-person routes; the form is saved as a
   device-only draft she can submit later from a safer device.
2. **Tell it** — chat/KB (existing), or jump straight to a form.
3. **Per-abuse form** (see fields below) with consent granularity:
   share with helper (required to submit) ≠ share with police (optional,
   separate toggle) ≠ share medical details (separate toggle).
4. **Case created** → status `submitted`, reference code shown to her
   (e.g. HS-2026-XXXX; logged-in users also see it under My Cases).
5. **Helper reviews** (Support Desk): status → `reviewing`; helper can
   message her in the case thread (`helper needs info`).
6. **Survivor replies when safe** → status → `info_provided`.
7. **Helper prepares police packet** (auto-generated from the form):
   timeline, evidence inventory, applicable KB sections (with sources),
   risk flags, safe-contact instructions, consent scope. Status → `referred`
   when she approves the packet (consent toggle confirmed in thread view).
8. **Police act outside the system** (arrest/investigation is theirs).
   Helper records outcome note → `closed`. She sees status changes only.

## Per-abuse form fields (common core + type-specific)

Common core (all forms): category, date/time/place (approx. allowed),
who did it (relationship), children involved/present, immediate safety,
safe contact method + safe times, evidence saved (checklist), consent
toggles (helper / police / medical details), preferred language.

| Type | Extra fields |
|---|---|
| Physical | injuries (photo consent separate), medical care received Y/N, witnesses, weapon/object mentioned, during pregnancy Y/N |
| Sexual | medical care wanted urgently Y/N, evidence preserved (clothing/messages/photos — no pressure), "if possible avoid washing/changing before a medical exam; if already done, care is still possible" info line, pregnancy/STI concerns she wants a doctor to explain |
| Emotional | pattern start date, threat examples, humiliation/isolation specifics, children witnessing |
| Economic | money/income controlled, work/study blocked, debt in her name, essentials denied (food/medicine/transport), documents withheld |
| Digital | accounts/devices involved, screenshots saved, live-location status, image threats/posting, spyware suspicion, safe device available |
| Coercive control (general pattern) | permission rules, isolation from whom, threats tied to compliance, cannot leave safely Y/N |

## 60-second demo video script
- **0–8s** Woman at home, hears footsteps → taps 🚪 Quick Exit, screen flips to neutral weather. *“Danger can arrive any second — leaving must take one tap.”*
- **8–22s** Later, safe moment: she opens HerShield, taps the **Digital** sign card, answers 3 safety taps, taps to speak (voice) → spoken answer with 📚 Laws.txt §66(d) citation.
- **22–38s** She taps **Send this case**: digital form pre-filled from her taps, ticks evidence saved + “share with police: yes”, submits → reference code.
- **38–50s** Cut to **Support Desk (Helper)**: helper opens the case, sees evidence checklist + risk flags, clicks **Prepare police packet** → packet preview (timeline, §66(d), evidence list).
- **50–60s** Back to her phone: status now reads *“Helper prepared your packet for police — you can review before it is sent.”* Closing line: **“HerShield: recognised early, guided safely, referred properly.”**

## Production-definable checklist (beyond hackathon)
- Verified service/police contacts per township (never publish unchecked numbers)
- Lawyer-reviewed Burmese legal texts + safeguarding policy & staff training
- Account hardening (Argon2id like MyETSI), encryption at rest for case
  summaries, admin audit log, survivor-initiated case deletion + retention limits
- Safe-channel notifications only (no SMS/push by default), ref-code case
  retrieval for guests, rate limits, consent audit trail
- Feedback loop: helper marks which KB answers helped (no survivor PII) to
  improve Burmese coverage; ethnic-language expansion after Burmese is solid

## Privacy/sync decision (2026-12-17, user-confirmed)

**Device-only kept.** Journal (+media), Safety Plan, Digital checker and chat
history live only in her browser/device. Login syncs only profile/preferences
and submitted cases (+ helper thread). Rationale: an abuser who obtains her
account still cannot read her journal from the server. Portability is via
her own exports (journal `.md`, checklist `.md`) carried by her to a trusted
person/USB. The helper can act only on cases she explicitly submits/consents
to share — never on chats, journals, or checker answers.
