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
        "economic": ("won't give me money", "wont give me money", "controls the money", "controls my money", "my money", "forbids me to work", "takes my earnings", "keeps all the money", "salary", "takes all", "ask him for money", "no money for medicine"),
        "digital": ("password", "checks my phone", "checks my messages", "live location", "share my location", "tracks my phone", "reads my messages", "who i talk to", "social media password", "installed an app to watch", "private photos", "post my", "threatening messages", "my location"),
        "coercive_control": ("not allowed to", "must ask permission", "forbids me to see", "won't let me see", "controls who i", "demands that i", "isolates me", "won't let me leave", "everyone i talk to", "i talk to", "leave the house without permission"),
    },
    "my": {
        "physical": ("ရိုက်တယ်", "ထိုးတယ်", "ဆဲတယ်", "ပုတ်တယ်", "ကန်တယ်", "သတ်တယ်", "နာကျင်အောင် လုပ်တယ်"),
        "emotional": ("ခြိမ်းခြောက်တယ်", "အော်တယ်", "ဆဲတယ်", "အပြစ်တင်တယ်", "စော်ကားတယ်", "သိမ်ငယ်အောင် လုပ်တယ်"),
        "sexual": ("အတင်းအကျပ်", "ငြင်းတာ မရဘူး"),
        "economic": ("ငွေ မပေးဘူး", "ပိုက်ဆံကို ထိန်းချုပ်တယ်", "အလုပ် မလုပ်ရ", "ဝင်ငွေ အားလုံး သိမ်းတယ်", "သိမ်းထားတယ်", "သိမ်းထား", "ဝင်ငွေ", "လစာ", "ငွေတောင်းရင်"),
        "digital": ("စကားဝှက်", "ဖုန်းကို စစ်တယ်", "ဖုန်းကို စစ်ဆေး", "မက်ဆေ့ချ် စစ်တယ်", "တည်နေရာ", "စောင့်ကြည့်တယ်", "ဖုန်းကို ကြည့်တယ်", "ကိုယ်ရေးပုံ", "အွန်လိုင်း"),
        "coercive_control": ("ခွင့်မပြုဘူး", "ခွင့်ပြုချက်တောင်းရတယ်", "မတွေ့ရ", "ထိန်းချုပ်တယ်", "တည်နေရာ ပို့ခိုင်းတယ်", "တစ်ယောက်တည်း", "စကားပြောခွင့် မပေး", "စကားပြောသူ"),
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


def detect_evidence(text: str) -> dict[str, list[str]]:
    """Matched behaviors per category (for explanations); no score, no ranking."""
    # Politeness normalization: colloquial Burmese often inserts ပါ before
    # verb endings ("သိမ်းထားပါတယ်"), which would hide keyword matches.
    lowered = text.lower().replace("ပါတယ်", "တယ်").replace("ပါဘူး", "ဘူး")
    out: dict[str, list[str]] = {}
    for category in CATEGORIES:
        keywords = _KEYWORDS["en"].get(category, ()) + _KEYWORDS["my"].get(category, ())
        hits = [kw for kw in keywords if kw.lower() in lowered]
        if hits:
            out[category] = hits[:3]
    return out


def detect_indicators(text: str, language: str) -> list[str]:
    """Return indicator categories whose keywords appear in the text.

    Both keyword sets are checked so a mixed-language message still works;
    there is deliberately no score and no severity ranking.
    """
    return list(detect_evidence(text))


# Short, non-diagnostic explanations shown per possible category.
CATEGORY_EXPLANATIONS: dict[str, dict[str, str]] = {
    "en": {
        "physical": "Being hit, kicked, choked or otherwise hurt can be physical abuse.",
        "emotional": "Threats, insults, humiliation or fear can be emotional abuse.",
        "sexual": "Forcing, pressuring or continuing sexual activity without consent can be sexual abuse.",
        "economic": "Controlling money, work or essentials can be economic abuse.",
        "digital": "Checking your phone, demanding passwords or tracking you can be digital abuse.",
        "coercive_control": "Rules, permission demands and isolation can be coercive control.",
    },
    "my": {
        "physical": "ရိုက်ခြင်း၊ ကန်ခြင်း၊ လည်ပင်းညှစ်ခြင်း သို့မဟုတ် ထိခိုက်စေခြင်းသည် ရုပ်ပိုင်းဆိုင်ရာ အလွဲသုံးစားပြုမှု ဖြစ်နိုင်ပါသည်။",
        "emotional": "ခြိမ်းခြောက်ခြင်း၊ ဆဲဆိုခြင်း၊ အရှက်ခွဲခြင်း သို့မဟုတ် ကြောက်ရွံ့စေခြင်းသည် စိတ်ပိုင်းဆိုင်ရာ အလွဲသုံးစားပြုမှု ဖြစ်နိုင်ပါသည်။",
        "sexual": "သဘောတူညီမှုမရှိဘဲ အတင်းအကျပ် ဖိအားပေး လိင်ပိုင်းဆိုင်ရာ ပြုမူခြင်းသည် လိင်ပိုင်းဆိုင်ရာ အလွဲသုံးစားပြုမှု ဖြစ်နိုင်ပါသည်။",
        "economic": "ငွေ၊ အလုပ် သို့မဟုတ် မရှိမဖြစ်ပစ္စည်းများကို ထိန်းချုပ်ခြင်းသည် စီးပွားရေးပိုင်းဆိုင်ရာ အလွဲသုံးစားပြုမှု ဖြစ်နိုင်ပါသည်။",
        "digital": "ဖုန်းစစ်ဆေးခြင်း၊ စကားဝှက်တောင်းခြင်း သို့မဟုတ် ခြေရာခံခြင်းသည် ဒစ်ဂျစ်တယ် အလွဲသုံးစားပြုမှု ဖြစ်နိုင်ပါသည်။",
        "coercive_control": "စည်းကမ်းချမှတ်ခြင်း၊ ခွင့်ပြုချက်တောင်းခိုင်းခြင်းနှင့် ခွဲခြားထားခြင်းသည် ထိန်းချုပ်မှုဖြင့် ဖိနှိပ်ခြင်း ဖြစ်နိုင်ပါသည်။",
    },
}


def build_assessment(
    evidence: dict[str, list[str]], other: list[str], language: str
) -> dict:
    """Structured, renderer-friendly assessment.

    categories: possible types with matched behaviors + a plain explanation.
    other_possible_categories: types we are unsure about (e.g. answered
    'Not sure', or the adaptive follow-up question) — uncertainty is shown,
    never hidden. This is not a diagnosis, a legal decision, or a danger score.
    """
    lang = "my" if language == "my" else "en"
    explanations = CATEGORY_EXPLANATIONS[lang]
    return {
        "categories": [
            {
                "type": category,
                "indicators": list(indicators)[:3],
                "explanation": explanations.get(category, ""),
            }
            for category, indicators in evidence.items()
        ],
        "other_possible_categories": [c for c in dict.fromkeys(other) if c not in evidence][:2],
    }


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
