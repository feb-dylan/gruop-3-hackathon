"""Guided AI Support screening: safety-now gate + category question bank.

Source of truth for wording: docs/ABUSE_QUESTIONS.md (51 questions).
Flow: safety-now questions (A1-A8) -> category sets (6 per category) ->
next steps -> free chat. Answers/options: yes / no / unsure / skip
("Prefer not to say"). Screening only: never a diagnosis, never a danger
score. Burmese wording is a draft — needs native-speaker review.
"""

CATEGORIES = ("physical", "emotional", "sexual", "economic", "digital", "coercive_control")

SAFETY_QUESTIONS: dict[str, list[str]] = {
    "en": [
        "Are you safe to answer these questions right now?",
        "Is the person who may be hurting or controlling you nearby right now?",
        "Has anyone threatened to kill you or your children, or used a weapon recently?",
        "Are children or other vulnerable people at home unsafe right now?",
        "Do you need urgent medical help right now?",
        "Can you use this phone or device safely right now?",
        "Is there a trusted person you could contact safely?",
        "If you needed to leave quickly, could you access money, transport, ID/documents, phone, and medicine?",
    ],
    "my": [
        "ယခုလက်ရှိ ဤမေးခွန်းများကို ဖြေဆိုရန် သင်ဘေးကင်းပါသလား?",
        "သင့်ကို ထိခိုက်စေနိုင်သူ သို့မဟုတ် ထိန်းချုပ်နိုင်သူသည် ယခုအနားတွင် ရှိပါသလား?",
        "မကြာသေးမီက မည်သူကဖြစ်စေ သင့်ကို သို့မဟုတ် သင့်ကလေးများကို သေစေရန် ခြိမ်းခြောက်ခြင်း သို့မဟုတ် လက်နက်အသုံးပြုခြင်း ရှိခဲ့ပါသလား?",
        "အိမ်တွင် ကလေးများ သို့မဟုတ် အားနည်းသူများ ယခုအန္တရာယ်ရှိနေပါသလား?",
        "ယခုချက်ချင်း အရေးပေါ် ဆေးကုသမှု လိုအပ်ပါသလား?",
        "ဤဖုန်း သို့မဟုတ် စက်ကို ယခုလက်ရှိ လုံခြုံစွာ အသုံးပြုနိုင်ပါသလား?",
        "လုံခြုံစွာ ဆက်သွယ်နိုင်သော ယုံကြည်ရသူ ရှိပါသလား?",
        "လျင်မြန်စွာ ထွက်ခွာရန် လိုအပ်ပါက ငွေ၊ သယ်ယူပို့ဆောင်ရေး၊ မှတ်ပုံတင်/စာရွက်စာတမ်းများ၊ ဖုန်းနှင့် ဆေးဝါးများကို ရနိုင်ပါသလား?",
    ],
}

QUIZ: dict[str, dict[str, list[str]]] = {
    "en": {
        "physical": [
            "Has anyone hit, slapped, kicked, pushed, choked, burned, or otherwise physically hurt you?",
            "Has anyone used an object or weapon to hurt or threaten you?",
            "Has anyone locked you in or out, restrained you, or stopped you from leaving?",
            "Has the physical harm happened more often, become worse, or followed threats to kill you?",
            "Has anyone hurt you during pregnancy, or stopped you getting medical care when you needed it?",
            "Are you afraid of being physically hurt again?",
        ],
        "emotional": [
            "Does anyone regularly insult, swear at, humiliate, blame, or ridicule you?",
            "Does anyone threaten you, your children, family, property, or pets?",
            "Does anyone destroy things, hurt pets, drive dangerously, or act violent to frighten you?",
            "Do you feel afraid to speak, disagree, or make ordinary choices because of how someone reacts?",
            "Does anyone repeatedly tell you that you are worthless, “crazy”, or that no one will believe or help you?",
            "Has this affected your sleep, concentration, appetite, work, studies, or health?",
        ],
        "sexual": [
            "Has anyone pressured or forced sexual contact after you said no, or when you did not want it?",
            "Has anyone continued sexual activity while ignoring your refusal, or when you were asleep, intoxicated, ill, or unable to consent?",
            "Has anyone hurt you during sex, or demanded sexual acts that frighten or hurt you?",
            "Has anyone refused contraception/protection, removed it without consent, or interfered with pregnancy choices?",
            "Have you been forced to watch sexual acts/images, perform sexual acts for others, or be recorded?",
            "Do you fear refusing sex because of violence, punishment, or other consequences?",
        ],
        "economic": [
            "Does anyone control all the money or income so you cannot access money for essentials?",
            "Has anyone taken your earnings or property, stolen money, or put you/others into debt in your name?",
            "Has anyone stopped you working or studying, or sabotaged your job, transport, phone, or childcare so you could not earn?",
            "Must you ask permission to buy food, medicine, transport, phone credit, or other essentials?",
            "Has anyone denied money for children, health, or household needs while controlling the household money?",
            "Would it be hard for you to leave because you have no independent money, documents, housing, or transport?",
        ],
        "digital": [
            "Does anyone demand your passwords/PINs, or access your phone, email, or social media accounts?",
            "Does anyone check your messages, call logs, photos, or online activity without your consent?",
            "Must you share your live location, or prove where you are, because someone monitors where you go?",
            "Has anyone installed monitoring/spyware, tracked your device, or changed account/recovery settings without your knowledge?",
            "Has anyone threatened to post, or actually posted, your private photos/messages/videos without consent?",
            "Has anyone impersonated you online, hacked your accounts, or controlled your phone/SIM/internet access?",
        ],
        "coercive_control": [
            "Does anyone decide who you can see or talk to, where you can go, or what you can wear or do?",
            "Have you been isolated from family, friends, services, or community support?",
            "Must you ask permission for ordinary daily activities, such as leaving home, spending money, or contacting people?",
            "Does someone punish, anger, threaten, or withdraw essentials when you do not follow rules they set?",
            "Has anyone threatened self-harm/suicide, harm to children, loss of housing/job, or other serious consequences to keep you compliant?",
            "Do you feel you cannot safely leave, contact help, or make independent decisions?",
        ],
    },
    "my": {
        "physical": [
            "မည်သူကဖြစ်စေ သင့်ကို ရိုက်ခြင်း၊ ပါးရိုက်ခြင်း၊ ကန်ခြင်း၊ တွန်းခြင်း၊ လည်ပင်းညှစ်ခြင်း၊ မီးလောင်စေခြင်း သို့မဟုတ် အခြားနည်းဖြင့် ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်စေဖူးပါသလား?",
            "မည်သူကဖြစ်စေ ပစ္စည်းတစ်ခုခု သို့မဟုတ် လက်နက်ဖြင့် သင့်ကို ထိခိုက်စေရန် သို့မဟုတ် ခြိမ်းခြောက်ဖူးပါသလား?",
            "မည်သူကဖြစ်စေ သင့်ကို သော့ခတ်ထားခြင်း၊ ချုပ်နှောင်ထားခြင်း သို့မဟုတ် ထွက်ခွာခွင့် တားမြစ်ဖူးပါသလား?",
            "ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်မှုများမှာ ပိုမိုမကြာခဏ ဖြစ်လာခြင်း၊ ပိုမိုဆိုးရွားလာခြင်း သို့မဟုတ် သေစေရန် ခြိမ်းခြောက်မှုများ နောက်တွင် ဖြစ်လာခြင်းများ ရှိခဲ့ပါသလား?",
            "ကိုယ်ဝန်ဆောင်စဉ်အတွင်း ထိခိုက်စေခြင်း သို့မဟုတ် လိုအပ်ပါက ဆေးကုသမှု ရယူခွင့် တားမြစ်ခံခဲ့ရဖူးပါသလား?",
            "ထပ်မံ ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်ခံရမည်ကို ကြောက်ရွံ့နေရပါသလား?",
        ],
        "emotional": [
            "မည်သူကဖြစ်စေ သင့်ကို ပုံမှန်အားဖြင့် ဆဲဆိုခြင်း၊ အရှက်ခွဲခြင်း၊ အပြစ်တင်ခြင်း သို့မဟုတ် လှောင်ပြောင်ခြင်း ရှိပါသလား?",
            "မည်သူကဖြစ်စေ သင့်ကို၊ သင့်ကလေးများ၊ မိသားစု၊ ပိုင်ဆိုင်မှုများ သို့မဟုတ် အိမ်မွေးတိရစ္ဆာန်များကို ခြိမ်းခြောက်ဖူးပါသလား?",
            "မည်သူကဖြစ်စေ ပစ္စည်းများကို ဖျက်ဆီးခြင်း၊ တိရစ္ဆာန်များကို ထိခိုက်စေခြင်း၊ အန္တရာယ်ရှိစွာ မောင်းနှင်ခြင်း သို့မဟုတ် ကြောက်ရွံ့စေရန် အကြမ်းဖက်စွာ ပြုမူဖူးပါသလား?",
            "တစ်စုံတစ်ဦး၏ တုံ့ပြန်မှုကို ကြောက်ရွံ့သဖြင့် စကားပြောရန်၊ သဘောမတူညီရန် သို့မဟုတ် သာမန်ရွေးချယ်မှုများ ပြုလုပ်ရန် ကြောက်ရွံ့နေရပါသလား?",
            "သင်သည် အသုံးမကျသူ၊ “ရူးသွပ်သူ” ဖြစ်ကြောင်း သို့မဟုတ် မည်သူကမျှ သင့်ကို မယုံကြည်ဘဲ မကူညီဟု မကြာခဏ ပြောဆိုဖူးပါသလား?",
            "ဤအခြေအနေက သင့်အိပ်စက်မှု၊ အာရုံစိုက်မှု၊ အစားအသောက်ပျက်မှု၊ အလုပ်လုပ်နိုင်စွမ်း၊ ပညာသင်ကြားမှု သို့မဟုတ် ကျန်းမာရေးကို ထိခိုက်စေခဲ့ပါသလား?",
        ],
        "sexual": [
            "သင်ငြင်းဆိုပြီးနောက် သို့မဟုတ် မလိုချင်ဘဲ လိင်ပိုင်းဆိုင်ရာ ဆက်သွယ်မှုကို မည်သူကဖြစ်စေ ဖိအားပေး၍ သို့မဟုတ် အတင်းအကျပ် ပြုစေဖူးပါသလား?",
            "သင့်ငြင်းဆိုချက်ကို လျစ်လျူရှုခြင်း သို့မဟုတ် သင်အိပ်နေစဉ်၊ မူးယစ်နေစဉ်၊ ဖျားနာနေစဉ် သို့မဟုတ် သဘောတူခွင့် မပေးနိုင်သည့်အချိန်တွင် လိင်ပိုင်းဆိုင်ရာ ဆက်သွယ်မှု ဆက်လက်ပြုလုပ်ဖူးသူ ရှိပါသလား?",
            "လိင်ဆက်ဆံစဉ် ထိခိုက်စေဖူးခြင်း သို့မဟုတ် ကြောက်ရွံ့စေနိုင်/နာကျင်စေနိုင်သော လိင်ပိုင်းဆိုင်ရာ လုပ်ရပ်များကို တောင်းဆိုဖူးသူ ရှိပါသလား?",
            "ကိုယ်ဝန်တားဆီးကိရိယာ/အကာအကွယ်ကို ငြင်းဆိုခြင်း၊ ခွင့်ပြုချက်မရှိဘဲ ဖယ်ရှားခြင်း သို့မဟုတ် ကိုယ်ဝန်နှင့်ပတ်သက်သော ရွေးချယ်ခွင့်ကို ဝင်ရောက်စွက်ဖက်ဖူးသူ ရှိပါသလား?",
            "လိင်ပိုင်းဆိုင်ရာ လုပ်ရပ်များ/ပုံများကို ကြည့်ရန်၊ အခြားသူများရှေ့တွင် လိင်ပိုင်းဆိုင်ရာ လုပ်ဆောင်ရန် သို့မဟုတ် မှတ်တမ်းတင်ခံရန် အတင်းအကျပ် ပြုလုပ်ခံခဲ့ရဖူးပါသလား?",
            "အကြမ်းဖက်မှု၊ ပြစ်ဒဏ် သို့မဟုတ် အခြားဆိုးကျိုးများကို ကြောက်ရွံ့သဖြင့် လိင်ဆက်ဆံမှုကို ငြင်းဆိုရန် ကြောက်ရွံ့နေရပါသလား?",
        ],
        "economic": [
            "မည်သူကဖြစ်စေ ငွေ သို့မဟုတ် ဝင်ငွေအားလုံးကို ထိန်းချုပ်ထားပြီး မရှိမဖြစ်လိုအပ်ချက်များအတွက် သင် ငွေမသုံးနိုင်အောင် လုပ်ထားပါသလား?",
            "သင့်ဝင်ငွေ သို့မဟုတ် ပိုင်ဆိုင်မှုကို သိမ်းဆည်းခြင်း၊ ငွေခိုးယူခြင်း သို့မဟုတ် သင့်အမည်ဖြင့် သင့်ကို/အခြားသူများကို ကြွေးမြီတင်စေဖူးသူ ရှိပါသလား?",
            "အလုပ်လုပ်ရန် သို့မဟုတ် ပညာသင်ကြားရန် တားမြစ်ဖူးခြင်း သို့မဟုတ် ဝင်ငွေမရရှိစေရန် အလုပ်အကိုင်၊ သယ်ယူပို့ဆောင်ရေး၊ ဖုန်း သို့မဟုတ် ကလေးထိန်းစောင့်ရှောက်မှုကို ဖျက်ဆီးဖူးသူ ရှိပါသလား?",
            "အစားအစာ၊ ဆေးဝါး၊ သယ်ယူပို့ဆောင်ရေး၊ ဖုန်းငွေဖြည့်ခြင်း သို့မဟုတ် အခြားမရှိမဖြစ်ပစ္စည်းများ ဝယ်ရန် ခွင့်ပြုချက်တောင်းရပါသလား?",
            "အိမ်ငွေကို ထိန်းချုပ်ထားပြီး ကလေးများ၊ ကျန်းမာရေး သို့မဟုတ် အိမ်လိုအပ်ချက်များအတွက် ငွေပေးရန် ငြင်းဆိုဖူးသူ ရှိပါသလား?",
            "ကိုယ်ပိုင်ငွေ၊ စာရွက်စာတမ်းများ၊ နေအိမ် သို့မဟုတ် သယ်ယူပို့ဆောင်ရေး မရှိသဖြင့် ထွက်ခွာရန် ခက်ခဲမည်ဟု ခံစားရပါသလား?",
        ],
        "digital": [
            "မည်သူကဖြစ်စေ သင့်စကားဝှက်များ/PIN များကို တောင်းဆိုခြင်း သို့မဟုတ် သင့်ဖုန်း၊ အီးမေးလ် သို့မဟုတ် လူမှုကွန်ရက်အကောင့်များကို ဝင်ရောက်ကြည့်ရှုပါသလား?",
            "သင့်မက်ဆေ့ချ်များ၊ ဖုန်းခေါ်ဆိုမှတ်တမ်းများ၊ ဓာတ်ပုံများ သို့မဟုတ် အွန်လိုင်းလုပ်ဆောင်ချက်များကို ခွင့်ပြုချက်မရှိဘဲ စစ်ဆေးဖူးသူ ရှိပါသလား?",
            "တစ်စုံတစ်ဦးက သင်သွားသည့်နေရာကို စောင့်ကြည့်နေသဖြင့် တည်နေရာကို တိုက်ရုတ် မျှဝေရန် သို့မဟုတ် နေရာကို သက်သေပြရန် လိုအပ်ပါသလား?",
            "စောင့်ကြည့်ဆော့ဖ်ဝဲ တပ်ဆင်ခြင်း၊ သင့်စက်ကို ခြေရာခံခြင်း သို့မဟုတ် သင်မသိဘဲ အကောင့်/ပြန်လည်ရယူရေး ဆက်တင်များကို ပြောင်းလဲဖူးသူ ရှိပါသလား?",
            "သင့်ကိုယ်ရေးပုံများ/မက်ဆေ့ချ်များ/ဗီဒီယိုများကို တင်မည်ဟု ခြိမ်းခြောက်ဖူးခြင်း သို့မဟုတ် ခွင့်ပြုချက်မရှိဘဲ အမှန်တကယ် တင်ဖူးသူ ရှိပါသလား?",
            "သင့်အမည်ဖြင့် အွန်လိုင်းတွင် အယောင်ဆောင်ခြင်း၊ အကောင့်များကို ဟက်က့်ခြင်း သို့မဟုတ် သင့်ဖုန်း/SIM/အင်တာနက်အသုံးပြုခွင့်ကို ထိန်းချုပ်ဖူးသူ ရှိပါသလား?",
        ],
        "coercive_control": [
            "မည်သူနှင့် တွေ့ရမည်/စကားပြောရမည်၊ မည်သည့်နေရာသို့ သွားနိုင်မည်၊ မည်သည်ကို ဝတ်ဆင်ရမည်/ပြုလုပ်ရမည်ကို မည်သူက ဆုံးဖြတ်ပေးပါသလား?",
            "မိသားစု၊ မိတ်ဆွေများ၊ ဝန်ဆောင်မှုများ သို့မဟုတ် ရပ်ရွာပံ့ပိုးမှုများနှင့် ခွဲခြားထားခံခဲ့ရဖူးပါသလား?",
            "အိမ်မှထွက်ခွာခြင်း၊ ငွေသုံးခြင်း သို့မဟုတ် လူများနှင့် ဆက်သွယ်ခြင်းကဲ့သို့ သာမန်နေ့စဉ်လုပ်ဆောင်ချက်များအတွက် ခွင့်ပြုချက်တောင်းရပါသလား?",
            "၎င်းတို့ သတ်မှတ်ထားသော စည်းကမ်းများကို မလိုက်နာပါက ပြစ်ဒဏ်ပေးခြင်း၊ ဒေါသထွက်ခြင်း၊ ခြိမ်းခြောက်ခြင်း သို့မဟုတ် မရှိမဖြစ်ပစ္စည်းများ ရုတ်သိမ်းဖူးသူ ရှိပါသလား?",
            "သင်ကို လက်အောက်ခံဖြစ်စေရန် မိမိကိုယ်ကို ထိခိုက်ရန်/သတ်သေရန်၊ ကလေးများကို ထိခိုက်ရန်၊ နေအိမ်/အလုပ်ဆုံးရှုံးရန် သို့မဟုတ် အခြားပြင်းထန်သော ဆိုးကျိုးများကို ခြိမ်းခြောက်ဖူးသူ ရှိပါသလား?",
            "လုံခြုံစွာ ထွက်ခွာရန်၊ အကူအညီဆက်သွယ်ရန် သို့မဟုတ် လွတ်လပ်စွာ ဆုံးဖြတ်ချက်ချရန် မဖြစ်နိုင်ဟု ခံစားရပါသလား?",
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
    return {
        "language": lang,
        "categories": list(CATEGORIES),
        "questions": QUIZ[lang],
        "safety_questions": SAFETY_QUESTIONS[lang],
    }


def assess(category: str, answers: list[str], language: str = "en") -> dict:
    """answers: list of 'yes' | 'no' | 'unsure' | 'skip' aligned with the category quiz."""
    from app.support import build_assessment

    lang = "my" if language == "my" else "en"
    indicators = [category] if any(a == "yes" for a in answers) else []
    yes_questions = [
        question
        for question, answer in zip(QUIZ[lang].get(category, []), answers)
        if answer == "yes"
    ]
    evidence = {category: yes_questions[:3]} if indicators else {}
    other = [category] if "unsure" in answers else []
    return {
        "indicators": indicators,
        "next_steps": NEXT_STEPS.get(category, []),
        "assessment": build_assessment(evidence, other, lang),
    }


def safety_check(answers: list[str]) -> dict:
    """Gate logic for A1-A8 (order matters). Values: yes/no/unsure/skip.

    Blockers stop the questionnaire flow (she may still continue or chat):
    not safe to answer (A1 != yes), person nearby (A2 yes), death threat or
    weapon (A3 yes), children unsafe (A4 yes), urgent medical need (A5 yes),
    unsafe device (A6 no). A7/A8 are resource notes, not blockers.
    """

    def a(i: int) -> str:
        return answers[i] if i < len(answers) else "skip"

    blockers: list[str] = []
    if a(0) != "yes":
        blockers.append("not_safe_now")
    if a(1) == "yes":
        blockers.append("person_nearby")
    if a(2) == "yes":
        blockers.append("death_threat_or_weapon")
    if a(3) == "yes":
        blockers.append("children_unsafe")
    if a(4) == "yes":
        blockers.append("urgent_medical")
    if a(5) == "no":
        blockers.append("unsafe_device")

    notes: list[str] = []
    if a(6) == "no":
        notes.append("no_trusted_person")
    if a(7) == "no":
        notes.append("no_essentials_access")

    urgent_codes = {"person_nearby", "death_threat_or_weapon", "children_unsafe", "urgent_medical"}
    return {
        "safe_to_continue": not blockers,
        "urgent": any(m in urgent_codes for m in blockers),
        "messages": blockers,
        "notes": notes,
    }


# --- Hybrid triage: story + tapped scenarios + reused checker signals -------
# Low-question approach: learn from what she already told/tapped instead of
# asking everything. Scenario cards are written in her own words (recognition
# is easier than recall) and map 1:1 to indicator categories.

SCENARIO_CARDS: dict[str, list[dict]] = {
    "en": [
        {"id": "physical-hits", "category": "physical", "text": "He hits, slaps or kicks me."},
        {"id": "physical-weapon-pregnancy", "category": "physical", "text": "He used an object or weapon, or hurt me during pregnancy."},
        {"id": "physical-locked", "category": "physical", "text": "I am locked in, or stopped from leaving."},
        {"id": "emotional-insults", "category": "emotional", "text": "He shouts at me and calls me names every day."},
        {"id": "emotional-threats", "category": "emotional", "text": "He threatens to hurt me, the children, or destroy our things."},
        {"id": "emotional-worthless", "category": "emotional", "text": "He tells me I am worthless and no one will believe or help me."},
        {"id": "sexual-forced", "category": "sexual", "text": "He forces sex even when I say no."},
        {"id": "sexual-unable-consent", "category": "sexual", "text": "He has sex with me when I am asleep, ill, drunk, or unable to consent."},
        {"id": "sexual-reproductive", "category": "sexual", "text": "He refuses contraception or controls pregnancy decisions."},
        {"id": "economic-money", "category": "economic", "text": "He takes all the money; I must ask for essentials."},
        {"id": "economic-work", "category": "economic", "text": "I am not allowed to work or study."},
        {"id": "economic-debt", "category": "economic", "text": "He put debt in my name or sabotaged my job, transport, or childcare."},
        {"id": "digital-passwords", "category": "digital", "text": "He demands my passwords and checks my phone."},
        {"id": "digital-location", "category": "digital", "text": "I must share my live location all the time."},
        {"id": "digital-images", "category": "digital", "text": "He threatens to post my private photos or messages."},
        {"id": "control-permission", "category": "coercive_control", "text": "I must ask permission to leave home or see anyone."},
        {"id": "control-isolation", "category": "coercive_control", "text": "He decides who I can talk to."},
    ],
    "my": [
        {"id": "physical-hits", "category": "physical", "text": "သူက ကျွန်မကို ရိုက်တယ်၊ ပါးရိုက်တယ် သို့မဟုတ် ကန်တယ်။"},
        {"id": "physical-weapon-pregnancy", "category": "physical", "text": "သူက ပစ္စည်းတစ်ခုခု သို့မဟုတ် လက်နက်ဖြင့် ထိခိုက်စေခဲ့သည် သို့မဟုတ် ကိုယ်ဝန်ဆောင်စဉ် ထိခိုက်စေခဲ့သည်။"},
        {"id": "physical-locked", "category": "physical", "text": "ကျွန်မကို သော့ခတ်ထားသည် သို့မဟုတ် ထွက်ခွာခွင့် မပေးပါ။"},
        {"id": "emotional-insults", "category": "emotional", "text": "သူက ကျွန်မကို နေ့တိုင်း အော်ဟစ်ပြီး ဆဲဆိုပါသည်။"},
        {"id": "emotional-threats", "category": "emotional", "text": "သူက ကျွန်မ၊ ကလေးများ သို့မဟုတ် ကျွန်မတို့ပစ္စည်းများကို ထိခိုက်စေမည်ဟု ခြိမ်းခြောက်ပါသည်။"},
        {"id": "emotional-worthless", "category": "emotional", "text": "သူက ကျွန်မသည် အသုံးမကျသူ ဖြစ်ကြောင်း၊ မည်သူကမျှ မယုံကြည်ဘဲ မကူညီဟု ပြောဆိုပါသည်။"},
        {"id": "sexual-forced", "category": "sexual", "text": "ကျွန်မ ငြင်းဆိုသည့်တိုင် သူက လိင်ဆက်ဆံရန် အတင်းအကျပ် ပြုပါသည်။"},
        {"id": "sexual-unable-consent", "category": "sexual", "text": "ကျွန်မ အိပ်နေစဉ်၊ ဖျားနာနေစဉ်၊ မူးယစ်နေစဉ် သို့မဟုတ် သဘောတူခွင့် မပေးနိုင်သည့်အချိန်တွင် သူက လိင်ဆက်ဆံပါသည်။"},
        {"id": "sexual-reproductive", "category": "sexual", "text": "သူက ကိုယ်ဝန်တားဆီးကိရိယာကို ငြင်းဆိုသည် သို့မဟုတ် ကိုယ်ဝန်နှင့် ပတ်သက်သော ဆုံးဖြတ်ချက်များကို ထိန်းချုပ်ပါသည်။"},
        {"id": "economic-money", "category": "economic", "text": "သူက ငွေအားလုံးကို သိမ်းထားပြီး မရှိမဖြစ်လိုအပ်ချက်များအတွက် တောင်းရပါသည်။"},
        {"id": "economic-work", "category": "economic", "text": "အလုပ်လုပ်ရန် သို့မဟုတ် ပညာသင်ကြားရန် ခွင့်မပြုပါ။"},
        {"id": "economic-debt", "category": "economic", "text": "သူက ကျွန်မ၏ အမည်ဖြင့် ကြွေးမြီတင်စေခဲ့သည် သို့မဟုတ် ကျွန်မ၏ အလုပ်၊ သယ်ယူပို့ဆောင်ရေး သို့မဟုတ် ကလေးထိန်းစောင့်ရှောက်မှုကို ဖျက်ဆီးခဲ့သည်။"},
        {"id": "digital-passwords", "category": "digital", "text": "သူက ကျွန်မ၏ စကားဝှက်များကို တောင်းဆိုပြီး ဖုန်းကို စစ်ဆေးပါသည်။"},
        {"id": "digital-location", "category": "digital", "text": "တည်နေရာကို အမြဲ တိုက်ရုတ် မျှဝေရပါသည်။"},
        {"id": "digital-images", "category": "digital", "text": "သူက ကျွန်မ၏ ကိုယ်ရေးပုံများ သို့မဟုတ် မက်ဆေ့ချ်များကို တင်မည်ဟု ခြိမ်းခြောက်ပါသည်။"},
        {"id": "control-permission", "category": "coercive_control", "text": "အိမ်မှထွက်ခွာရန် သို့မဟုတ် မည်သူနှင့်တွေ့ရန် ခွင့်ပြုချက်တောင်းရပါသည်။"},
        {"id": "control-isolation", "category": "coercive_control", "text": "မည်သူနှင့် စကားပြောရမည်ကို သူက ဆုံးဖြတ်ပေးပါသည်။"},
    ],
}

_CARD_CATEGORY = {card["id"]: card["category"] for card in SCENARIO_CARDS["en"]}
_FOLLOWUP_PRIORITY = ("physical", "sexual", "digital", "coercive_control", "emotional", "economic")


def scenario_cards(language: str) -> dict:
    lang = "my" if language == "my" else "en"
    return {"language": lang, "cards": SCENARIO_CARDS[lang]}


def triage(text: str = "", scenario_ids: list[str] | None = None, known_categories: list[str] | None = None, checker: dict | None = None, language: str = "en") -> dict:
    """Merge signals from story text, tapped scenarios, reused checker answers,
    and previously confirmed categories. Returns indicators + next steps and
    at most ONE adaptive follow-up question (first unsignalled priority category).
    """
    from app.support import build_assessment, detect_evidence

    lang = "my" if language == "my" else "en"
    cats: list[str] = []
    evidence: dict[str, list[str]] = {}

    def add(cat: str, why: list[str] | None = None) -> None:
        if cat in CATEGORIES and cat not in cats:
            cats.append(cat)
        if cat in CATEGORIES and why:
            evidence.setdefault(cat, [])
            for item in why:
                if item not in evidence[cat]:
                    evidence[cat].append(item)

    if text:
        for cat, hits in detect_evidence(text).items():
            add(cat, hits)
    card_text = {card["id"]: card for card in SCENARIO_CARDS["en"]}
    for sid in scenario_ids or []:
        if sid in _CARD_CATEGORY:
            add(_CARD_CATEGORY[sid], [card_text[sid]["text"]])
    for cat in known_categories or []:
        add(cat)
    checker = checker or {}
    if checker.get("password_shared") or checker.get("location_forced"):
        add("digital", ["device/password or location control reported earlier in the Digital Safety checker"])

    next_steps: list[str] = []
    for cat in cats:
        for step in NEXT_STEPS.get(cat, []):
            if step not in next_steps:
                next_steps.append(step)

    followup = None
    for cat in _FOLLOWUP_PRIORITY:
        if cat not in cats:
            followup = {"category": cat, "question": QUIZ[lang][cat][0]}
            break

    return {
        "indicators": cats,
        "next_steps": next_steps,
        "followup": followup,
        "assessment": build_assessment(
            {cat: evidence.get(cat, []) for cat in cats},
            [followup["category"]] if followup else [],
            lang,
        ),
    }


# --- Safe Steps: one thing at a time, in a safe order -------------------------
# After screening, a frightened user should not face a grid of links.
# The plan orders a small number of concrete steps by safety logic and the
# UI shows ONE step at a time (Done -> next). Titles/details are localized
# server-side; 'link' is a frontend route, 'legal_info' is category-mapped
# by the frontend, and 'send_case' opens the consent form in chat.

SAFE_STEP_LIBRARY: dict[str, dict] = {
    "immediate_safety": {
        "title_en": "Make yourself safer right now",
        "title_my": "ယခု သင့်ကိုယ်သင် ပိုမိုဘေးကင်းအောင် လုပ်ပါ",
        "detail_en": "If someone is nearby, you can stop here. Use Quick Exit (top right) or Discreet mode, move toward people or a safer place, and contact a trusted person or emergency services if you can do so safely.",
        "detail_my": "တစ်စုံတစ်ဦး အနားတွင်ရှိပါက ဤနေရာတွင် ရပ်တန့်နိုင်ပါသည်။ အရေးပေါ် ထွက်ခွာရန် (ညာဘက်အပေါ်) သို့မဟုတ် လျှို့ဝှက်ပုံစံကို အသုံးပြုပါ၊ လူများရှိရာသို့ သို့မဟုတ် ပိုမိုဘေးကင်းသောနေရာသို့ ရွေ့ပါ၊ လုံခြုံစွာ ဆက်သွယ်နိုင်ပါက ယုံကြည်ရသူ သို့မဟုတ် အရေးပေါ်ဝန်ဆောင်မှုများကို ဆက်သွယ်ပါ။",
        "link": "/help",
    },
    "save_evidence": {
        "title_en": "Save evidence safely",
        "title_my": "အထောက်အထားကို လုံခြုံစွာ သိမ်းဆည်းပါ",
        "detail_en": "Screenshots or recordings showing sender, date and content. Store copies somewhere only you can access — the Journal records dates on this device.",
        "detail_my": "ပို့သူ၊ ရက်စွဲနှင့် အကြောင်းအရာကို ပြသသည့် ဖန်သားပြင်ဓာတ်ပုံများ သို့မဟုတ် အသံသွင်းချက်များ။ မိတ္တူများကို သင်တစ်ဦးတည်းသာ ဝင်ရောက်နိုင်သောနေရာတွင် သိမ်းထားပါ — မှတ်တမ်းတွင် ရက်စွဲများကို ဤစက်ပေါ်တွင် မှတ်သားနိုင်ပါသည်။",
        "link": "/journal",
    },
    "medical_care": {
        "title_en": "Get medical care",
        "title_my": "ဆေးကုသမှု ရယူပါ",
        "detail_en": "For injuries, sexual assault, or pregnancy concerns, medical services can treat injuries and explain time-sensitive options. You can seek care even if you have already washed or changed clothes — care is still possible.",
        "detail_my": "ထိခိုက်ဒဏ်ရာ၊ လိင်ပိုင်းဆိုင်ရာ အကြမ်းဖက်မှု သို့မဟုတ် ကိုယ်ဝန်နှင့်ပတ်သက်သော စိုးရိမ်မှုများအတွက် ဆေးဘက်ဆိုင်ရာ ဝန်ဆောင်မှုများက ကုသပေးနိုင်ပြီး အချိန်နှင့်သက်ဆိုင်သော ရွေးချယ်ခွင့်များကို ရှင်းပြနိုင်ပါသည်။ သင်သည် ရေချိုးပြီးဖြစ်စေ အဝတ်အစားလဲပြီးဖြစ်စေ ကုသမှု ရယူနိုင်ပါသည် — စောင့်ရှောက်မှု ရရှိနိုင်ဆဲဖြစ်သည်။",
        "link": "/help",
    },
    "safer_device": {
        "title_en": "Use a safer device for sensitive changes",
        "title_my": "ထိခိုက်လွယ်သော ပြောင်းလဲမှုများအတွက် ပိုမိုဘေးကင်းသောစက်ကို အသုံးပြုပါ",
        "detail_en": "If this phone may be monitored, do not change passwords here yet — sudden changes can alert the person. A trusted person's phone or a library computer is safer.",
        "detail_my": "ဤဖုန်းကို စောင့်ကြည့်ခံနေရပါက ဤနေရာတွင် စကားဝှက်များကို ယခုမပြောင်းလဲပါနှင့် — ရုတ်တရက်အပြောင်းအလဲများက ထိုသူကို သတိပေးနိုင်ပါသည်။ ယုံကြည်ရသူ၏ဖုန်း သို့မဟုတ် စာကြည့်တိုက်ကွန်ပျူတာက ပိုမိုဘေးကင်းပါသည်။",
        "link": "/digital-safety",
    },
    "trusted_person": {
        "title_en": "Tell one trusted person",
        "title_my": "ယုံကြည်ရသူ တစ်ဦးကို တိုင်ပင်ပါ",
        "detail_en": "Choose someone safe, tell them what is happening and when/how to contact you safely. Add them to your Safety Plan so their details are one tap away.",
        "detail_my": "လုံခြုံသောသူကို ရွေးချယ်ပါ၊ ဖြစ်ပျက်နေသည်နှင့် လုံခြုံစွာ ဆက်သွယ်ရမည့်အချိန်/နည်းလမ်းကို ပြောပြပါ။ ၎င်းတို့ကို သင့် ဘေးကင်းရေးအစီအစဉ်တွင် ထည့်သွင်းထားပါ — ထိုသို့ဖြင့် အသေးစိတ်ကို တစ်ချက်နှိပ်ရုံဖြင့် ရနိုင်ပါသည်။",
        "link": "/safety-plan",
    },
    "pack_documents": {
        "title_en": "Prepare documents & essentials",
        "title_my": "စာရွက်စာတမ်းများနှင့် မရှိမဖြစ်ပစ္စည်းများကို ပြင်ဆင်ပါ",
        "detail_en": "Copies of ID, charged phone, some money, medicine, spare keys, children's essentials — packed where you can reach them quickly if you must leave.",
        "detail_my": "မှတ်ပုံတင်မိတ္တူများ၊ အားသွင်းထားသောဖုန်း၊ အရေးပေါ်သုံးငွေ၊ ဆေးဝါး၊ အပိုသော့များ၊ ကလေးများအတွက် မရှိမဖြစ်ပစ္စည်းများ — လျင်မြန်စွာ ထွက်ခွာရပါက အမြန်ယူနိုင်သောနေရာတွင် ထုပ်ပိုးထားပါ။",
        "link": "/safety-plan",
    },
    "digital_lockdown": {
        "title_en": "Lock down accounts & location",
        "title_my": "အကောင့်များနှင့် တည်နေရာကို လုံခြုံအောင်လုပ်ပါ",
        "detail_en": "From a safer device: change passwords (email first), turn on two-factor authentication, review logged-in sessions, and stop live-location sharing.",
        "detail_my": "ပိုမိုဘေးကင်းသောစက်မှ: စကားဝှက်များကို ပြောင်းလဲပါ (အီးမေးလ်မှ စတင်ပါ)၊ နှစ်ဆင့်ခံ လုံခြုံရေး ဖွင့်ပါ၊ ဝင်ရောက်ထားသော ဆက်ရှင်များကို ပြန်လည်စစ်ဆေးပါ၊ live location မျှဝေမှုကို ရပ်ပါ။",
        "link": "/digital-safety",
    },
    "journal_record": {
        "title_en": "Write what happened in your Journal",
        "title_my": "ဖြစ်ပျက်ခဲ့သည်ကို သင့်မှတ်တမ်းတွင် မှတ်သားပါ",
        "detail_en": "Date, what happened, exact words or threats, who was present. Factual notes help the helper and, later, legal support.",
        "detail_my": "ရက်စွဲ၊ ဖြစ်ပျက်ခဲ့သည်များ၊ အတိအကျစကားလုံးများ သို့မဟုတ် ခြိမ်းခြောက်မှုများ၊ မည်သူရှိနေခဲ့သည်ကို မှတ်သားပါ။ အမှန်အတိုင်း မှတ်ချက်များသည် အကူအညီပေးသူနှင့် နောက်ပိုင်းတွင် ဥပဒေပံ့ပိုးမှုကို ကူညီပေးပါသည်။",
        "link": "/journal",
    },
    "legal_info": {
        "title_en": "Read your rights for this situation",
        "title_my": "ဤအခြေအနေအတွက် သင့်အခွင့်အရေးများကို ဖတ်ရှုပါ",
        "detail_en": "Plain-language laws with sources — including where Myanmar law still has gaps. General information, not legal advice.",
        "detail_my": "ရင်းမြစ်များပါသော ရှင်းလင်းသော ဥပဒေအချက်အလက်များ — မြန်မာဥပဒေတွင် အားနည်းချက်များ ရှိနေသေးသည့်နေရာများလည်း ပါဝင်ပါသည်။ အထွေထွေအချက်အလက်ဖြစ်ပြီး ဥပဒေအကြံဉာဏ် မဟုတ်ပါ။",
        "link": None,
    },
    "send_case": {
        "title_en": "Send your case to a helper",
        "title_my": "သင့်အမှုကိစ္စကို အကူအညီပေးသူထံ ပို့ပါ",
        "detail_en": "Only what you write in the form is shared, and only with your consent choices. The helper can guide you and prepare a police packet if you agree.",
        "detail_my": "ပုံစံတွင် သင်ရေးသားသည်ကိုသာ မျှဝေပေးပြီး သင်၏ သဘောတူရွေးချယ်မှုများနှင့်အညီသာ ဖြစ်ပါသည်။ အကူအညီပေးသူက လမ်းညွှန်ပေးနိုင်ပြီး သင် သဘောတူပါက ရဲထံ ပို့ရန် အစီရင်ခံစာ ပြင်ဆင်ပေးနိုင်ပါသည်။",
        "link": None,
        "action": "case-form",
    },
}


def build_safe_steps(indicators: list[str], safety_messages: list[str] | None = None, checker: dict | None = None, language: str = "en") -> dict:
    """Ordered, capped (max 6) single-step plan. Safety logic first, send-case last."""
    lang = "my" if language == "my" else "en"
    checker = checker or {}
    ind = set(indicators or [])
    order: list[str] = []

    def add(step_id: str) -> None:
        if step_id not in order:
            order.append(step_id)

    if safety_messages:
        add("immediate_safety")
    if ind & {"physical", "emotional", "digital", "coercive_control"}:
        add("save_evidence")
    if ind & {"physical", "sexual"}:
        add("medical_care")
    if "digital" in ind or "coercive_control" in ind or checker.get("password_shared") or checker.get("location_forced"):
        add("safer_device")
    if ind:
        add("trusted_person")
    if ind & {"physical", "sexual", "coercive_control"}:
        add("pack_documents")
    if "digital" in ind:
        add("digital_lockdown")
    if ind:
        add("journal_record")
    add("legal_info")
    add("send_case")

    if len(order) > 6:
        order = order[:5] + ["send_case"]

    steps = []
    for step_id in order:
        entry = SAFE_STEP_LIBRARY[step_id]
        steps.append(
            {
                "id": step_id,
                "title": entry[f"title_{lang}"],
                "detail": entry[f"detail_{lang}"],
                "link": entry.get("link"),
                "action": entry.get("action"),
            }
        )
    return {"steps": steps}

