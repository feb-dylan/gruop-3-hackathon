import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'

import { useAudioRecorder } from '../hooks/useAudioRecorder'
import {
  ApiError,
  answerLanguage,
  assessQuiz,
  fetchQuiz,
  safetyCheck,
  sendSupportChat,
  type AssessResult,
  type ChatResult,
  type QuizData,
  type SafetyResult,
} from '../lib/api'
import { fetchSpeechCapabilities, splitForSpeech, synthesizeSpeech, transcribeAudio, unlockAudio } from '../lib/speech'
import { stopGuideVoice } from '../services/guideVoice'
import { useApp } from '../state'

interface Message {
  role: 'user' | 'assistant'
  text: string
  result?: ChatResult
}

const CATEGORIES = [
  { code: 'physical', icon: '✋', descKey: 'landing.types.physical' },
  { code: 'emotional', icon: '💬', descKey: 'landing.types.emotional' },
  { code: 'sexual', icon: '⚠️', descKey: 'landing.types.sexual' },
  { code: 'economic', icon: '💰', descKey: 'landing.types.economic' },
  { code: 'digital', icon: '📱', descKey: 'landing.types.digital' },
  { code: 'coercive_control', icon: '🔒', descKey: 'landing.types.control' },
] as const

const NEXT_STEP_ROUTES: Record<string, { to: string; labelKey: string }> = {
  'safety-plan': { to: '/safety-plan', labelKey: 'nav.safetyPlan' },
  'digital-safety': { to: '/digital-safety', labelKey: 'nav.digitalSafety' },
  journal: { to: '/journal', labelKey: 'nav.journal' },
  rights: { to: '/rights', labelKey: 'nav.rights' },
  help: { to: '/help', labelKey: 'nav.help' },
}

const CHAT_SUGGESTION_LINKS = ['/safety-plan', '/digital-safety', '/journal', '/help'] as const

type Stage = 'safety' | 'categories' | 'quiz' | 'result' | 'chat'
type AnswerValue = 'yes' | 'no' | 'unsure' | 'skip'

export function SupportPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = answerLanguage(i18n.language)
  const { blindMode, blindLang } = useApp()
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

  async function speakReply(text: string) {
    stopGuideVoice() // answers take over from guidance (MyETSI coordination)
    const run = ++speakRunRef.current
    speakAbortRef.current?.abort()
    const controller = new AbortController()
    speakAbortRef.current = controller
    setSpeaking(true)
    setVoiceStatus(t('blind.speaking'))
    try {
      for (const segment of splitForSpeech(text)) {
        if (run !== speakRunRef.current || controller.signal.aborted) break
        let blob: Blob
        try {
          blob = await synthesizeSpeech(segment, blindLang, controller.signal)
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
        setVoiceStatus('')
      }
    }
  }

  async function handleRecording(recording: { blob: Blob }) {
    setVoiceStatus(t('blind.processing'))
    try {
      const text = await transcribeAudio(recording.blob, blindLang)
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
      stopGuideVoice() // never record over guidance speech
      stopSpeaking()
      setVoiceStatus(t('blind.listening'))
    },
    onStop: (rec) => void handleRecording(rec),
    onError: (code) =>
      setVoiceStatus(t(`blind.recErrors.${code}`, { defaultValue: t('blind.recErrors.generic') })),
  })

  // Pre-check voice availability for her language (MyETSI shows an unavailable
  // notice instead of letting her record into a dead end).
  const [voiceReady, setVoiceReady] = useState<boolean | null>(null)
  useEffect(() => {
    if (!blindMode) return
    let alive = true
    fetchSpeechCapabilities()
      .then((caps) => {
        if (!alive) return
        setVoiceReady(blindLang === 'en' ? caps.asr_en && caps.tts_en : caps.asr_my && caps.tts_my)
      })
      .catch(() => alive && setVoiceReady(false))
    return () => {
      alive = false
    }
  }, [blindMode, blindLang])

  // Spoken guidance pauses the spoken answer, so two voices never overlap.
  useEffect(() => {
    if (!blindMode) return
    const handler = () => stopSpeaking()
    window.addEventListener('hershield:guide-speaking', handler)
    return () => window.removeEventListener('hershield:guide-speaking', handler)
    // stopSpeaking only touches refs/setters, so the first-render closure stays valid.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blindMode])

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

  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState(initialAsk)
  const [busy, setBusy] = useState(false)
  const [chatError, setChatError] = useState(false)

  useEffect(() => {
    let alive = true
    fetchQuiz(lang)
      .then((d) => alive && setQuiz(d))
      .catch(() => alive && setQuiz(null))
    return () => {
      alive = false
    }
  }, [lang])

  const questions = category && quiz ? (quiz.questions[category] ?? []) : []
  const allAnswered = questions.length > 0 && answers.length === questions.length && answers.every(Boolean)
  const safetyQuestions = quiz?.safety_questions ?? []
  const allSafetyAnswered =
    safetyQuestions.length > 0 &&
    safetyAnswers.length === safetyQuestions.length &&
    safetyAnswers.every(Boolean)

  function restart() {
    setStage('safety')
    setCategory('')
    setAnswers([])
    setResult(null)
    setSafetyAnswers([])
    setSafetyResult(null)
    setAssessError(false)
  }

  function goToCategories() {
    if (pendingCategory) {
      setCategory(pendingCategory)
      setAnswers([])
      setStage('quiz')
    } else {
      setStage('categories')
    }
  }

  async function submitSafety() {
    if (!allSafetyAnswered) return
    setAssessError(false)
    try {
      const checked = await safetyCheck(safetyAnswers)
      setSafetyResult(checked)
      if (checked.safe_to_continue) goToCategories()
    } catch {
      setAssessError(true)
    }
  }

  async function submitQuiz() {
    if (!allAnswered) return
    setAssessError(false)
    try {
      const assessed = await assessQuiz(category, answers)
      setResult(assessed)
      setStage('result')
    } catch {
      setAssessError(true)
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
      if (blindMode) void speakReply(chatResult.reply)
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
      className="touch-target rounded-2xl bg-rose-700 px-6 py-3 text-lg font-extrabold text-white hover:bg-rose-800"
    >
      💬 {t('supportFlow.askAnything')}
    </button>
  )

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('support.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('support.intro')}</p>

      {blindMode && (
        <section
          aria-label={t('blind.voiceMode')}
          className="mt-4 rounded-2xl bg-teal-900 p-5 text-white shadow"
        >
          <h2 className="text-xl font-extrabold">
            🎧 {t('blind.voiceMode')} ({blindLang === 'en' ? 'English' : 'မြန်မာ'})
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
              className={`touch-target min-h-[4rem] flex-1 rounded-2xl px-8 py-4 text-2xl font-extrabold text-white ${
                recorder.status === 'recording' ? 'bg-red-700 hover:bg-red-800' : 'bg-rose-700 hover:bg-rose-800'
              } disabled:opacity-50`}
            >
              🎤 {recorder.status === 'recording' ? t('blind.stopListening') : t('blind.tapToTalk')}
            </button>
            {speaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-extrabold text-teal-950 hover:bg-stone-100"
              >
                ⏹ {t('blind.stopSpeaking')}
              </button>
            )}
          </div>
          <p role="status" aria-live="polite" className="mt-2 min-h-[1.75rem] text-lg font-bold">
            {voiceStatus}
          </p>
          {voiceReady === false && (
            <p className="mt-1 font-bold text-amber-200">{t('blind.voiceUnavailable')}</p>
          )}
          <audio ref={audioRef} className="sr-only" aria-hidden="true" tabIndex={-1} />
        </section>
      )}

      {stage === 'safety' && (
        <section aria-label={t('supportFlow.safetyTitle')} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{t('supportFlow.safetyTitle')}</h2>
            {askAnythingButton}
          </div>
          <p className="mt-2 max-w-3xl text-lg">{t('supportFlow.safetyDesc')}</p>
          <ol className="mt-4 space-y-3">
            {safetyQuestions.map((question, idx) => (
              <li key={idx} className="rounded-2xl bg-white p-4 shadow">
                <p className="text-lg font-bold">
                  {idx + 1}. {question}
                </p>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={question}>
                  {(['yes', 'no', 'unsure', 'skip'] as const).map((value) => (
                    <label
                      key={value}
                      className={`touch-target flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 font-bold ring-2 ${
                        safetyAnswers[idx] === value
                          ? 'bg-teal-800 text-white ring-teal-800'
                          : 'bg-white text-stone-800 ring-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`safety-${idx}`}
                        value={value}
                        checked={safetyAnswers[idx] === value}
                        onChange={() =>
                          setSafetyAnswers((prev) => {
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
            ))}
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
                  className="touch-target rounded-xl bg-rose-700 px-5 py-3 font-extrabold text-white hover:bg-rose-800"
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
            {questions.map((question, idx) => (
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
            ))}
          </ol>
          {!allAnswered && (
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
              onClick={() => void submitQuiz()}
              disabled={!allAnswered}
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
            <>
              <p className="text-lg font-bold">{t('supportFlow.resultSome')}</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {result.indicators.map((code) => (
                  <li key={code} className="rounded-full bg-rose-100 px-3 py-1 font-bold text-rose-900">
                    {t(`indicators.${code}`, { defaultValue: code })}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-lg">{t('supportFlow.resultNone')}</p>
          )}
          <h2 className="mt-5 text-xl font-bold">{t('supportFlow.nextSteps')}</h2>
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
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setStage('chat')}
              className="touch-target rounded-2xl bg-rose-700 px-6 py-3 text-lg font-extrabold text-white hover:bg-rose-800"
            >
              💬 {t('supportFlow.continueChat')}
            </button>
            <button
              type="button"
              onClick={restart}
              className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              ↺ {t('supportFlow.restart')}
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
                ↺ {t('supportFlow.restart')}
              </button>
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
                      🚨 {t('support.urgent')}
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
                        {msg.result.suggestions.map((suggestion, idx) => (
                          <button
                            key={`${suggestion}-${idx}`}
                            type="button"
                            onClick={() => void navigate(CHAT_SUGGESTION_LINKS[idx] ?? '/dashboard')}
                            className="touch-target rounded-xl bg-teal-700 px-3 py-2 font-bold text-white hover:bg-teal-800"
                          >
                            {suggestion} →
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {msg.result && msg.result.knowledge && msg.result.knowledge.length > 0 && (
                    <div className="mt-3">
                      <p className="font-bold">📚 {t('support.knowledgeTitle')}</p>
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
              className="touch-target self-start rounded-2xl bg-rose-700 px-6 py-3 text-lg font-extrabold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              {t('support.send')}
            </button>
          </form>
        </section>
      )}

      <p className="mt-4 rounded-xl bg-amber-100 p-3 text-base font-bold text-amber-950">
        {t('support.disclaimer')}
      </p>
    </div>
  )
}
