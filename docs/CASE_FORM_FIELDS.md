# Case submission form — fields per abuse type

What a woman fills in when she taps **“Send this case to support”** (AI Support
chat → after the assistant replied). Only what she writes here is shared with
the Support Desk; chats, journals and checker answers are never included.
Definitions live in `frontend/src/lib/caseForms.ts`.

**Burmese labels are drafts** (from `my.json`) and need native-speaker review.

## Common to every case

| Field | English label | Burmese (draft) | Input |
|---|---|---|---|
| — | Category | အမျိုးအစား | select: General / Physical / Emotional / Sexual / Economic / Digital / Coercive control |
| — | Urgency | အရေးပေါ်အဆင့် | select: Normal / Urgent — I may not be safe |
| — | What happened? (your words) | ဘာဖြစ်ခဲ့ပါသလဲ? (သင့်ကိုယ်ပိုင်စကားလုံးများဖြင့်) | textarea, required, min 10 chars, prefilled from her last chat message |
| — | How should we contact you? (optional) | မည်သို့ ဆက်သွယ်ရမည်နည်း? (ချန်လှပ်နိုင်သည်) | text |
| — | I consent to send this case… | ဤအမှုကို … ပို့ရန် သဘောတူပါသည်။ | checkbox, **required** |
| — | I consent to share this case with police… | …ရဲနှင့် မျှဝေရန် သဘောတူပါသည်။ | checkbox, optional |
| — | I consent to share the medical details… | …ဆေးဘက်ဆိုင်ရာ အသေးစိတ်ကို မျှဝေရန် သဘောတူပါသည်။ | checkbox, optional |
| `when_where` | When and where did it happen? (approximate is okay) | မည်သည့်အချိန်၊ မည်သည့်နေရာတွင် ဖြစ်ခဲ့ပါသလဲ? (ခန့်မှန်းလည်း ရပါသည်) | text |
| `children_involved` | Children were involved or present | ကလေးများ ပါဝင်ခြင်း သို့မဟုတ် ရှိနေခြင်း | checkbox |

On success she gets a **receipt**: case number, reference code (e.g.
`HS-24CD93`) and a one-time **access code** to follow the case at **My Case**.

## Physical abuse

| Field | English label | Input |
|---|---|---|
| `injuries` | Injuries (describe) | textarea |
| `medical_care` | Medical care | select: No medical care yet / Received care / I still need care |
| `witnesses` | Witnesses (if any) | text |
| `weapon_mentioned` | An object or weapon was used or threatened | checkbox |
| `during_pregnancy` | Happened during pregnancy | checkbox |
| `ev_photos_injuries` | Photos of injuries saved | checkbox (evidence) |
| `ev_medical_record` | Medical record/report saved | checkbox (evidence) |

## Sexual abuse

| Field | English label | Input |
|---|---|---|
| `urgent_medical` | I may need urgent medical care | checkbox |
| `evidence_preserved` | Evidence kept (clothing, messages, photos) | textarea |
| `concerns_for_doctor` | Health concerns I want a doctor to explain | textarea |
| `ev_messages` | Messages/screenshots saved | checkbox |
| `ev_clothing` | Clothing/items kept unwashed if possible | checkbox |

## Emotional abuse

| Field | English label | Input |
|---|---|---|
| `pattern_started` | When did this pattern begin? | text |
| `threat_examples` | Examples of threats or insults | textarea |
| `isolation_from` | Isolated from whom? | text |
| `ev_messages` | Messages/screenshots saved | checkbox |
| `ev_recordings` | Recordings saved | checkbox |

## Economic abuse

| Field | English label | Input |
|---|---|---|
| `money_controlled` | How money/income is controlled | textarea |
| `debt_in_name` | Debt was put in my name | checkbox |
| `work_blocked` | Work, study, transport or childcare blocked | text |
| `essentials_denied` | Essentials denied (food, medicine, transport) | text |
| `ev_bank_records` | Bank/payment records saved | checkbox |
| `ev_debt_docs` | Debt documents saved | checkbox |

## Digital abuse

| Field | English label | Input |
|---|---|---|
| `accounts_involved` | Accounts/devices involved | text |
| `screenshots_saved` | Screenshots/messages saved | checkbox |
| `location_shared` | Live location sharing | select: Not shared / Currently shared / Stopped already |
| `image_threats` | Private images threatened or posted | checkbox |
| `safe_device` | I have a safer device available | checkbox |
| `ev_chats` | Chat exports/screenshots saved | checkbox |

## Coercive control

| Field | English label | Input |
|---|---|---|
| `permission_rules` | Rules I must ask permission for | textarea |
| `isolated_from` | Isolated from whom? | text |
| `threats_for_compliance` | Threats used to keep me compliant | textarea |
| `ev_messages` | Messages/screenshots saved | checkbox |

## General (no category-specific fields)

Only the common fields above.

## Helper side (what the Support Desk does with it)

1. Opens the case (reference, urgency, consents ✓/—, details, thread).
2. Messages the survivor in the thread (status → *needs information*); she
   replies from My Case → *info provided*.
3. Prepares the **police packet** (one click): her account, form details,
   related law/support excerpts with sources, helper thread, consent scope,
   safe-contact instructions. Downloadable `.md`; status → *packet ready*.
4. Sets status: submitted → reviewing → needs info → info provided →
   packet ready → referred → closed.

The packet is only shared onward per her **police consent** toggle (the
packet header prints it, and the dashboard warns when it is not given).

## Helper application (Profile page)

Separate from cases: a signed-in user applies to be a helper with display
name, region, languages, description, and an **NGO recommendation letter**
(PDF/PNG/JPEG, max 5 MB). The letter is stored server-side, never public, and
only the admin can open it (Support Desk → Helpers → View NGO letter) before
verifying or blocking the helper.
