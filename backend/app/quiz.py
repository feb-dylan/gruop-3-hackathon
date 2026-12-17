"""Category quiz for the guided AI Support flow.

Flow: pick a category -> answer short questions -> indicators + next steps ->
free chat. Questions are screening prompts ('can be signs of'), never a
diagnosis and never a danger score. Burmese needs native-speaker review.
"""

CATEGORIES = ("physical", "emotional", "sexual", "economic", "digital", "coercive_control")

QUIZ: dict[str, dict[str, list[str]]] = {
    "en": {
        "physical": [
            "Has anyone hit, pushed, slapped, kicked or physically hurt you?",
            "Has anyone restrained you, locked you in, or stopped you leaving?",
            "Do you feel afraid of being physically hurt at home?",
        ],
        "emotional": [
            "Does anyone shout at, insult, blame or threaten you regularly?",
            "Does anyone make you feel worthless, stupid or afraid to speak?",
            "Does anyone monitor your mood so you feel you must be careful all the time?",
        ],
        "sexual": [
            "Has anyone forced or pressured you into sexual activity?",
            "Does anyone ignore it when you say no to sex?",
            "Do you feel unable to refuse sexual activity safely?",
        ],
        "economic": [
            "Does anyone control all the money so you cannot access it?",
            "Has anyone forbidden you to work or taken your earnings?",
            "Do you have to ask permission to buy essentials for yourself?",
        ],
        "digital": [
            "Does anyone demand your passwords or check your phone/messages?",
            "Must you share your live location or prove where you are?",
            "Has anyone threatened to post private photos/messages about you?",
        ],
        "coercive_control": [
            "Does anyone decide who you can see or talk to?",
            "Are you forbidden from seeing family or friends?",
            "Must you ask permission to leave the house or spend money?",
        ],
    },
    "my": {
        "physical": [
            "မည်သူကဖြစ်စေ သင့်ကို ရိုက်ခြင်း၊ တွန်းခြင်း၊ ဆွဲခြင်း သို့မဟုတ် ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်စေဖူးပါသလား?",
            "မည်သူကဖြစ်စေ သင့်ကို ထိန်းထားခြင်း၊ သော့ခတ်ထားခြင်း သို့မဟုတ် ထွက်ခွာခွင့် မပေးခြင်း ရှိဖူးပါသလား?",
            "အိမ်တွင် ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်ခံရမည်ကို ကြောက်ရွံ့နေရပါသလား?",
        ],
        "emotional": [
            "မည်သူကဖြစ်စေ သင့်ကို မကြာခဏ အော်ဟစ်ခြင်း၊ ဆဲဆိုခြင်း၊ အပြစ်တင်ခြင်း သို့မဟုတ် ခြိမ်းခြောက်ခြင်း ရှိပါသလား?",
            "သင့်ကို အသုံးမကျသူ၊ မိုက်မဲသူ ဖြစ်အောင် လုပ်ခြင်း သို့မဟုတ် စကားပြောရန် ကြောက်ရွံ့စေခြင်း ရှိပါသလား?",
            "အမြဲ သတိထားနေရအောင် စိတ်ခံစားမှုကို စောင့်ကြည့်ထိန်းချုပ်ခံနေရပါသလား?",
        ],
        "sexual": [
            "မည်သူကဖြစ်စေ လိင်ပိုင်းဆိုင်ရာ ကိစ္စကို အတင်းအကျပ် ပြုစေဖူးပါသလား?",
            "လိင်ကိစ္စကို ငြင်းဆိုသောအခါ လျစ်လျူရှုသူ ရှိပါသလား?",
            "လိင်ပိုင်းဆိုင်ရာ ကိစ္စကို လုံခြုံစွာ ငြင်းဆိုနိုင်ခြင်း မရှိဟု ခံစားရပါသလား?",
        ],
        "economic": [
            "မည်သူကဖြစ်စေ ငွေအားလုံးကို ထိန်းချုပ်ထားပြီး သင် မသုံးနိုင်အောင် လုပ်ထားပါသလား?",
            "အလုပ်လုပ်ရန် တားမြစ်ခံရခြင်း သို့မဟုတ် ဝင်ငွေကို သိမ်းဆည်းခံရဖူးပါသလား?",
            "ကိုယ်ရေးကိုယ်တာအတွက် မရှိမဖြစ်ပစ္စည်းများ ဝယ်ရန် ခွင့်ပြုချက်တောင်းရပါသလား?",
        ],
        "digital": [
            "မည်သူကဖြစ်စေ သင့်စကားဝှက်များကို တောင်းဆိုခြင်း သို့မဟုတ် ဖုန်း/မက်ဆေ့ချ်များကို စစ်ဆေးပါသလား?",
            "တည်နေရာကို တိုက်ရုတ် မျှဝေရန် သို့မဟုတ် နေရာကို သက်သေပြရန် လိုအပ်ပါသလား?",
            "ကိုယ်ရေးပုံများ/မက်ဆေ့ချ်များကို တင်မည် ခြိမ်းခြောက်ခံရဖူးပါသလား?",
        ],
        "coercive_control": [
            "မည်သူနှင့် တွေ့ရမည်၊ စကားပြောရမည်ကို မည်သူက ဆုံးဖြတ်ပေးပါသလား?",
            "မိသားစု သို့မဟုတ် မိတ်ဆွေများကို တွေ့ခွင့် တားမြစ်ခံရပါသလား?",
            "အိမ်မှ ထွက်ခွာရန် သို့မဟုတ် ငွေသုံးရန် ခွင့်ပြုချက်တောင်းရပါသလား?",
        ],
    },
}

# Next-step codes offered after a quiz result (frontend maps codes to routes/labels).
NEXT_STEPS: dict[str, list[str]] = {
    category: ["safety-plan", "journal", "rights", "help"] for category in CATEGORIES
}
NEXT_STEPS["digital"] = ["digital-safety", "safety-plan", "journal", "rights", "help"]
NEXT_STEPS["coercive_control"] = ["digital-safety", "safety-plan", "journal", "rights", "help"]


def quiz_for(language: str) -> dict:
    lang = "my" if language == "my" else "en"
    return {"language": lang, "categories": list(CATEGORIES), "questions": QUIZ[lang]}


def assess(category: str, answers: list[str]) -> dict:
    """answers: list of 'yes' | 'no' | 'unsure' aligned with the category quiz."""
    indicators = [category] if any(a == "yes" for a in answers) else []
    return {"indicators": indicators, "next_steps": NEXT_STEPS.get(category, [])}
