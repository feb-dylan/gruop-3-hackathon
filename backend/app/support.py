"""Support-chat intelligence: explainable abuse-pattern indicators + safe replies.

Design rules (see README):
- Indicators are phrased as signs that *can* appear in a situation, never as a
  verdict about the user and never as a danger score.
- Replies ask about immediate danger when relevant and suggest concrete next
  steps (safety plan, digital checker, journal, help finder).
- English and Burmese keyword sets. Needs native-speaker review (Burmese).
- If an LLM key is configured later, it may phrase the reply, but these
  deterministic indicators and safety rules stay in charge.
"""

import re

CATEGORIES = ("physical", "emotional", "sexual", "economic", "digital", "coercive_control")

_KEYWORDS: dict[str, dict[str, tuple[str, ...]]] = {
    "en": {
        "physical": ("hit me", "hits me", "beat", "slap", "push", "punch", "kick", "strangle", "choke", "hurt me physically"),
        "emotional": ("threaten", "yells", "yell at", "screams", "insult", "blame me", "calls me names", "humiliates", "makes me feel worthless"),
        "sexual": ("forces me", "force me to have sex", "won't accept no", "ignores when i say no"),
        "economic": ("won't give me money", "wont give me money", "controls the money", "forbids me to work", "takes my earnings", "keeps all the money"),
        "digital": ("password", "checks my phone", "checks my messages", "live location", "share my location", "tracks my phone", "reads my messages", "who i talk to", "social media password", "installed an app to watch"),
        "coercive_control": ("not allowed to", "must ask permission", "forbids me to see", "won't let me see", "controls who i", "demands that i", "isolates me", "won't let me leave"),
    },
    "my": {
        "physical": ("ရိုက်တယ်", "ထိုးတယ်", "ဆဲတယ်", "ပုတ်တယ်", "ကန်တယ်", "သတ်တယ်", "နာကျင်အောင် လုပ်တယ်"),
        "emotional": ("ခြိမ်းခြောက်တယ်", "အော်တယ်", "ဆဲတယ်", "အပြစ်တင်တယ်", "စော်ကားတယ်", "သိမ်ငယ်အောင် လုပ်တယ်"),
        "sexual": ("အတင်းအကျပ်", "ငြင်းတာ မရဘူး"),
        "economic": ("ငွေ မပေးဘူး", "ပိုက်ဆံကို ထိန်းချုပ်တယ်", "အလုပ် မလုပ်ရ", "ဝင်ငွေ အားလုံး သိမ်းတယ်"),
        "digital": ("စကားဝှက်", "ဖုန်းကို စစ်တယ်", "မက်ဆေ့ချ် စစ်တယ်", "တည်နေရာ", "စောင့်ကြည့်တယ်", "ဖုန်းကို ကြည့်တယ်"),
        "coercive_control": ("ခွင့်မပြုဘူး", "ခွင့်ပြုချက်တောင်းရတယ်", "မတွေ့ရ", "ထိန်းချုပ်တယ်", "တည်နေရာ ပို့ခိုင်းတယ်", "တစ်ယောက်တည်း"),
    },
}

# Burmese: ရိုက် is the usual verb for hitting; keep both spellings harmless.
_KEYWORDS["my"]["physical"] = _KEYWORDS["my"]["physical"] + ("ရိုက်",)
# ဆဲ covers both insult/shout contexts; keep in emotional only to avoid double-count noise:
_KEYWORDS["my"]["physical"] = tuple(k for k in _KEYWORDS["my"]["physical"] if k != "ဆဲတယ်")

_LABELS = {
    "en": {
        "physical": "physical harm",
        "emotional": "emotional abuse (threats, shouting, insults)",
        "sexual": "sexual coercion",
        "economic": "economic control",
        "digital": "digital abuse / monitoring",
        "coercive_control": "coercive control (restricting freedoms)",
    },
    "my": {
        "physical": "ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်မှု",
        "emotional": "စိတ်ပိုင်းဆိုင်ရာ အလွဲသုံးစားပြုမှု (ခြိမ်းခြောက်ခြင်း၊ အော်ဟစ်ခြင်း၊ ဆဲဆိုခြင်း)",
        "sexual": "လိင်ပိုင်းဆိုင်ရာ အတင်းအကျပ်ပြုမှု",
        "economic": "ငွေကြေးထိန်းချုပ်မှု",
        "digital": "ဒစ်ဂျစ်တယ် အလွဲသုံးစားပြုမှု/စောင့်ကြည့်မှု",
        "coercive_control": "လွတ်လပ်ခွင့်ကို ထိန်းချုပ်မှု",
    },
}


def detect_indicators(text: str, language: str) -> list[str]:
    """Return indicator categories whose keywords appear in the text.

    Both keyword sets are checked so a mixed-language message still works;
    there is deliberately no score and no severity ranking.
    """
    lowered = text.lower()
    found: list[str] = []
    for category in CATEGORIES:
        keywords = _KEYWORDS["en"].get(category, ()) + _KEYWORDS["my"].get(category, ())
        if any(kw.lower() in lowered for kw in keywords):
            found.append(category)
    return found


def _join(items: list[str], language: str) -> str:
    if language == "my":
        return "၊ ".join(items)
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " and " + items[-1]


def build_reply(indicators: list[str], language: str) -> str:
    """Deterministic, safety-first reply template (used when no LLM is configured)."""
    lang = "my" if language == "my" else "en"
    labels = [_LABELS[lang][c] for c in indicators]
    if lang == "en":
        parts = [
            "Thank you for telling me. What you describe is not your fault, and you deserve to be safe.",
        ]
        if labels:
            parts.append(
                f"Some of what you described can be signs of {_join(labels, lang)}. "
                "Only you know your situation best — these are patterns, not a judgement about you or anyone else."
            )
        parts.append(
            "Are you safe right now? If you are in immediate danger, please consider contacting emergency services or a trusted person nearby if it is safe to do so."
        )
        parts.append(
            "When you feel ready, you can: make a personal safety plan, try the Digital Safety Checker, "
            "note incidents in the private Journal (kept only on this device), and browse Find Help for support services. "
            "I am an AI assistant, not a counsellor or lawyer, and I cannot guarantee any situation is safe."
        )
        return " ".join(parts)
    parts = [
        "ပြောပြပေးတာ ကျေးဇူးတင်ပါတယ်။ သင် ဖော်ပြချက်က သင့်အပြစ် မဟုတ်ဘဲ သင်ဟာ ဘေးကင်းဖို့ ထိုက်တန်ပါတယ်။",
    ]
    if labels:
        parts.append(
            f"သင် ဖော်ပြချက်ထဲမှ အချို့က {_join(labels, lang)} အဖြစ် တွေ့ရနိုင်သည့် လက္ခဏာများ ဖြစ်နိုင်ပါတယ်။ "
            "သင့်အခြေအနေကို သင်ကိုယ်တိုင် အကောင်းဆုံး သိပါတယ် — ဤသည်မှာ လက္ခဏာများသာ ဖြစ်ပြီး သင်ကိုဖြစ်စေ အခြားသူကိုဖြစ်စေ စီရင်ချက်ချနေခြင်း မဟုတ်ပါ။"
        )
    parts.append(
        "ယခုလက်ရှိ သင်ဘေးကင်းပါသလား။ အရေးပေါ် အန္တရာယ်ရှိပါက အရေးပေါ်ဝန်ဆောင်မှုများ သို့မဟုတ် အနီးရှိ ယုံကြည်ရသူကို ဆက်သွယ်ပါ (ဘေးကင်းပါက)။"
    )
    parts.append(
        "အဆင်သင့်ဖြစ်သောအခါ ကိုယ်ရေးကိုယ်တာ ဘေးကင်းရေးအစီအစဉ်ပြုလုပ်ခြင်း၊ ဒစ်ဂျစ်တယ် ဘေးကင်းရေး စစ်ဆေးခြင်း၊ "
        "ကိုယ်ရေးမှတ်တမ်းတွင် မှတ်သားခြင်း (ဤစက်ပေါ်တွင်သာ သိမ်းထားပါသည်) နှင့် အကူအညီရှာဖွေရေးတွင် ပံ့ပိုးဝန်ဆောင်မှုများ ကြည့်ရှုခြင်းတို့ လုပ်ဆောင်နိုင်ပါသည်။ "
        "ကျွန်ုပ်သည် ဉာဏ်ရည်တု လက်ထောက်သာ ဖြစ်ပြီး အကြံပေးပုဂ္ဂိုလ် သို့မဟုတ် ရှေ့နေမဟုတ်ပါ၊ မည်သည့်အခြေအနေကိုမျှ ဘေးကင်းကြောင်း အာမခံမပေးနိုင်ပါ။"
    )
    return " ".join(parts)


SUGGESTIONS = {
    "en": ["Create my safety plan", "Check my digital safety", "Start a private journal entry", "Find support organisations"],
    "my": ["ဘေးကင်းရေးအစီအစဉ် ပြုလုပ်မည်", "ဒစ်ဂျစ်တယ် ဘေးကင်းရေး စစ်ဆေးမည်", "ကိုယ်ရေးမှတ်တမ်း စတင်မည်", "ပံ့ပိုးအဖွဲ့အစည်းများ ရှာဖွေမည်"],
}


def detect_immediate_danger(text: str) -> bool:
    """Very small, explicit phrase set for 'in danger right now' — used only to
    add an urgent invitation to contact help, never to score risk."""
    lowered = text.lower()
    phrases = (
        "right now", "he is here", "she is here", "in danger",
        "အခုချက်ချင်း", "အခု ဒီမှာ", "အန္တရာယ် ရှိနေတယ်",
    )
    return any(p in lowered for p in phrases)


_WS = re.compile(r"\s+")
