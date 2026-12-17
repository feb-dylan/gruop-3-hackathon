# Test flow — Main page → AI Support → 4 steps → report → Support Desk

Run: backend `uvicorn app.main:app --port 8000`, open http://localhost:8000
Support Desk login (demo): username `police`, password `police1234`

Every text below is what the app really shows (EN / MY). Copy-paste freely.

## The flow

```
Main page (HerShield home)
  └─ AI Support page (the 4-step trail at the top)
       1. Safety      → 3 quick safety questions
       2. Tell us     → choose: story / tap scenarios / questions
       3. Understand  → 'Show my next steps' steps + 'Send this case' (report)
       4. Next steps  → chat, then the report form → Support Desk (admin)
```

## Step 1 — Safety (3 questions)

- Are you safe to answer these questions right now?
  ယခုလက်ရှိ ဤမေးခွန်းများကို ဖြေဆိုရန် သင်ဘေးကင်းပါသလား?

- Is the person who may be hurting or controlling you nearby right now?
  သင့်ကို ထိခိုက်စေနိုင်သူ သို့မဟုတ် ထိန်းချုပ်နိုင်သူသည် ယခုအနားတွင် ရှိပါသလား?

- Has anyone threatened to kill you or your children, or used a weapon recently?
  မကြာသေးမီက မည်သူကဖြစ်စေ သင့်ကို သို့မဟုတ် သင့်ကလေးများကို သေစေရန် ခြိမ်းခြောက်ခြင်း သို့မဟုတ် လက်နက်အသုံးပြုခြင်း ရှိခဲ့ပါသလား?

- Are children or other vulnerable people at home unsafe right now?
  အိမ်တွင် ကလေးများ သို့မဟုတ် အားနည်းသူများ ယခုအန္တရာယ်ရှိနေပါသလား?

- Do you need urgent medical help right now?
  ယခုချက်ချင်း အရေးပေါ် ဆေးကုသမှု လိုအပ်ပါသလား?

- Can you use this phone or device safely right now?
  ဤဖုန်း သို့မဟုတ် စက်ကို ယခုလက်ရှိ လုံခြုံစွာ အသုံးပြုနိုင်ပါသလား?

- Is there a trusted person you could contact safely?
  လုံခြုံစွာ ဆက်သွယ်နိုင်သော ယုံကြည်ရသူ ရှိပါသလား?

- If you needed to leave quickly, could you access money, transport, ID/documents, phone, and medicine?
  လျင်မြန်စွာ ထွက်ခွာရန် လိုအပ်ပါက ငွေ၊ သယ်ယူပို့ဆောင်ရေး၊ မှတ်ပုံတင်/စာရွက်စာတမ်းများ၊ ဖုန်းနှင့် ဆေးဝါးများကို ရနိုင်ပါသလား?

Options (EN/MY): **Yes / ဟုတ်ကဲ့** · **Not yet / မရှိသေးပါ** · **Not sure / မသေချာပါ** · **Prefer not to say / မပြောလိုပါ**

For a normal test answer: 1 = Yes, 2 = Not yet, 3 = Yes, then press **Check my safety answers** (ကျွန်ုပ်၏ ဘေးကင်းရေးအဖြေများကို စစ်ဆေးရန်).

## Step 2 — Tell us (choose one way)

Doors:
- **Tell in your words** (ကိုယ်ပိုင်စကားလုံးများဖြင့် ပြောပြပါ) + a text box
- **Tap what sounds familiar** (ရင်းနှီးသကဲ့သို့ ခံစားရသည်များကို နှိပ်ပါ)
- **Answer a few questions** (မေးခွန်းအနည်းငယ် ဖြေဆိုပါ)

Sample text to paste into the story box (EN) — triggers physical + economic + digital + coercive control:

```
My husband hits me when I argue. He checks my phone every day and demands my password. He takes all my money and I must ask permission to leave the house or talk to my friends.
```

Sample text (MY) — same 4 categories:

```
ကျွန်မခင်ပွန်းက ငြင်းခုံရင် ရိုက်ပါတယ်။ ဖုန်းကို နေ့တိုင်း စစ်ဆေးပြီး စကားဝှက်တောင်းပါတယ်။ ငွေအားလုံးသိမ်းထားပြီး အိမ်ကထွက်ဖို့ သို့မဟုတ် မိတ်ဆွေတွေနဲ့ စကားပြောဖို့ ခွင့်ပြုချက်တောင်းရပါတယ်။
```

### Tap-what-sounds-familiar cards (17)

- He hits, slaps or kicks me.
  သူက ကျွန်မကို ရိုက်တယ်၊ ပါးရိုက်တယ် သို့မဟုတ် ကန်တယ်။
- He used an object or weapon, or hurt me during pregnancy.
  သူက ပစ္စည်းတစ်ခုခု သို့မဟုတ် လက်နက်ဖြင့် ထိခိုက်စေခဲ့သည် သို့မဟုတ် ကိုယ်ဝန်ဆောင်စဉ် ထိခိုက်စေခဲ့သည်။
- I am locked in, or stopped from leaving.
  ကျွန်မကို သော့ခတ်ထားသည် သို့မဟုတ် ထွက်ခွာခွင့် မပေးပါ။
- He shouts at me and calls me names every day.
  သူက ကျွန်မကို နေ့တိုင်း အော်ဟစ်ပြီး ဆဲဆိုပါသည်။
- He threatens to hurt me, the children, or destroy our things.
  သူက ကျွန်မ၊ ကလေးများ သို့မဟုတ် ကျွန်မတို့ပစ္စည်းများကို ထိခိုက်စေမည်ဟု ခြိမ်းခြောက်ပါသည်။
- He tells me I am worthless and no one will believe or help me.
  သူက ကျွန်မသည် အသုံးမကျသူ ဖြစ်ကြောင်း၊ မည်သူကမျှ မယုံကြည်ဘဲ မကူညီဟု ပြောဆိုပါသည်။
- He forces sex even when I say no.
  ကျွန်မ ငြင်းဆိုသည့်တိုင် သူက လိင်ဆက်ဆံရန် အတင်းအကျပ် ပြုပါသည်။
- He has sex with me when I am asleep, ill, drunk, or unable to consent.
  ကျွန်မ အိပ်နေစဉ်၊ ဖျားနာနေစဉ်၊ မူးယစ်နေစဉ် သို့မဟုတ် သဘောတူခွင့် မပေးနိုင်သည့်အချိန်တွင် သူက လိင်ဆက်ဆံပါသည်။
- He refuses contraception or controls pregnancy decisions.
  သူက ကိုယ်ဝန်တားဆီးကိရိယာကို ငြင်းဆိုသည် သို့မဟုတ် ကိုယ်ဝန်နှင့် ပတ်သက်သော ဆုံးဖြတ်ချက်များကို ထိန်းချုပ်ပါသည်။
- He takes all the money; I must ask for essentials.
  သူက ငွေအားလုံးကို သိမ်းထားပြီး မရှိမဖြစ်လိုအပ်ချက်များအတွက် တောင်းရပါသည်။
- I am not allowed to work or study.
  အလုပ်လုပ်ရန် သို့မဟုတ် ပညာသင်ကြားရန် ခွင့်မပြုပါ။
- He put debt in my name or sabotaged my job, transport, or childcare.
  သူက ကျွန်မ၏ အမည်ဖြင့် ကြွေးမြီတင်စေခဲ့သည် သို့မဟုတ် ကျွန်မ၏ အလုပ်၊ သယ်ယူပို့ဆောင်ရေး သို့မဟုတ် ကလေးထိန်းစောင့်ရှောက်မှုကို ဖျက်ဆီးခဲ့သည်။
- He demands my passwords and checks my phone.
  သူက ကျွန်မ၏ စကားဝှက်များကို တောင်းဆိုပြီး ဖုန်းကို စစ်ဆေးပါသည်။
- I must share my live location all the time.
  တည်နေရာကို အမြဲ တိုက်ရုတ် မျှဝေရပါသည်။
- He threatens to post my private photos or messages.
  သူက ကျွန်မ၏ ကိုယ်ရေးပုံများ သို့မဟုတ် မက်ဆေ့ချ်များကို တင်မည်ဟု ခြိမ်းခြောက်ပါသည်။
- I must ask permission to leave home or see anyone.
  အိမ်မှထွက်ခွာရန် သို့မဟုတ် မည်သူနှင့်တွေ့ရန် ခွင့်ပြုချက်တောင်းရပါသည်။
- He decides who I can talk to.
  မည်သူနှင့် စကားပြောရမည်ကို သူက ဆုံးဖြတ်ပေးပါသည်။

### Questions per category (6 each)

#### Physical harm / ကိုယ်ထိလက်ရောက် ထိခိုက်စေမှု

- Has anyone hit, slapped, kicked, pushed, choked, burned, or otherwise physically hurt you?
  မည်သူကဖြစ်စေ သင့်ကို ရိုက်ခြင်း၊ ပါးရိုက်ခြင်း၊ ကန်ခြင်း၊ တွန်းခြင်း၊ လည်ပင်းညှစ်ခြင်း၊ မီးလောင်စေခြင်း သို့မဟုတ် အခြားနည်းဖြင့် ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်စေဖူးပါသလား?

- Has anyone used an object or weapon to hurt or threaten you?
  မည်သူကဖြစ်စေ ပစ္စည်းတစ်ခုခု သို့မဟုတ် လက်နက်ဖြင့် သင့်ကို ထိခိုက်စေရန် သို့မဟုတ် ခြိမ်းခြောက်ဖူးပါသလား?

- Has anyone locked you in or out, restrained you, or stopped you from leaving?
  မည်သူကဖြစ်စေ သင့်ကို သော့ခတ်ထားခြင်း၊ ချုပ်နှောင်ထားခြင်း သို့မဟုတ် ထွက်ခွာခွင့် တားမြစ်ဖူးပါသလား?

- Has the physical harm happened more often, become worse, or followed threats to kill you?
  ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်မှုများမှာ ပိုမိုမကြာခဏ ဖြစ်လာခြင်း၊ ပိုမိုဆိုးရွားလာခြင်း သို့မဟုတ် သေစေရန် ခြိမ်းခြောက်မှုများ နောက်တွင် ဖြစ်လာခြင်းများ ရှိခဲ့ပါသလား?

- Has anyone hurt you during pregnancy, or stopped you getting medical care when you needed it?
  ကိုယ်ဝန်ဆောင်စဉ်အတွင်း ထိခိုက်စေခြင်း သို့မဟုတ် လိုအပ်ပါက ဆေးကုသမှု ရယူခွင့် တားမြစ်ခံခဲ့ရဖူးပါသလား?

- Are you afraid of being physically hurt again?
  ထပ်မံ ရုပ်ပိုင်းဆိုင်ရာ ထိခိုက်ခံရမည်ကို ကြောက်ရွံ့နေရပါသလား?

#### Emotional abuse / စိတ်ပိုင်းဆိုင်ရာ အကြမ်းဖက်မှု

- Does anyone regularly insult, swear at, humiliate, blame, or ridicule you?
  မည်သူကဖြစ်စေ သင့်ကို ပုံမှန်အားဖြင့် ဆဲဆိုခြင်း၊ အရှက်ခွဲခြင်း၊ အပြစ်တင်ခြင်း သို့မဟုတ် လှောင်ပြောင်ခြင်း ရှိပါသလား?

- Does anyone threaten you, your children, family, property, or pets?
  မည်သူကဖြစ်စေ သင့်ကို၊ သင့်ကလေးများ၊ မိသားစု၊ ပိုင်ဆိုင်မှုများ သို့မဟုတ် အိမ်မွေးတိရစ္ဆာန်များကို ခြိမ်းခြောက်ဖူးပါသလား?

- Does anyone destroy things, hurt pets, drive dangerously, or act violent to frighten you?
  မည်သူကဖြစ်စေ ပစ္စည်းများကို ဖျက်ဆီးခြင်း၊ တိရစ္ဆာန်များကို ထိခိုက်စေခြင်း၊ အန္တရာယ်ရှိစွာ မောင်းနှင်ခြင်း သို့မဟုတ် ကြောက်ရွံ့စေရန် အကြမ်းဖက်စွာ ပြုမူဖူးပါသလား?

- Do you feel afraid to speak, disagree, or make ordinary choices because of how someone reacts?
  တစ်စုံတစ်ဦး၏ တုံ့ပြန်မှုကို ကြောက်ရွံ့သဖြင့် စကားပြောရန်၊ သဘောမတူညီရန် သို့မဟုတ် သာမန်ရွေးချယ်မှုများ ပြုလုပ်ရန် ကြောက်ရွံ့နေရပါသလား?

- Does anyone repeatedly tell you that you are worthless, “crazy”, or that no one will believe or help you?
  သင်သည် အသုံးမကျသူ၊ “ရူးသွပ်သူ” ဖြစ်ကြောင်း သို့မဟုတ် မည်သူကမျှ သင့်ကို မယုံကြည်ဘဲ မကူညီဟု မကြာခဏ ပြောဆိုဖူးပါသလား?

- Has this affected your sleep, concentration, appetite, work, studies, or health?
  ဤအခြေအနေက သင့်အိပ်စက်မှု၊ အာရုံစိုက်မှု၊ အစားအသောက်ပျက်မှု၊ အလုပ်လုပ်နိုင်စွမ်း၊ ပညာသင်ကြားမှု သို့မဟုတ် ကျန်းမာရေးကို ထိခိုက်စေခဲ့ပါသလား?

#### Sexual coercion / လိင်ပိုင်းဆိုင်ရာ အတင်းအကျပ်ပြုမှု

- Has anyone pressured or forced sexual contact after you said no, or when you did not want it?
  သင်ငြင်းဆိုပြီးနောက် သို့မဟုတ် မလိုချင်ဘဲ လိင်ပိုင်းဆိုင်ရာ ဆက်သွယ်မှုကို မည်သူကဖြစ်စေ ဖိအားပေး၍ သို့မဟုတ် အတင်းအကျပ် ပြုစေဖူးပါသလား?

- Has anyone continued sexual activity while ignoring your refusal, or when you were asleep, intoxicated, ill, or unable to consent?
  သင့်ငြင်းဆိုချက်ကို လျစ်လျူရှုခြင်း သို့မဟုတ် သင်အိပ်နေစဉ်၊ မူးယစ်နေစဉ်၊ ဖျားနာနေစဉ် သို့မဟုတ် သဘောတူခွင့် မပေးနိုင်သည့်အချိန်တွင် လိင်ပိုင်းဆိုင်ရာ ဆက်သွယ်မှု ဆက်လက်ပြုလုပ်ဖူးသူ ရှိပါသလား?

- Has anyone hurt you during sex, or demanded sexual acts that frighten or hurt you?
  လိင်ဆက်ဆံစဉ် ထိခိုက်စေဖူးခြင်း သို့မဟုတ် ကြောက်ရွံ့စေနိုင်/နာကျင်စေနိုင်သော လိင်ပိုင်းဆိုင်ရာ လုပ်ရပ်များကို တောင်းဆိုဖူးသူ ရှိပါသလား?

- Has anyone refused contraception/protection, removed it without consent, or interfered with pregnancy choices?
  ကိုယ်ဝန်တားဆီးကိရိယာ/အကာအကွယ်ကို ငြင်းဆိုခြင်း၊ ခွင့်ပြုချက်မရှိဘဲ ဖယ်ရှားခြင်း သို့မဟုတ် ကိုယ်ဝန်နှင့်ပတ်သက်သော ရွေးချယ်ခွင့်ကို ဝင်ရောက်စွက်ဖက်ဖူးသူ ရှိပါသလား?

- Have you been forced to watch sexual acts/images, perform sexual acts for others, or be recorded?
  လိင်ပိုင်းဆိုင်ရာ လုပ်ရပ်များ/ပုံများကို ကြည့်ရန်၊ အခြားသူများရှေ့တွင် လိင်ပိုင်းဆိုင်ရာ လုပ်ဆောင်ရန် သို့မဟုတ် မှတ်တမ်းတင်ခံရန် အတင်းအကျပ် ပြုလုပ်ခံခဲ့ရဖူးပါသလား?

- Do you fear refusing sex because of violence, punishment, or other consequences?
  အကြမ်းဖက်မှု၊ ပြစ်ဒဏ် သို့မဟုတ် အခြားဆိုးကျိုးများကို ကြောက်ရွံ့သဖြင့် လိင်ဆက်ဆံမှုကို ငြင်းဆိုရန် ကြောက်ရွံ့နေရပါသလား?

#### Economic control / ငွေကြေးချုပ်ကိုင်မှု

- Does anyone control all the money or income so you cannot access money for essentials?
  မည်သူကဖြစ်စေ ငွေ သို့မဟုတ် ဝင်ငွေအားလုံးကို ထိန်းချုပ်ထားပြီး မရှိမဖြစ်လိုအပ်ချက်များအတွက် သင် ငွေမသုံးနိုင်အောင် လုပ်ထားပါသလား?

- Has anyone taken your earnings or property, stolen money, or put you/others into debt in your name?
  သင့်ဝင်ငွေ သို့မဟုတ် ပိုင်ဆိုင်မှုကို သိမ်းဆည်းခြင်း၊ ငွေခိုးယူခြင်း သို့မဟုတ် သင့်အမည်ဖြင့် သင့်ကို/အခြားသူများကို ကြွေးမြီတင်စေဖူးသူ ရှိပါသလား?

- Has anyone stopped you working or studying, or sabotaged your job, transport, phone, or childcare so you could not earn?
  အလုပ်လုပ်ရန် သို့မဟုတ် ပညာသင်ကြားရန် တားမြစ်ဖူးခြင်း သို့မဟုတ် ဝင်ငွေမရရှိစေရန် အလုပ်အကိုင်၊ သယ်ယူပို့ဆောင်ရေး၊ ဖုန်း သို့မဟုတ် ကလေးထိန်းစောင့်ရှောက်မှုကို ဖျက်ဆီးဖူးသူ ရှိပါသလား?

- Must you ask permission to buy food, medicine, transport, phone credit, or other essentials?
  အစားအစာ၊ ဆေးဝါး၊ သယ်ယူပို့ဆောင်ရေး၊ ဖုန်းငွေဖြည့်ခြင်း သို့မဟုတ် အခြားမရှိမဖြစ်ပစ္စည်းများ ဝယ်ရန် ခွင့်ပြုချက်တောင်းရပါသလား?

- Has anyone denied money for children, health, or household needs while controlling the household money?
  အိမ်ငွေကို ထိန်းချုပ်ထားပြီး ကလေးများ၊ ကျန်းမာရေး သို့မဟုတ် အိမ်လိုအပ်ချက်များအတွက် ငွေပေးရန် ငြင်းဆိုဖူးသူ ရှိပါသလား?

- Would it be hard for you to leave because you have no independent money, documents, housing, or transport?
  ကိုယ်ပိုင်ငွေ၊ စာရွက်စာတမ်းများ၊ နေအိမ် သို့မဟုတ် သယ်ယူပို့ဆောင်ရေး မရှိသဖြင့် ထွက်ခွာရန် ခက်ခဲမည်ဟု ခံစားရပါသလား?

#### Digital abuse / monitoring / နည်းပညာသုံး အကြမ်းဖက်မှုနှင့် စောင့်ကြည့်မှု

- Does anyone demand your passwords/PINs, or access your phone, email, or social media accounts?
  မည်သူကဖြစ်စေ သင့်စကားဝှက်များ/PIN များကို တောင်းဆိုခြင်း သို့မဟုတ် သင့်ဖုန်း၊ အီးမေးလ် သို့မဟုတ် လူမှုကွန်ရက်အကောင့်များကို ဝင်ရောက်ကြည့်ရှုပါသလား?

- Does anyone check your messages, call logs, photos, or online activity without your consent?
  သင့်မက်ဆေ့ချ်များ၊ ဖုန်းခေါ်ဆိုမှတ်တမ်းများ၊ ဓာတ်ပုံများ သို့မဟုတ် အွန်လိုင်းလုပ်ဆောင်ချက်များကို ခွင့်ပြုချက်မရှိဘဲ စစ်ဆေးဖူးသူ ရှိပါသလား?

- Must you share your live location, or prove where you are, because someone monitors where you go?
  တစ်စုံတစ်ဦးက သင်သွားသည့်နေရာကို စောင့်ကြည့်နေသဖြင့် တည်နေရာကို တိုက်ရုတ် မျှဝေရန် သို့မဟုတ် နေရာကို သက်သေပြရန် လိုအပ်ပါသလား?

- Has anyone installed monitoring/spyware, tracked your device, or changed account/recovery settings without your knowledge?
  စောင့်ကြည့်ဆော့ဖ်ဝဲ တပ်ဆင်ခြင်း၊ သင့်စက်ကို ခြေရာခံခြင်း သို့မဟုတ် သင်မသိဘဲ အကောင့်/ပြန်လည်ရယူရေး ဆက်တင်များကို ပြောင်းလဲဖူးသူ ရှိပါသလား?

- Has anyone threatened to post, or actually posted, your private photos/messages/videos without consent?
  သင့်ကိုယ်ရေးပုံများ/မက်ဆေ့ချ်များ/ဗီဒီယိုများကို တင်မည်ဟု ခြိမ်းခြောက်ဖူးခြင်း သို့မဟုတ် ခွင့်ပြုချက်မရှိဘဲ အမှန်တကယ် တင်ဖူးသူ ရှိပါသလား?

- Has anyone impersonated you online, hacked your accounts, or controlled your phone/SIM/internet access?
  သင့်အမည်ဖြင့် အွန်လိုင်းတွင် အယောင်ဆောင်ခြင်း၊ အကောင့်များကို ဟက်က့်ခြင်း သို့မဟုတ် သင့်ဖုန်း/SIM/အင်တာနက်အသုံးပြုခွင့်ကို ထိန်းချုပ်ဖူးသူ ရှိပါသလား?

#### Coercive control / အတင်းအကျပ် ချုပ်ချယ်မှု

- Does anyone decide who you can see or talk to, where you can go, or what you can wear or do?
  မည်သူနှင့် တွေ့ရမည်/စကားပြောရမည်၊ မည်သည့်နေရာသို့ သွားနိုင်မည်၊ မည်သည်ကို ဝတ်ဆင်ရမည်/ပြုလုပ်ရမည်ကို မည်သူက ဆုံးဖြတ်ပေးပါသလား?

- Have you been isolated from family, friends, services, or community support?
  မိသားစု၊ မိတ်ဆွေများ၊ ဝန်ဆောင်မှုများ သို့မဟုတ် ရပ်ရွာပံ့ပိုးမှုများနှင့် ခွဲခြားထားခံခဲ့ရဖူးပါသလား?

- Must you ask permission for ordinary daily activities, such as leaving home, spending money, or contacting people?
  အိမ်မှထွက်ခွာခြင်း၊ ငွေသုံးခြင်း သို့မဟုတ် လူများနှင့် ဆက်သွယ်ခြင်းကဲ့သို့ သာမန်နေ့စဉ်လုပ်ဆောင်ချက်များအတွက် ခွင့်ပြုချက်တောင်းရပါသလား?

- Does someone punish, anger, threaten, or withdraw essentials when you do not follow rules they set?
  ၎င်းတို့ သတ်မှတ်ထားသော စည်းကမ်းများကို မလိုက်နာပါက ပြစ်ဒဏ်ပေးခြင်း၊ ဒေါသထွက်ခြင်း၊ ခြိမ်းခြောက်ခြင်း သို့မဟုတ် မရှိမဖြစ်ပစ္စည်းများ ရုတ်သိမ်းဖူးသူ ရှိပါသလား?

- Has anyone threatened self-harm/suicide, harm to children, loss of housing/job, or other serious consequences to keep you compliant?
  သင်ကို လက်အောက်ခံဖြစ်စေရန် မိမိကိုယ်ကို ထိခိုက်ရန်/သတ်သေရန်၊ ကလေးများကို ထိခိုက်ရန်၊ နေအိမ်/အလုပ်ဆုံးရှုံးရန် သို့မဟုတ် အခြားပြင်းထန်သော ဆိုးကျိုးများကို ခြိမ်းခြောက်ဖူးသူ ရှိပါသလား?

- Do you feel you cannot safely leave, contact help, or make independent decisions?
  လုံခြုံစွာ ထွက်ခွာရန်၊ အကူအညီဆက်သွယ်ရန် သို့မဟုတ် လွတ်လပ်စွာ ဆုံးဖြတ်ချက်ချရန် မဖြစ်နိုင်ဟု ခံစားရပါသလား?

## Step 3 — Understand

What appears: the assessment card **What I noticed** (ကျွန်ုပ် သတိပြုမိသည်များ), then **What would you like to do now?** (ယခု ဘာလုပ်လိုပါသလဲ?) with 6 choices:
- I want to understand my safety
:   ကိုယ့်ရဲ့ဘေးကင်းရေးအခြေအနေကို နားလည်ချင်ပါတယ်
- I want to know my rights
:   ကိုယ့်အခွင့်အရေးတွေကို သိချင်ပါတယ်
- I want someone to talk to
:   တစ်ယောက်ယောက်နဲ့ စကားပြောချင်ပါတယ်
- I want to make a safety plan
:   ဘေးကင်းရေးအစီအစဉ် ဆွဲချင်ပါတယ်
- I just want to record my experience
:   ကြုံတွေ့ခဲ့ရတာတွေကို မှတ်တမ်းတင်ထားရုံပါပဲ
- I just want someone to listen
:   ရင်ဖွင့်တာကို နားထောင်ပေးမယ့်သူပဲ လိုချင်ပါတယ်

Then the one-at-a-time steps (**Your safest next steps — one at a time** / သင့်အတွက် ပိုမိုဘေးကင်းသော နောက်တစ်ဆင့်များ). Buttons: **Done — next step** (ပြီးပါပြီ — နောက်တစ်ဆင့်သို့) · **Skip for now** (ယခုလောလောဆယ် ကျော်သွားရန်) · **Open this step** (ဤအဆင့်ကို ဖွင့်ရန်) · **Send my case** (ကျွန်ုပ်၏အမှုကို ပို့ရန်).

## Step 4 — Chat + report form

In chat: type or press the mic, each answer has **Hear answer** (အဖြေကို နားထောင်ရန်), thumbs up/down feedback, and **Send this case to support** (ဤအမှုကိစ္စကို ပံ့ပိုးမှုအဖွဲ့သို့ ပို့ရန်).

### Report form fields

Common:
- Category (အမျိုးအစား) + Urgency (အရေးပေါ်အဆင့်: Normal / Urgent)
- When and where (မည်သည့်အချိန်၊ မည်သည့်နေရာ)
- Children involved (ကလေးများ ပါဝင်ခြင်း သို့မဟုတ် ရှိနေခြင်း)
- What happened (ဘာဖြစ်ခဲ့ပါသလဲ) — required, 10+ characters
- How should we contact you (မည်သို့ ဆက်သွယ်ရမည်) — optional
- Consent to send to the support desk (required), share with police (optional), share medical details (optional)

Per type: physical (injuries, medical care, witnesses, weapon, pregnancy, evidence) · sexual (urgent medical, evidence kept, doctor concerns) · emotional (pattern start, threat examples, isolation) · economic (money control, debt in her name, work blocked, essentials denied) · digital (accounts, screenshots, location sharing, image threats, safe device) · coercive (permission rules, isolation, compliance threats). Full table: docs/CASE_FORM_FIELDS.md.

## What the admin sees

1. Log in as `police` / `police1234` → header shows only **Support Desk** (ပံ့ပိုးမှု စားပွဲ).
2. The case appears in the list (auto-refresh 15s): reference like `HS-67F241`, category, urgency, status chip.
3. Open it: her account text and form details, consent marks, message thread.
4. Admin replies: **Message to survivor** (အမျိုးသမီးထံ မက်ဆေ့ချ်) → her status becomes *Needs information*; she answers in **My Case** (ကျွန်ုပ်၏အမှုကိစ္စ) with her access code.
5. **Prepare referral packet** (ညွှန်းပို့ရေး အစီရင်ခံစာ ပြင်ဆင်ရန်) creates the packet: her account, form details, related law excerpts, thread, consent scope.

## Quick checklist for the tester

- [ ] Main page opens; hero quote and buttons visible
- [ ] AI Support → step trail 1-2-3-4 at top
- [ ] Step 1: safety questions answered → Check
- [ ] Step 2: pick one door (try the sample story above)
- [ ] Step 3: assessment card shows categories; What-now choices; steps advance with Done; Send this case opens the form
- [ ] Step 4: chat reply; Hear answer speaks; report form submits → receipt with reference + access code
- [ ] Admin: case visible on the desk; reply; packet
- [ ] My Case: her view with the access code shows status and the admin message

