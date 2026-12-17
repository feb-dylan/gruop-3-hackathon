import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useAudioRecorder } from '../hooks/useAudioRecorder'
import {
  ApiError,
  answerLanguage,
  assessQuiz,
  buildSafePlan,
  fetchQuiz,
  fetchScenarioCards,
  safetyCheck,
  sendSupportChat,
  sendFeedback,
  submitCase,
  submitTriage,
  type Assessment,
  type AssessResult,
  type ChatResult,
  type QuizData,
  type SafetyResult,
  type SafeStep,
  type ScenarioCard,
  type TriageResult,
} from '../lib/api'
import { load, STORAGE_KEYS } from '../lib/storage'
import { AssessmentCard } from '../components/AssessmentCard'
import { WhatNow, type WhatNowChoice } from '../components/WhatNow'
import { CATEGORY_CASE_FIELDS, COMMON_CASE_FIELDS } from '../lib/caseForms'
import { fetchSpeechCapabilities, splitForSpeech, synthesizeSpeech, transcribeAudio, unlockAudio } from '../lib/speech'
import { FaCheckCircle, FaCommentDots, FaExclamationTriangle, FaHandPaper, FaHandPointer, FaLock, FaMicrophone, FaMobileAlt, FaMoneyBillWave, FaQuestionCircle, FaRedo, FaShieldAlt, FaStop, FaThumbsDown, FaThumbsUp, FaVolumeUp } from 'react-icons/fa'

interface Message {
  role: 'user' | 'assistant'
  text: string
  result?: ChatResult
}

const CATEGORIES = [
  { code: 'physical', icon: <FaHandPaper aria-hidden="true" />, descKey: 'landing.types.physical' },
  { code: 'emotional', icon: <FaCommentDots aria-hidden="true" />, descKey: 'landing.types.emotional' },
  { code: 'sexual', icon: <FaExclamationTriangle aria-hidden="true" />, descKey: 'landing.types.sexual' },
  { code: 'economic', icon: <FaMoneyBillWave aria-hidden="true" />, descKey: 'landing.types.economic' },
  { code: 'digital', icon: <FaMobileAlt aria-hidden="true" />, descKey: 'landing.types.digital' },
  { code: 'coercive_control', icon: <FaLock aria-hidden="true" />, descKey: 'landing.types.control' },
] as const

const NEXT_STEP_ROUTES: Record<string, { to: string; labelKey: string }> = {
  'safety-plan': { to: '/safety-plan', labelKey: 'nav.safetyPlan' },
  'digital-safety': { to: '/digital-safety', labelKey: 'nav.digitalSafety' },
  journal: { to: '/journal', labelKey: 'nav.journal' },
  rights: { to: '/rights', labelKey: 'nav.rights' },
  help: { to: '/help', labelKey: 'nav.help' },
}

const CHAT_SUGGESTION_LINKS = ['/safety-plan', '/digital-safety', '/journal', '/help'] as const

type Stage = 'safety' | 'doors' | 'story' | 'scenarios' | 'categories' | 'quiz' | 'result' | 'chat'
type AnswerValue = 'yes' | 'no' | 'unsure' | 'skip'

export function SupportPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = answerLanguage(i18n.language)
  const [playingIdx, setPlayingIdx] = useState<number | null>(null)
  const [rated, setRated] = useState<Record<number, 'up' | 'down'>>({})
  const [downIndex, setDownIndex] = useState<number | null>(null)
  const [feedbackComment, setFeedbackComment] = useState('')

  async function rate(index: number, rating: 'up' | 'down', comment = '') {
    const category = messages[index]?.result?.indicators[0] ?? ''
    setRated((prev) => ({ ...prev, [index]: rating }))
    try {
      await sendFeedback(rating, category, comment)
    } catch {
      // feedback is non-critical
    }
    setDownIndex(null)
    setFeedbackComment('')
  }
  const [voiceStatus, setVoiceStatus] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const speakRunRef = useRef(0)
  const speakAbortRef = useRef<AbortController | null>(null)
  const playResolveRef = useRef<(() => void) | null>(null)

  function stopSpeaking() {
    speakRunRef.current += 1
    speakAbortRef.current?.abort()
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
    }
    playResolveRef.current?.()
    playResolveRef.current = null
    setSpeaking(false)
    setPlayingIdx(null)
    setVoiceStatus('')
  }

  function playUrl(url: string): Promise<void> {
    return new Promise((resolve) => {
      const audio = audioRef.current
      if (!audio) {
        resolve()
        return
      }
      playResolveRef.current = resolve
      audio.src = url
      audio.onended = () => {
        playResolveRef.current = null
        resolve()
      }
      audio.onerror = () => {
        playResolveRef.current = null
        resolve()
      }
      void audio.play().catch(() => resolve())
    })
  }

  async function speakReply(text: string, idx: number | null) {
    const run = ++speakRunRef.current
    speakAbortRef.current?.abort()
    const controller = new AbortController()
    speakAbortRef.current = controller
    setSpeaking(true)
    setPlayingIdx(idx)
    setVoiceStatus(t('blind.speaking'))
    try {
      for (const segment of splitForSpeech(text)) {
        if (run !== speakRunRef.current || controller.signal.aborted) break
        let blob: Blob
        try {
          blob = await synthesizeSpeech(segment, lang, controller.signal)
        } catch {
          break
        }
        if (run !== speakRunRef.current) break
        const url = URL.createObjectURL(blob)
        try {
          await playUrl(url)
        } finally {
          URL.revokeObjectURL(url)
        }
      }
    } finally {
      if (run === speakRunRef.current) {
        setSpeaking(false)
        setPlayingIdx(null)
        setVoiceStatus('')
      }
    }
  }

  async function handleRecording(recording: { blob: Blob }) {
    setVoiceStatus(t('blind.processing'))
    try {
      const text = await transcribeAudio(recording.blob, lang)
      if (!text.trim()) {
        setVoiceStatus(t('blind.recErrors.generic'))
        return
      }
      setStage('chat')
      setVoiceStatus(t('blind.heardYou', { text }))
      await send(text)
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'generic'
      setVoiceStatus(
        code === 'voice_unavailable'
          ? t('blind.voiceUnavailable')
          : t('blind.recErrors.generic'),
      )
    }
  }

  const recorder = useAudioRecorder({
    silenceStopMs: 2000,
    onStart: () => {
      stopSpeaking()
      setVoiceStatus(t('blind.listening'))
    },
    onStop: (rec) => void handleRecording(rec),
    onError: (code) =>
      setVoiceStatus(t(`blind.recErrors.${code}`, { defaultValue: t('blind.recErrors.generic') })),
  })

  // Pre-check voice availability for her selected language (warns before recording).
  const [voiceReady, setVoiceReady] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    fetchSpeechCapabilities()
      .then((caps) => {
        if (!alive) return
        setVoiceReady(lang === 'en' ? caps.asr_en && caps.tts_en : caps.asr_my && caps.tts_my)
      })
      .catch(() => alive && setVoiceReady(false))
    return () => {
      alive = false
    }
  }, [lang])

  const [searchParams] = useSearchParams()
  const initialAsk = searchParams.get('ask') ?? ''
  const [stage, setStage] = useState<Stage>(initialAsk ? 'chat' : 'safety')
  // Deep link from Home sign cards (/support?category=digital): after the safety
  // gate, jump straight into that category's questions.
  const [pendingCategory] = useState(() => {
    const c = searchParams.get('category') ?? ''
    return CATEGORIES.some((x) => x.code === c) ? c : ''
  })
  const [quiz, setQuiz] = useState<QuizData | null>(null)
  const [category, setCategory] = useState<string>('')
  const [answers, setAnswers] = useState<AnswerValue[]>([])
  const [assessError, setAssessError] = useState(false)
  const [result, setResult] = useState<AssessResult | null>(null)
  const [safetyAnswers, setSafetyAnswers] = useState<AnswerValue[]>([])
  const [safetyResult, setSafetyResult] = useState<SafetyResult | null>(null)
  const [storyText, setStoryText] = useState('')
  const [cards, setCards] = useState<ScenarioCard[]>([])
  const [selectedCards, setSelectedCards] = useState<string[]>([])
  const [triageCats, setTriageCats] = useState<string[]>([])
  const [followup, setFollowup] = useState<TriageResult['followup']>(null)
  const [followupsDone, setFollowupsDone] = useState(0)
  const [quizIndex, setQuizIndex] = useState(0)
  const stageRef = useRef<HTMLHeadingElement>(null)
  const mountedRef = useRef(false)

  // Where is she in the flow? (UX: one visible trail instead of a maze.)
  const STAGE_STEP: Record<Stage, number> = {
    safety: 1,
    doors: 2,
    story: 2,
    scenarios: 2,
    categories: 2,
    quiz: 2,
    result: 3,
    chat: 4,
  }
  const currentStep = STAGE_STEP[stage]

  // Move focus to the stage heading when the stage changes, so keyboard and
  // screen-reader users are told what just appeared (not on first mount).
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }
    stageRef.current?.focus()
  }, [stage])
  const [safeSteps, setSafeSteps] = useState<(SafeStep & { done: boolean; skipped: boolean })[]>([])
  const [planLoading, setPlanLoading] = useState(false)

  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState(initialAsk)
  const [busy, setBusy] = useState(false)
  const [chatError, setChatError] = useState(false)
  const [showCaseForm, setShowCaseForm] = useState(false)
  const [caseCategory, setCaseCategory] = useState('general')
  const [caseUrgency, setCaseUrgency] = useState('normal')
  const [caseSummary, setCaseSummary] = useState('')
  const [caseContact, setCaseContact] = useState('')
  const [caseConsent, setCaseConsent] = useState(false)
  const [caseReceipt, setCaseReceipt] = useState<{ id: number; ref_code: string; access_code: string } | null>(null)
  const [caseDetails, setCaseDetails] = useState<Record<string, string | boolean>>({})
  const [caseConsentPolice, setCaseConsentPolice] = useState(false)
  const [caseConsentMedical, setCaseConsentMedical] = useState(false)
  const [caseError, setCaseError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchQuiz(lang)
      .then((d) => alive && setQuiz(d))
      .catch(() => alive && setQuiz(null))
    fetchScenarioCards(lang)
      .then((d) => alive && setCards(d.cards))
      .catch(() => alive && setCards([]))
    return () => {
      alive = false
    }
  }, [lang])

  const questions = category && quiz ? (quiz.questions[category] ?? []) : []
  const allAnswered = questions.length > 0 && answers.length === questions.length && answers.every(Boolean)
  const safetyQuestions = quiz?.safety_questions ?? []
  // Short safety essentials (A1 safe now, A5 urgent medical, A6 safe device by
  // original index [0,4,5]) — the low-question hybrid gate. Full A2-A4/A7-A8
  // still apply server-side via 'skip' defaults.
  const ESSENTIAL_INDICES = [0, 4, 5]
  const allSafetyAnswered =
    safetyQuestions.length >= 6 && ESSENTIAL_INDICES.every((i) => Boolean(safetyAnswers[i]))

  function restart() {
    try {
      sessionStorage.removeItem('hershield.supportState.v1')
    } catch {
      // ignore
    }
    setStage('safety')
    setCategory('')
    setAnswers([])
    setResult(null)
    setSafetyAnswers([])
    setSafetyResult(null)
    setStoryText('')
    setSelectedCards([])
    setTriageCats([])
    setFollowup(null)
    setFollowupsDone(0)
    setQuizIndex(0)
    setAssessError(false)
  }

  function goToCategories() {
    if (pendingCategory) {
      setCategory(pendingCategory)
      setAnswers([])
      setQuizIndex(0)
      setStage('quiz')
    } else {
      setStage('doors')
    }
  }

  async function submitSafety() {
    if (!allSafetyAnswered) return
    setAssessError(false)
    try {
      const answers8 = Array.from({ length: 8 }, (_, i) => safetyAnswers[i] ?? 'skip')
      const checked = await safetyCheck(answers8)
      setSafetyResult(checked)
      if (checked.safe_to_continue) goToCategories()
    } catch {
      setAssessError(true)
    }
  }

  async function submitQuiz() {
    // Early stop: one Yes is enough to flag the category — no need to endure all 6.
    if (!allAnswered && !answers.includes('yes')) return
    setAssessError(false)
    try {
      const assessed = await assessQuiz(category, answers, lang)
      setResult(assessed)
      setStage('result')
      rememberResult(assessed.indicators, assessed.next_steps, assessed.assessment)
      void loadSafePlan(assessed.indicators)
    } catch {
      setAssessError(true)
    }
  }

  function checkerSignals() {
    const stored = load<Record<string, string>>(STORAGE_KEYS.digital, {})
    return { password_shared: stored.q7 === 'no', location_forced: stored.q3 === 'no', safe_device: stored.q9 === 'yes' }
  }

  async function applyTriage(res: TriageResult) {
    setTriageCats(res.indicators)
    setResult({ indicators: res.indicators, next_steps: res.next_steps, assessment: res.assessment })
    setFollowup(res.followup)
    setStage('result')
    rememberResult(res.indicators, res.next_steps, res.assessment)
    await loadSafePlan(res.indicators)
  }

  function onWhatNow(choice: WhatNowChoice) {
    switch (choice) {
      case 'safety':
        document.getElementById('safe-steps')?.scrollIntoView({ behavior: 'smooth' })
        return
      case 'rights':
        void navigate(legalRightsLink())
        return
      case 'talk':
        void navigate('/help')
        return
      case 'plan':
        void navigate('/safety-plan')
        return
      case 'record':
        void navigate('/journal')
        return
      case 'listen':
        setStage('chat')
        return
    }
  }

  /** Keep the result screen across navigation within this tab, so tapping a
   *  step's "Open this step" link and coming back resumes the same plan. */
  function rememberResult(indicators: string[], nextSteps: string[], assessment?: Assessment) {
    try {
      sessionStorage.setItem(
        'hershield.supportState.v1',
        JSON.stringify({ indicators, next_steps: nextSteps, assessment }),
      )
    } catch {
      // session persistence unavailable
    }
  }

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('hershield.supportState.v1')
      if (!raw) return
      const saved = JSON.parse(raw) as { indicators?: string[]; next_steps?: string[]; assessment?: Assessment }
      if (!saved.indicators || saved.indicators.length === 0) return
      setResult({
        indicators: saved.indicators,
        next_steps: saved.next_steps ?? [],
        assessment: saved.assessment,
      })
      setTriageCats(saved.indicators)
      setStage('result')
      void loadSafePlan(saved.indicators)
    } catch {
      // ignore corrupted state
    }
    // Restore once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function persistSafeSteps(next: (SafeStep & { done: boolean; skipped: boolean })[], indicators: string[]) {
    try {
      localStorage.setItem(
        'hershield.safeSteps.v1',
        JSON.stringify({
          indicators,
          steps: next.map((s) => ({ id: s.id, done: s.done, skipped: s.skipped })),
        }),
      )
    } catch {
      // storage unavailable: steps still work this visit
    }
  }

  async function loadSafePlan(indicators: string[]) {
    setPlanLoading(true)
    try {
      const res = await buildSafePlan({
        indicators,
        safety_messages: safetyResult?.messages ?? [],
        checker: checkerSignals(),
        language: lang,
      })
      const doneById = new Map<string, { done: boolean; skipped: boolean }>()
      try {
        const raw = localStorage.getItem('hershield.safeSteps.v1')
        if (raw) {
          const parsed = JSON.parse(raw) as {
            steps?: { id: string; done: boolean; skipped: boolean }[]
          }
          // Resume by step id even when the indicator set changed (e.g. after
          // a follow-up question) so her progress is never lost.
          for (const s of parsed.steps ?? []) {
            doneById.set(s.id, { done: !!s.done, skipped: !!s.skipped })
          }
        }
      } catch {
        // ignore corrupted saved state
      }
      setSafeSteps(
        res.steps.map((s) => ({
          ...s,
          done: doneById.get(s.id)?.done ?? false,
          skipped: doneById.get(s.id)?.skipped ?? false,
        })),
      )
    } catch {
      setSafeSteps([])
    } finally {
      setPlanLoading(false)
    }
  }

  function advanceStep(id: string, done: boolean) {
    setSafeSteps((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, done: done || s.done, skipped: !done } : s))
      persistSafeSteps(next, result?.indicators ?? triageCats)
      return next
    })
  }

  function legalRightsLink(): string {
    const primary = result?.indicators[0] ?? triageCats[0] ?? category
    const mapped =
      (
        {
          physical: 'domestic_violence',
          emotional: 'domestic_violence',
          sexual: 'sexual_violence',
          economic: 'economic',
          digital: 'digital_abuse',
          coercive_control: 'domestic_violence',
        } as Record<string, string>
      )[primary] ?? 'domestic_violence'
    return `/rights?category=${mapped}`
  }

  function openCaseFormAndGoChat() {
    openCaseForm()
    setStage('chat')
    window.setTimeout(() => {
      document.getElementById('case-form')?.scrollIntoView({ behavior: 'smooth' })
    }, 80)
  }

  async function submitStory() {
    if (!storyText.trim()) return
    setAssessError(false)
    try {
      await applyTriage(
        await submitTriage({ text: storyText.trim(), checker: checkerSignals(), language: lang }),
      )
    } catch {
      setAssessError(true)
    }
  }

  async function submitScenarios() {
    if (selectedCards.length === 0) return
    setAssessError(false)
    try {
      await applyTriage(
        await submitTriage({
          scenario_ids: selectedCards,
          checker: checkerSignals(),
          language: lang,
        }),
      )
    } catch {
      setAssessError(true)
    }
  }

  async function answerFollowup(value: AnswerValue) {
    if (!followup) return
    const cats =
      value === 'yes' && !triageCats.includes(followup.category)
        ? [...triageCats, followup.category]
        : triageCats
    const doneCount = followupsDone + 1
    setFollowupsDone(doneCount)
    try {
      const res = await submitTriage({
        known_categories: cats,
        checker: checkerSignals(),
        language: lang,
      })
      await applyTriage(res)
      if (doneCount >= 2) setFollowup(null)
    } catch {
      setAssessError(true)
    }
  }

  function openCaseForm() {
    const lastAssistant = [...messages].reverse().find((m) => m.result)
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')
    setCaseCategory(lastAssistant?.result?.indicators[0] ?? 'general')
    setCaseSummary(lastUser?.text ?? '')
    setCaseDetails({})
    setCaseConsentPolice(false)
    setCaseConsentMedical(false)
    setCaseError(null)
    setShowCaseForm(true)
  }

  async function submitCaseForm(event: FormEvent) {
    event.preventDefault()
    if (!caseConsent) {
      setCaseError(t('cases.consentRequired'))
      return
    }
    setCaseError(null)
    try {
      const details = Object.fromEntries(
        Object.entries(caseDetails).filter(([, v]) => v !== '' && v !== false),
      )
      const res = await submitCase({
        category: caseCategory,
        summary: caseSummary.trim(),
        preferred_contact: caseContact.trim(),
        urgency: caseUrgency,
        consent: caseConsent,
        consent_police: caseConsentPolice,
        consent_medical: caseConsentMedical,
        details,
      })
      const receipt = { id: res.id, ref_code: res.ref_code, access_code: res.access_code }
      setCaseReceipt(receipt)
      try {
        const saved = load<{ id: number; ref_code: string; access_code: string }[]>('hershield.myCases', [])
        if (!saved.some((s) => s.id === res.id)) {
          localStorage.setItem('hershield.myCases', JSON.stringify([...saved, receipt]))
        }
      } catch {
        // receipt still shown on screen this visit
      }
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'generic'
      setCaseError(
        code === 'consent_required' ? t('cases.consentRequired') : t('cases.error'),
      )
    }
  }

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    setChatError(false)
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }])
    setDraft('')
    setBusy(true)
    try {
      const chatResult = await sendSupportChat(trimmed, lang)
      setMessages((prev) => [...prev, { role: 'assistant', text: chatResult.reply, result: chatResult }])
    } catch {
      setChatError(true)
    } finally {
      setBusy(false)
    }
  }

  function onChatSubmit(event: FormEvent) {
    event.preventDefault()
    void send(draft)
  }

  const askAnythingButton = (
    <button
      type="button"
      onClick={() => setStage('chat')}
      className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
    >
      {t('supportFlow.askAnything')}
    </button>
  )

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('support.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('support.intro')}</p>

      <nav aria-label={t('supportFlow.stage.label')} className="mt-4">
        <ol className="flex flex-wrap gap-2">
          {[1, 2, 3, 4].map((n) => (
            <li
              key={n}
              aria-current={n === currentStep ? 'step' : undefined}
              className={`rounded-full px-4 py-1 text-base font-bold ${
                n === currentStep
                  ? 'bg-teal-800 text-white'
                  : n < currentStep
                    ? 'bg-teal-100 text-teal-950'
                    : 'bg-stone-100 text-stone-600'
              }`}
            >
              {n}.{' '}
              {n === 1
                ? t('supportFlow.stage.safety')
                : n === 2
                  ? t('supportFlow.stage.tell')
                  : n === 3
                    ? t('supportFlow.stage.understand')
                    : t('supportFlow.stage.next')}
            </li>
          ))}
        </ol>
      </nav>
      <h2 ref={stageRef} tabIndex={-1} className="sr-only">
        {t('supportFlow.stage.current', { step: currentStep })}
      </h2>

      <section
          aria-label={t('blind.voiceMode')}
          className="mt-4 rounded-2xl bg-white p-4 shadow ring-1 ring-stone-200"
        >
          <h2 className="text-lg font-bold">
            {t('blind.voiceMode')} ({lang === 'en' ? 'English' : 'မြန်မာ'})
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={recorder.status === 'recording'}
              disabled={busy || recorder.status === 'requesting' || voiceReady === false}
              onClick={() => {
                if (recorder.status === 'recording') {
                  recorder.stop()
                } else {
                  if (audioRef.current) unlockAudio(audioRef.current)
                  void recorder.start()
                }
              }}
              className={`touch-target inline-flex items-center rounded-xl px-4 py-2 text-base font-bold text-white ${
                recorder.status === 'recording' ? 'bg-red-700 hover:bg-red-800' : 'bg-teal-800 hover:bg-teal-900'
              } disabled:opacity-50`}
            >
              <FaMicrophone aria-hidden="true" /> {recorder.status === 'recording' ? t('blind.stopListening') : t('blind.tapToTalk')}
            </button>
            {speaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="touch-target rounded-xl bg-stone-100 px-4 py-2 text-base font-bold text-teal-950 hover:bg-stone-200"
              >
                <FaStop aria-hidden="true" /> {t('blind.stopSpeaking')}
              </button>
            )}
          </div>
          <p role="status" aria-live="polite" className="mt-2 min-h-[1.75rem] text-base font-bold">
            {voiceStatus}
          </p>
          {voiceReady === false && (
            <p className="mt-1 font-bold text-amber-800">{t('blind.voiceUnavailable')}</p>
          )}
          <audio ref={audioRef} className="sr-only" aria-hidden="true" tabIndex={-1} />
        </section>

      {stage === 'safety' && (
        <section aria-label={t('supportFlow.safetyTitle')} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{t('supportFlow.safetyTitle')}</h2>
            {askAnythingButton}
          </div>
          <p className="mt-2 max-w-3xl text-lg">{t('supportFlow.safetyDesc')}</p>
          <ol className="mt-4 space-y-3">
            {ESSENTIAL_INDICES.map((origIdx, displayIdx) => {
              const question = safetyQuestions[origIdx]
              if (!question) return null
              return (
              <li key={origIdx} className="rounded-2xl bg-white p-4 shadow">
                <p className="text-lg font-bold">
                  {displayIdx + 1}. {question}
                </p>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={question}>
                  {(['yes', 'no', 'unsure', 'skip'] as const).map((value) => (
                    <label
                      key={value}
                      className={`touch-target flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 font-bold ring-2 ${
                        safetyAnswers[origIdx] === value
                          ? 'bg-teal-800 text-white ring-teal-800'
                          : 'bg-white text-stone-800 ring-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`safety-${origIdx}`}
                        value={value}
                        checked={safetyAnswers[origIdx] === value}
                        onChange={() =>
                          setSafetyAnswers((prev) => {
                            const next = [...prev]
                            next[origIdx] = value
                            return next
                          })
                        }
                        className="h-5 w-5"
                      />
                      {value === 'yes'
                        ? t('digital.yes')
                        : value === 'no'
                          ? t('digital.no')
                          : value === 'unsure'
                            ? t('digital.notSure')
                            : t('supportFlow.preferNotToSay')}
                    </label>
                  ))}
                </div>
              </li>
              )
            })}
          </ol>
          {!allSafetyAnswered && (
            <p className="mt-3 font-bold text-amber-900">{t('supportFlow.answerRequired')}</p>
          )}
          {assessError && (
            <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
              {t('support.error')}
            </p>
          )}
          <button
            type="button"
            onClick={() => void submitSafety()}
            disabled={!allSafetyAnswered}
            className="touch-target mt-4 rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
          >
            {t('supportFlow.safetyCheckBtn')}
          </button>

          {safetyResult && !safetyResult.safe_to_continue && (
            <div className="mt-4 rounded-2xl bg-red-50 p-5 shadow ring-2 ring-red-300" role="alert">
              <ul className="list-disc space-y-2 ps-6 text-lg font-bold text-red-950">
                {[...safetyResult.messages, ...safetyResult.notes].map((code) => (
                  <li key={code}>{t(`supportFlow.safetyMsg.${code}`, { defaultValue: code })}</li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void navigate('/help')}
                  className="touch-target rounded-xl bg-teal-800 px-5 py-3 font-extrabold text-white hover:bg-teal-900"
                >
                  {t('nav.help')} →
                </button>
                <button
                  type="button"
                  onClick={() => void navigate('/safety-plan')}
                  className="touch-target rounded-xl bg-teal-800 px-5 py-3 font-extrabold text-white hover:bg-teal-900"
                >
                  {t('nav.safetyPlan')} →
                </button>
                <button
                  type="button"
                  onClick={goToCategories}
                  className="touch-target rounded-xl bg-white px-5 py-3 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
                >
                  {t('supportFlow.safetyContinueAnyway')}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {stage === 'doors' && (
        <section aria-label={t('supportFlow.doorsTitle')} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{t('supportFlow.doorsTitle')}</h2>
            {askAnythingButton}
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            <li>
              <button
                type="button"
                onClick={() => setStage('story')}
                className="h-full w-full rounded-2xl bg-white p-5 text-start shadow transition hover:shadow-lg"
              >
                <span aria-hidden="true" className="text-4xl"><FaCommentDots aria-hidden="true" /></span>
                <span className="mt-2 block text-xl font-bold text-teal-900">{t('supportFlow.doorStory')}</span>
                <span className="mt-1 block text-base">{t('supportFlow.doorStoryDesc')}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setStage('scenarios')}
                className="h-full w-full rounded-2xl bg-white p-5 text-start shadow transition hover:shadow-lg"
              >
                <span aria-hidden="true" className="text-4xl"><FaHandPointer aria-hidden="true" /></span>
                <span className="mt-2 block text-xl font-bold text-teal-900">{t('supportFlow.doorScenarios')}</span>
                <span className="mt-1 block text-base">{t('supportFlow.doorScenariosDesc')}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setStage('categories')}
                className="h-full w-full rounded-2xl bg-white p-5 text-start shadow transition hover:shadow-lg"
              >
                <span aria-hidden="true" className="text-4xl"><FaQuestionCircle aria-hidden="true" /></span>
                <span className="mt-2 block text-xl font-bold text-teal-900">{t('supportFlow.doorQuestions')}</span>
                <span className="mt-1 block text-base">{t('supportFlow.doorQuestionsDesc')}</span>
              </button>
            </li>
          </ul>
        </section>
      )}

      {stage === 'story' && (
        <section aria-label={t('supportFlow.doorStory')} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{t('supportFlow.doorStory')}</h2>
            {askAnythingButton}
          </div>
          <label htmlFor="story-input" className="mt-4 block text-xl font-bold">
            {t('supportFlow.storyHint')}
          </label>
          <textarea
            id="story-input"
            value={storyText}
            onChange={(e) => setStoryText(e.target.value)}
            rows={4}
            className="mt-2 w-full rounded-2xl border-2 border-stone-400 bg-white px-4 py-3 text-lg"
          />
          {assessError && (
            <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
              {t('support.error')}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void submitStory()}
              disabled={!storyText.trim()}
              className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
            >
              {t('supportFlow.storyContinue')} →
            </button>
            <button
              type="button"
              onClick={() => setStage('doors')}
              className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              ← {t('supportFlow.back')}
            </button>
          </div>
        </section>
      )}

      {stage === 'scenarios' && (
        <section aria-label={t('supportFlow.scenariosTitle')} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{t('supportFlow.scenariosTitle')}</h2>
            {askAnythingButton}
          </div>
          <p className="mt-2 text-lg">{t('supportFlow.scenariosHint')}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {cards.map((card) => {
              const selected = selectedCards.includes(card.id)
              return (
                <li key={card.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setSelectedCards((prev) =>
                        selected ? prev.filter((id) => id !== card.id) : [...prev, card.id],
                      )
                    }
                    className={`touch-target flex h-full w-full items-center gap-2 rounded-2xl p-4 text-start text-lg font-bold shadow ring-2 transition ${
                      selected
                        ? 'bg-teal-800 text-white ring-teal-800'
                        : 'bg-white text-stone-900 ring-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    <span aria-hidden="true">{selected ? <FaCheckCircle aria-hidden="true" /> : <FaHandPaper aria-hidden="true" />}</span> {card.text}
                  </button>
                </li>
              )
            })}
          </ul>
          {assessError && (
            <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
              {t('support.error')}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void submitScenarios()}
              disabled={selectedCards.length === 0}
              className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
            >
              {t('supportFlow.scenariosDone')} →
            </button>
            <button
              type="button"
              onClick={() => setStage('doors')}
              className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              ← {t('supportFlow.back')}
            </button>
          </div>
        </section>
      )}

      {stage === 'categories' && (
        <section aria-label={t('supportFlow.chooseCategory')} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">{t('supportFlow.chooseCategory')}</h2>
            {askAnythingButton}
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((c) => (
              <li key={c.code}>
                <button
                  type="button"
                  onClick={() => {
                    setCategory(c.code)
                    setAnswers([])
                    setQuizIndex(0)
                    setStage('quiz')
                  }}
                  className="h-full w-full rounded-2xl bg-white p-5 text-start shadow transition hover:shadow-lg"
                >
                  <span aria-hidden="true" className="text-4xl">
                    {c.icon}
                  </span>
                  <span className="mt-2 block text-xl font-bold text-teal-900">
                    {t(`indicators.${c.code}`)}
                  </span>
                  <span className="mt-1 block text-base">{t(c.descKey)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stage === 'quiz' && (
        <section aria-label={t(`indicators.${category}`)} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{t(`indicators.${category}`, { defaultValue: category })}</h2>
            {askAnythingButton}
          </div>
          <ol className="mt-4 space-y-3">
            {questions[quizIndex] &&
              (() => {
                const question = questions[quizIndex]
                const idx = quizIndex
                return (
              <li key={idx} className="rounded-2xl bg-white p-4 shadow">
                <p className="text-lg font-bold">
                  {idx + 1}. {question}
                </p>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={question}>
                  {(['yes', 'no', 'unsure', 'skip'] as const).map((value) => (
                    <label
                      key={value}
                      className={`touch-target flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 font-bold ring-2 ${
                        answers[idx] === value
                          ? 'bg-teal-800 text-white ring-teal-800'
                          : 'bg-white text-stone-800 ring-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${idx}`}
                        value={value}
                        checked={answers[idx] === value}
                        onChange={() =>
                          setAnswers((prev) => {
                            const next = [...prev]
                            next[idx] = value
                            return next
                          })
                        }
                        className="h-5 w-5"
                      />
                      {value === 'yes'
                        ? t('digital.yes')
                        : value === 'no'
                          ? t('digital.no')
                          : value === 'unsure'
                            ? t('digital.notSure')
                            : t('supportFlow.preferNotToSay')}
                    </label>
                  ))}
                </div>
              </li>
            )
              })()}
          </ol>
          <p className="mt-2 font-bold text-teal-900">
            {t('supportFlow.questionOf', { n: quizIndex + 1, total: questions.length })}
          </p>
          {!answers[quizIndex] && (
            <p className="mt-3 font-bold text-amber-900">{t('supportFlow.answerRequired')}</p>
          )}
          {assessError && (
            <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
              {t('support.error')}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setQuizIndex((i) => Math.max(0, i - 1))}
              disabled={quizIndex === 0}
              className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100 disabled:opacity-50"
            >
              ← {t('supportFlow.back')}
            </button>
            {quizIndex < questions.length - 1 && (
              <button
                type="button"
                onClick={() => setQuizIndex((i) => Math.min(questions.length - 1, i + 1))}
                disabled={!answers[quizIndex]}
                className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
              >
                {t('supportFlow.storyContinue')} →
              </button>
            )}
            <button
              type="button"
              onClick={() => void submitQuiz()}
              disabled={!(allAnswered || answers.includes('yes'))}
              className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
            >
              {t('supportFlow.seeResult')}
            </button>
            <button
              type="button"
              onClick={restart}
              className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              ← {t('supportFlow.back')}
            </button>
          </div>
        </section>
      )}

      {stage === 'result' && result && (
        <section aria-label={t('supportFlow.nextSteps')} className="mt-6 rounded-2xl bg-white p-6 shadow">
          {result.indicators.length > 0 ? (
            result.assessment ? (
              <AssessmentCard assessment={result.assessment} />
            ) : (
              <ul className="mt-2 flex flex-wrap gap-2">
                {result.indicators.map((code) => (
                  <li key={code} className="rounded-full bg-rose-100 px-3 py-1 font-bold text-rose-900">
                    {t(`indicators.${code}`, { defaultValue: code })}
                  </li>
                ))}
              </ul>
            )
          ) : (
            <p className="text-lg">
              {t('supportFlow.resultNone')}
              {result.assessment && <AssessmentCard assessment={result.assessment} />}
            </p>
          )}
          <WhatNow onChoose={onWhatNow} />
          {followup && followupsDone < 2 && (
            <div className="mt-5 rounded-2xl bg-amber-50 p-4 ring-2 ring-amber-300">
              <h3 className="text-lg font-bold">{t('supportFlow.followupTitle')}</h3>
              <p className="mt-1 text-lg font-bold">{followup.question}</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={followup.question}>
                {(['yes', 'no', 'unsure', 'skip'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => void answerFollowup(value)}
                    className="touch-target rounded-xl bg-white px-4 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
                  >
                    {value === 'yes'
                      ? t('digital.yes')
                      : value === 'no'
                        ? t('digital.no')
                        : value === 'unsure'
                          ? t('digital.notSure')
                          : t('supportFlow.preferNotToSay')}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div id="safe-steps" className="mt-5">
            <h2 className="text-xl font-extrabold">{t('supportFlow.safeTitle')}</h2>
            {planLoading && safeSteps.length === 0 && (
              <p className="mt-3 font-bold text-teal-900" role="status">
                {t('supportFlow.preparingSteps')}
              </p>
            )}
            {(() => {
              const currentIndex = safeSteps.findIndex((s) => !s.done && !s.skipped)
              const current = currentIndex >= 0 ? safeSteps[currentIndex] : null
              if (!current) {
                return safeSteps.length > 0 ? (
                  <div className="mt-3 rounded-2xl bg-teal-50 p-5 ring-2 ring-teal-800">
                    <h3 className="text-xl font-extrabold">{t('supportFlow.allDoneTitle')}</h3>
                    <p className="mt-2 text-lg">{t('supportFlow.allDoneText')}</p>
                  </div>
                ) : null
              }
              return (
                <div
                  className={`mt-3 rounded-2xl p-5 ring-2 ${
                    current.id === 'immediate_safety' ? 'bg-red-50 ring-red-300' : 'bg-teal-50 ring-teal-800'
                  }`}
                >
                  <p className="font-bold text-teal-900">
                    {t('supportFlow.stepOf', { n: currentIndex + 1, total: safeSteps.length })}
                  </p>
                  <h3 className="mt-1 text-2xl font-extrabold">{current.title}</h3>
                  <p className="mt-2 text-lg">{current.detail}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {current.action === 'case-form' ? (
                      <button
                        type="button"
                        onClick={openCaseFormAndGoChat}
                        className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
                      >
                        <FaShieldAlt aria-hidden="true" />{t('supportFlow.actionCase')}
                      </button>
                    ) : current.link ? (
                      <Link
                        to={current.id === 'legal_info' ? legalRightsLink() : current.link}
                        className="touch-target flex items-center rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
                      >
                        {t('supportFlow.actionLink')} →
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => advanceStep(current.id, true)}
                      className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
                    >
                      <FaCheckCircle aria-hidden="true" /> {t('supportFlow.doneNext')}
                    </button>
                    <button
                      type="button"
                      onClick={() => advanceStep(current.id, false)}
                      className="touch-target rounded-2xl bg-white px-6 py-3 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
                    >
                      {t('supportFlow.skipStep')}
                    </button>
                  </div>
                </div>
              )
            })()}
            <details className="mt-4">
              <summary className="touch-target cursor-pointer font-bold text-teal-900">
                {t('supportFlow.moreOptions')} ({result.next_steps.length})
              </summary>
              <div className="mt-2 flex flex-wrap gap-2">
                {result.next_steps.map((code) => {
                  const step = NEXT_STEP_ROUTES[code]
                  if (!step) return null
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() =>
                        void navigate(
                          code === 'rights'
                            ? `/rights?category=${
                                (
                                  {
                                    physical: 'domestic_violence',
                                    emotional: 'domestic_violence',
                                    sexual: 'sexual_violence',
                                    economic: 'economic',
                                    digital: 'digital_abuse',
                                    coercive_control: 'domestic_violence',
                                  } as Record<string, string>
                                )[category] ?? 'domestic_violence'
                              }`
                            : step.to,
                        )
                      }
                      className="touch-target rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
                    >
                      {t(step.labelKey)} →
                    </button>
                  )
                })}
              </div>
            </details>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setStage('chat')}
              className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
            >
              {t('supportFlow.continueChat')}
            </button>
            <button
              type="button"
              onClick={openCaseFormAndGoChat}
              className="touch-target rounded-2xl bg-rose-700 px-6 py-3 text-lg font-extrabold text-white hover:bg-rose-800"
            >
              <FaShieldAlt aria-hidden="true" /> {t('supportFlow.actionCase')}
            </button>
            <button
              type="button"
              onClick={restart}
              className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              <FaRedo aria-hidden="true" /> {t('supportFlow.restart')}
            </button>
          </div>
        </section>
      )}

      {stage === 'chat' && (
        <section className="mt-6">
          <div className="rounded-2xl bg-white p-4 shadow">
            <p className="font-bold">{t('support.tryExample')}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDraft(t('support.exampleEn'))}
                className="touch-target rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
              >
                {t('support.useExample')} (EN)
              </button>
              <button
                type="button"
                onClick={() => setDraft(t('support.exampleMy'))}
                className="touch-target rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
              >
                {t('support.useExample')} (MY)
              </button>
              <button
                type="button"
                onClick={restart}
                className="touch-target rounded-xl bg-white px-4 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
              >
                <FaRedo aria-hidden="true" /> {t('supportFlow.restart')}
              </button>
              {result && (
                <button
                  type="button"
                  onClick={() => setStage('result')}
                  className="touch-target rounded-xl bg-stone-200 px-4 py-2 font-bold hover:bg-stone-300"
                >
                  ← {t('supportFlow.backToSteps')}
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-3" aria-label={t('support.title')}>
            {messages.map((msg, i) =>
              msg.role === 'user' ? (
                <div key={i} className="ml-auto max-w-[85%] rounded-2xl bg-teal-800 p-4 text-white">
                  <p className="text-lg">{msg.text}</p>
                </div>
              ) : (
                <div key={i} className="mr-auto max-w-[92%] rounded-2xl bg-white p-4 shadow">
                  <p className="text-lg">{msg.text}</p>
                  {msg.result && msg.result.urgent && (
                    <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
                      {t('support.urgent')}
                    </p>
                  )}
                  {msg.result && msg.result.indicators.length > 0 && (
                    <div className="mt-3">
                      <p className="font-bold">{t('support.indicatorsTitle')}</p>
                      <ul className="mt-1 flex flex-wrap gap-2">
                        {msg.result.indicators.map((code) => (
                          <li key={code} className="rounded-full bg-rose-100 px-3 py-1 font-bold text-rose-900">
                            {t(`indicators.${code}`, { defaultValue: code })}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {msg.result && (
                    <div className="mt-3">
                      <p className="font-bold">{t('support.suggestionsTitle')}</p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {msg.result.suggestions.slice(0, 1).map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => void navigate(CHAT_SUGGESTION_LINKS[0] ?? '/dashboard')}
                            className="touch-target rounded-xl bg-teal-800 px-4 py-2 font-extrabold text-white hover:bg-teal-900"
                          >
                            {suggestion} →
                          </button>
                        ))}
                      </div>
                      {msg.result.suggestions.length > 1 && (
                        <details className="mt-2">
                          <summary className="touch-target cursor-pointer font-bold text-teal-900">
                            {t('supportFlow.moreOptions')}
                          </summary>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {msg.result.suggestions.slice(1).map((suggestion, idx) => (
                              <button
                                key={`${suggestion}-${idx}`}
                                type="button"
                                onClick={() =>
                                  void navigate(CHAT_SUGGESTION_LINKS[idx + 1] ?? '/dashboard')
                                }
                                className="touch-target rounded-xl bg-teal-700 px-3 py-2 font-bold text-white hover:bg-teal-800"
                              >
                                {suggestion} →
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  )}
                  {msg.result && (
                    <button
                      type="button"
                      onClick={() => {
                        if (playingIdx === i) stopSpeaking()
                        else if (msg.result) void speakReply(msg.result.reply, i)
                      }}
                      className="touch-target mt-3 rounded-xl bg-teal-800 px-4 py-2 font-bold text-white hover:bg-teal-900"
                    >
                      {playingIdx === i ? (
                        <>
                          <FaStop aria-hidden="true" /> {t('blind.stopSpeaking')}
                        </>
                      ) : (
                        <>
                          <FaVolumeUp aria-hidden="true" /> {t('support.hearAnswer')}
                        </>
                      )}
                    </button>
                  )}
                  {msg.result && (
                    <div className="mt-2">
                      {rated[i] ? (
                        <p className="text-sm font-bold text-stone-600">
                          {t('feedback.thanks')}
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">{t('feedback.helpful')}</span>
                          <button
                            type="button"
                            aria-label={t('feedback.up')}
                            onClick={() => void rate(i, 'up')}
                            className="touch-target rounded-lg bg-stone-100 px-3 py-1 hover:bg-stone-200"
                          >
                            <FaThumbsUp aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={t('feedback.down')}
                            onClick={() => setDownIndex(i)}
                            className="touch-target rounded-lg bg-stone-100 px-3 py-1 hover:bg-stone-200"
                          >
                            <FaThumbsDown aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      {downIndex === i && (
                        <div className="mt-2 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
                          <label htmlFor={`feedback-${i}`} className="block text-sm font-bold">
                            {t('feedback.comment')}
                          </label>
                          <textarea
                            id={`feedback-${i}`}
                            value={feedbackComment}
                            onChange={(e) => setFeedbackComment(e.target.value)}
                            rows={2}
                            maxLength={300}
                            className="mt-1 w-full rounded-lg border-2 border-stone-300 px-2 py-1 text-base"
                          />
                          <div className="mt-1 flex gap-2">
                            <button
                              type="button"
                              onClick={() => void rate(i, 'down', feedbackComment)}
                              className="touch-target rounded-lg bg-teal-800 px-4 py-1 font-bold text-white hover:bg-teal-900"
                            >
                              {t('feedback.send')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDownIndex(null)
                                setFeedbackComment('')
                              }}
                              className="touch-target rounded-lg bg-white px-4 py-1 font-bold ring-2 ring-stone-300"
                            >
                              {t('profile.cancel')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {msg.result && msg.result.assessment && (
                    <AssessmentCard assessment={msg.result.assessment} />
                  )}
                  {msg.result && i === messages.length - 1 && (
                    <WhatNow onChoose={onWhatNow} />
                  )}
                  {msg.result && msg.result.knowledge && msg.result.knowledge.length > 0 && (
                    <div className="mt-3">
                      <p className="font-bold">{t('support.knowledgeTitle')}</p>
                      <ul className="mt-1 space-y-2">
                        {msg.result.knowledge.map((hit, idx) => (
                          <li key={`${hit.source_file}-${idx}`} className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
                            <p className="text-base font-bold">
                              {hit.source_file} — {hit.heading}
                            </p>
                            <p className="mt-1 text-base">{hit.excerpt}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ),
            )}
            {busy && <p className="font-bold">{t('support.thinking')}</p>}
            {chatError && (
              <p className="rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
                {t('support.error')}
              </p>
            )}
          </div>

          <form onSubmit={onChatSubmit} className="mt-4 flex gap-2">
            <label htmlFor="support-input" className="sr-only">
              {t('support.placeholder')}
            </label>
            <textarea
              id="support-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('support.placeholder')}
              rows={3}
              className="min-h-[3rem] flex-1 rounded-2xl border-2 border-stone-400 bg-white px-4 py-3 text-lg"
            />
            <button
              type="submit"
              disabled={busy}
              onClick={() => {
                if (audioRef.current) unlockAudio(audioRef.current)
              }}
              className="touch-target self-start rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
            >
              {t('support.send')}
            </button>
          </form>

        {(
          <div id="case-form" className="mt-4 rounded-2xl bg-white p-5 shadow">
            {!showCaseForm ? (
              <button
                type="button"
                onClick={openCaseForm}
                className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
              >
                <FaShieldAlt aria-hidden="true" />{t('cases.sendCase')}
              </button>
            ) : caseReceipt ? (
              <div role="status" className="text-lg font-bold text-teal-950">
                <p><FaCheckCircle aria-hidden="true" /> {t('cases.sentOk', { id: caseReceipt.id })}</p>
                <p className="mt-2 text-base">{t('mycase.receiptTitle')}</p>
                <p className="mt-1 rounded-xl bg-teal-50 p-3 font-mono text-base">
                  {caseReceipt.ref_code} · {t('mycase.accessCode')}: {caseReceipt.access_code}
                </p>
                <Link
                  to="/my-case"
                  className="touch-target mt-3 inline-flex items-center rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
                >
                  {t('mycase.openBtn')} →
                </Link>
              </div>
            ) : (
              <form onSubmit={(e) => void submitCaseForm(e)}>
                <h2 className="text-xl font-extrabold"><FaShieldAlt aria-hidden="true" />{t('cases.sendCase')}</h2>
                <p className="mt-1 text-base">{t('cases.sendCaseHint')}</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="font-bold">{t('cases.category')}</span>
                    <select
                      value={caseCategory}
                      onChange={(e) => setCaseCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                    >
                      <option value="general">{t('cases.catGeneral')}</option>
                      {(['physical', 'emotional', 'sexual', 'economic', 'digital', 'coercive_control'] as const).map(
                        (code) => (
                          <option key={code} value={code}>
                            {t(`indicators.${code}`)}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-bold">{t('cases.urgency')}</span>
                    <select
                      value={caseUrgency}
                      onChange={(e) => setCaseUrgency(e.target.value)}
                      className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                    >
                      <option value="normal">{t('cases.urgencyNormal')}</option>
                      <option value="urgent">{t('cases.urgencyUrgent')}</option>
                    </select>
                  </label>
                </div>
                {[...COMMON_CASE_FIELDS, ...(CATEGORY_CASE_FIELDS[caseCategory] ?? [])].map((field) => (
                  <div key={field.key} className="mt-3">
                    {field.type === 'checkbox' ? (
                      <label className="touch-target flex cursor-pointer items-center gap-3 text-lg font-bold">
                        <input
                          type="checkbox"
                          className="h-6 w-6 shrink-0"
                          checked={caseDetails[field.key] === true}
                          onChange={(e) =>
                            setCaseDetails((prev) => ({ ...prev, [field.key]: e.target.checked }))
                          }
                        />
                        {t(field.labelKey)}
                      </label>
                    ) : (
                      <label className="block">
                        <span className="font-bold">{t(field.labelKey)}</span>
                        {field.type === 'textarea' ? (
                          <textarea
                            value={String(caseDetails[field.key] ?? '')}
                            onChange={(e) =>
                              setCaseDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                            rows={3}
                            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                          />
                        ) : field.type === 'select' ? (
                          <select
                            value={String(caseDetails[field.key] ?? '')}
                            onChange={(e) =>
                              setCaseDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                          >
                            <option value="">—</option>
                            {(field.options ?? []).map((o) => (
                              <option key={o.value} value={o.value}>
                                {t(o.labelKey)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            value={String(caseDetails[field.key] ?? '')}
                            onChange={(e) =>
                              setCaseDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                          />
                        )}
                      </label>
                    )}
                  </div>
                ))}
                <label className="mt-3 block">
                  <span className="font-bold">{t('cases.summaryLabel')}</span>
                  <textarea
                    value={caseSummary}
                    onChange={(e) => setCaseSummary(e.target.value)}
                    rows={4}
                    minLength={10}
                    required
                    className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                  />
                </label>
                <label className="mt-3 block">
                  <span className="font-bold">{t('cases.contactLabel')}</span>
                  <input
                    value={caseContact}
                    onChange={(e) => setCaseContact(e.target.value)}
                    className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                  />
                </label>
                <label className="touch-target mt-3 flex cursor-pointer items-center gap-3 text-lg font-bold">
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0"
                    checked={caseConsent}
                    onChange={(e) => setCaseConsent(e.target.checked)}
                  />
                  {t('cases.consentLabel')}
                </label>
                <label className="touch-target mt-2 flex cursor-pointer items-center gap-3 text-lg font-bold">
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0"
                    checked={caseConsentPolice}
                    onChange={(e) => setCaseConsentPolice(e.target.checked)}
                  />
                  {t('cases.consentPolice')}
                </label>
                <label className="touch-target mt-2 flex cursor-pointer items-center gap-3 text-lg font-bold">
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0"
                    checked={caseConsentMedical}
                    onChange={(e) => setCaseConsentMedical(e.target.checked)}
                  />
                  {t('cases.consentMedical')}
                </label>
                {caseError && (
                  <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
                    {caseError}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={!caseConsent || caseSummary.trim().length < 10}
                    className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
                  >
                    <FaShieldAlt aria-hidden="true" />{t('cases.sendCase')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCaseForm(false)}
                    className="touch-target rounded-2xl bg-white px-6 py-3 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
                  >
                    {t('supportFlow.back')}
                  </button>
                </div>
                {(!caseConsent || caseSummary.trim().length < 10) && (
                  <p className="mt-2 text-base font-bold text-amber-900">
                    {!caseConsent ? t('cases.needConsent') : t('cases.needSummary')}
                  </p>
                )}
              </form>
            )}
          </div>
        )}
        </section>
      )}

      <p className="mt-4 rounded-xl bg-amber-100 p-3 text-base font-bold text-amber-950">
        {t('support.disclaimer')}
      </p>
    </div>
  )
}
