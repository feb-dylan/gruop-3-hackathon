"""Police packet generation: turns a submitted case into a referral document
the helper can review with the survivor before anything is sent onward.

Packet = structured summary (timeline fields from the per-abuse form),
evidence inventory, risk flags, applicable knowledge excerpts with sources,
consent scope, and safe-contact instructions. It never contains chat
transcripts or journal content — only what she submitted in the form.
"""

from typing import Any

_LABELS = {
    "status": "Status",
    "category": "Category",
    "urgency": "Urgency",
    "submitted_by": "Submitted by",
    "preferred_contact": "Preferred (safe) contact method",
    "consent_police": "Consent to share with police",
    "consent_medical": "Consent to share medical details",
}


def _yes_no(value: Any) -> str:
    if value is True:
        return "yes"
    if value is False:
        return "no"
    return str(value)


def build_packet(case: dict, details: dict, messages: list[dict], related: list[dict]) -> str:
    lines: list[str] = []
    lines.append(f"# Support referral packet — case {case.get('ref_code') or case['id']}")
    lines.append("")
    lines.append(f"- Category: {case.get('category')}")
    lines.append(f"- Urgency: {case.get('urgency')}")
    lines.append(f"- Status: {case.get('status')}")
    lines.append(f"- Submitted: {case.get('created_at')}")
    lines.append(f"- Submitted by: {case.get('username') or 'guest'}")
    lines.append(f"- Consent to share with police: {'YES' if case.get('consent_police') else 'NO — do not share with police'}")
    lines.append(f"- Consent to share medical details: {'YES' if case.get('consent_medical') else 'NO'}")
    if case.get("preferred_contact"):
        lines.append(f"- Safe contact: {case['preferred_contact']}")
    lines.append("")
    lines.append("## Survivor's own account")
    lines.append("")
    lines.append(str(case.get("summary", "")).strip())
    lines.append("")
    lines.append("## Form details")
    lines.append("")
    if details:
        for key, value in details.items():
            if value is None or value == "" or value is False:
                continue
            label = key.replace("_", " ").strip()
            lines.append(f"- {label}: {_yes_no(value)}")
    else:
        lines.append("- (no structured details provided)")
    lines.append("")
    lines.append("## Related legal/support sources (knowledge base)")
    lines.append("")
    if related:
        for hit in related:
            lines.append(f"- {hit.get('source_file')} — {hit.get('heading')}: {hit.get('excerpt', '')[:300]}")
    else:
        lines.append("- (none retrieved)")
    lines.append("")
    lines.append("## Helper thread")
    lines.append("")
    if messages:
        for m in messages:
            who = "Helper" if m.get("sender") == "helper" else "Survivor"
            lines.append(f"- [{m.get('created_at')}] {who}: {m.get('body')}")
    else:
        lines.append("- (no messages yet)")
    lines.append("")
    lines.append("---")
    lines.append("Prepared by HerShield Support Desk. Verify facts with the survivor before acting; "
                 "do not contact the alleged perpetrator. Safe-contact instructions above take priority.")
    return "\n".join(lines)
