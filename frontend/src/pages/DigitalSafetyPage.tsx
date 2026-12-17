import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { load, save, STORAGE_KEYS } from '../lib/storage'
import { FaCompass, FaDownload, FaFileInvoice, FaImage, FaKey, FaMapMarkerAlt, FaMobileAlt, FaUserSecret } from 'react-icons/fa'

type Answer = 'yes' | 'no' | 'unsure'
type Answers = Partial<Record<string, Answer>>

interface Snapshot {
  date: string
  percent: number
}

const HISTORY_KEY = 'hershield.digitalHistory.v1'

const GROUPS = [
  { id: 'accounts', icon: <FaKey aria-hidden="true" />, questions: ['q1', 'q2', 'q6', 'q5', 'q8'] },
  { id: 'devices', icon: <FaMobileAlt aria-hidden="true" />, questions: ['q4', 'q7', 'q9', 'q11'] },
  { id: 'location', icon: <FaMapMarkerAlt aria-hidden="true" />, questions: ['q3', 'q12', 'q13'] },
  { id: 'evidence', icon: <FaFileInvoice aria-hidden="true" />, questions: ['q10', 'q14'] },
] as const

const ALL_QUESTIONS = GROUPS.flatMap((g) => [...g.questions])

const TIP_KEYS: Record<string, string> = {
  q1: 'tipPassword',
  q2: 'tip2fa',
  q3: 'tipLocation',
  q4: 'tipLock',
  q5: 'tipSessions',
  q6: 'tipRecovery',
  q7: 'tipShare',
  q8: 'tipPublic',
  q9: 'tipSafeDevice',
  q10: 'tipEvidence',
  q11: 'tipSpyware',
  q12: 'tipLocationApps',
  q13: 'tipFamilySharing',
  q14: 'tipCloudSharing',
}

const TIP_LINKS: Record<string, string> = {
  q1: 'password security',
  q2: 'two-factor authentication',
  q3: 'location sharing privacy',
  q5: 'active sessions logged-in devices',
  q10: 'save evidence threatening messages',
  q11: 'spyware stalkerware monitoring',
  q12: 'location permissions apps',
  q13: 'live location sharing family',
  q14: 'cloud photo sharing privacy',
  q8: 'social media privacy posts',
}

const GUIDES = [
  { titleKey: 'digital.locationTitle', textKey: 'digital.locationText', icon: <FaMapMarkerAlt aria-hidden="true" /> },
  { titleKey: 'digital.appPrivacyTitle', textKey: 'digital.appPrivacyText', icon: <FaCompass aria-hidden="true" /> },
  { titleKey: 'digital.spywareTitle', textKey: 'digital.spywareText', icon: <FaUserSecret aria-hidden="true" /> },
  { titleKey: 'digital.harassTitle', textKey: 'digital.harassText', icon: <FaFileInvoice aria-hidden="true" /> },
  { titleKey: 'digital.imageTitle', textKey: 'digital.imageText', icon: <FaImage aria-hidden="true" /> },
  { titleKey: 'digital.passwordTitle', textKey: 'digital.passwordText', icon: <FaKey aria-hidden="true" /> },
] as const

interface PlanStep {
  textKey: string
  warn?: boolean
  linkTo?: string
}

export function DigitalSafetyPage() {
  const { t, i18n } = useTranslation()
  const [answers, setAnswers] = useState<Answers>(() => load(STORAGE_KEYS.digital, {}))
  const [history, setHistory] = useState<Snapshot[]>(() => load(HISTORY_KEY, []))

  useEffect(() => save(STORAGE_KEYS.digital, answers), [answers])
  useEffect(() => save(HISTORY_KEY, history), [history])

  const answered = ALL_QUESTIONS.filter((q) => answers[q]).length
  const done = ALL_QUESTIONS.filter((q) => answers[q] === 'yes').length
  const percent = Math.round((done / ALL_QUESTIONS.length) * 100)
  const missingTips = ALL_QUESTIONS.filter((q) => answers[q] && answers[q] !== 'yes')

  // Monitoring indicators: someone else knows passwords, or location cannot be
  // controlled. Changing settings on a monitored device can alert the abuser.
  const monitoringLikely = answers.q7 === 'no' || answers.q3 === 'no'

  const plan: PlanStep[] = []
  if (answers.q10 !== 'yes') {
    plan.push({ textKey: 'digital.plan.saveEvidence', linkTo: '/journal' })
  }
  if (monitoringLikely) {
    plan.push({ textKey: 'digital.plan.warnMonitoring', warn: true })
  }
  if (answers.q9 !== 'yes') {
    plan.push({ textKey: 'digital.plan.safeDevice' })
  }
  if (answers.q1 !== 'yes' || answers.q7 !== 'yes' || answers.q2 !== 'yes') {
    plan.push({ textKey: 'digital.plan.passwordsFirst' })
  }
  if (answers.q5 !== 'yes' || answers.q6 !== 'yes') {
    plan.push({ textKey: 'digital.plan.sessionsRecovery' })
  }
  if (answers.q3 !== 'yes' || answers.q12 !== 'yes' || answers.q13 !== 'yes') {
    plan.push({ textKey: 'digital.plan.locationAudit' })
  }
  if (answers.q11 !== 'yes') {
    plan.push({ textKey: 'digital.plan.spywareCheck', warn: true })
  }
  if (answers.q8 !== 'yes' || answers.q14 !== 'yes') {
    plan.push({ textKey: 'digital.plan.sharingReview' })
  }

  function groupPercent(questions: readonly string[]): number {
    const d = questions.filter((q) => answers[q] === 'yes').length
    return Math.round((d / questions.length) * 100)
  }

  function saveSnapshot() {
    const today = new Date().toISOString().slice(0, 10)
    setHistory((prev) => [{ date: today, percent }, ...prev].slice(0, 20))
  }

  function exportChecklist() {
    const lines: string[] = [
      `# ${t('digital.title')}`,
      ``,
      `${t('digital.progress')}: ${percent}% ${t('digital.scoreDone')} (${new Date().toISOString().slice(0, 10)})`,
      ``,
    ]
    for (const group of GROUPS) {
      lines.push(`## ${t(`digital.groups.${group.id}`)} — ${groupPercent(group.questions)}%`)
      for (const q of group.questions) {
        const a = answers[q]
        const label = a === 'yes' ? t('digital.yes') : a === 'no' ? t('digital.no') : a === 'unsure' ? t('digital.notSure') : '—'
        lines.push(`- [${label}] ${t(`digital.questions.${q}`)}`)
        if (a && a !== 'yes') lines.push(`  - ${t(`digital.${TIP_KEYS[q]}`)}`)
      }
      lines.push(``)
    }
    if (plan.length > 0) {
      lines.push(`## ${t('digital.planTitle')}`)
      plan.forEach((step, i) => lines.push(`${i + 1}. ${t(step.textKey)}`))
      lines.push(``)
    }
    lines.push(`${t('digital.exportNote')}`)
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `hershield-digital-safety-${new Date().toISOString().slice(0, 10)}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('digital.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('digital.intro')}</p>

      <div className="mt-4 rounded-2xl bg-white p-4 shadow" role="status">
        <p className="font-bold">
          {t('digital.progress')}: {answered}/{ALL_QUESTIONS.length} · {percent}% {t('digital.scoreDone')}
        </p>
        <div className="mt-2 h-4 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
          <div className="h-full bg-teal-700" style={{ width: `${percent}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="touch-target rounded-xl bg-stone-200 px-4 py-2 font-bold hover:bg-stone-300"
          >
            {t('digital.restart')}
          </button>
          <button
            type="button"
            onClick={saveSnapshot}
            disabled={answered === 0}
            className="touch-target rounded-xl bg-teal-800 px-4 py-2 font-bold text-white hover:bg-teal-900 disabled:opacity-50"
          >
            {t('digital.saveSnapshot')}
          </button>
          <button
            type="button"
            onClick={exportChecklist}
            className="touch-target rounded-xl bg-white px-4 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
          >
            <FaDownload aria-hidden="true" /> {t('rights2.exportDoc')}
          </button>
        </div>
        {history.length > 0 && (
          <div className="mt-3">
            <p className="font-bold">{t('digital.historyTitle')}</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {history.slice(0, 6).map((s, i) => (
                <li key={`${s.date}-${i}`} className="rounded-full bg-teal-100 px-3 py-1 text-sm font-bold text-teal-950">
                  {s.date}: {s.percent}%
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="touch-target mt-2 rounded-lg bg-white px-3 py-1 text-sm font-bold text-red-800 ring-2 ring-red-700 hover:bg-red-50"
            >
              {t('digital.clearHistory')}
            </button>
          </div>
        )}
      </div>

      {GROUPS.map((group) => (
        <section key={group.id} className="mt-6" aria-labelledby={`group-${group.id}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={`group-${group.id}`} className="text-2xl font-bold">
              <span aria-hidden="true">{group.icon} </span>
              {t(`digital.groups.${group.id}`)}
            </h2>
            <span className="font-bold text-teal-900">
              {t(`digital.groups.${group.id}`)}: {groupPercent(group.questions)}%
            </span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
            <div className="h-full bg-teal-700" style={{ width: `${groupPercent(group.questions)}%` }} />
          </div>
          <ol className="mt-3 space-y-3">
            {group.questions.map((q) => {
              const idx = ALL_QUESTIONS.indexOf(q)
              return (
                <li key={q} className="rounded-2xl bg-white p-4 shadow">
                  <p className="text-lg font-bold">
                    {idx + 1}. {t(`digital.questions.${q}`)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t(`digital.questions.${q}`)}>
                    {(['yes', 'no', 'unsure'] as const).map((value) => (
                      <label
                        key={value}
                        className={`touch-target flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 font-bold ring-2 ${
                          answers[q] === value
                            ? 'bg-teal-800 text-white ring-teal-800'
                            : 'bg-white text-stone-800 ring-stone-300 hover:bg-stone-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q}
                          value={value}
                          checked={answers[q] === value}
                          onChange={() => setAnswers((a) => ({ ...a, [q]: value }))}
                          className="h-5 w-5"
                        />
                        {value === 'yes' ? t('digital.yes') : value === 'no' ? t('digital.no') : t('digital.notSure')}
                      </label>
                    ))}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}

      <section className="mt-8 rounded-2xl bg-white p-5 shadow" aria-labelledby="plan-heading">
        <h2 id="plan-heading" className="text-xl font-bold">
          {t('digital.planTitle')}
        </h2>
        {plan.length === 0 ? (
          <p className="mt-2 text-lg font-bold text-teal-900">{t('digital.allGood')}</p>
        ) : (
          <ol className="mt-2 list-decimal space-y-2 ps-6 text-lg">
            {plan.map((step, i) => (
              <li
                key={`${step.textKey}-${i}`}
                className={step.warn ? 'rounded-xl bg-amber-100 p-3 font-bold text-amber-950' : undefined}
              >
                {t(step.textKey)}
                {step.linkTo && (
                  <>
                    {' '}
                    <Link to={step.linkTo} className="font-bold text-teal-900 underline">
                      {t('digital.learnMore')} →
                    </Link>
                  </>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-6 rounded-2xl bg-white p-5 shadow" aria-labelledby="tips-heading">
        <h2 id="tips-heading" className="text-xl font-bold">
          {t('digital.tipsTitle')}
        </h2>
        {missingTips.length === 0 ? (
          <p className="mt-2 text-lg font-bold text-teal-900">{t('digital.allGood')}</p>
        ) : (
          <ul className="mt-2 list-disc space-y-2 ps-6 text-lg">
            {missingTips.map((q) => (
              <li key={q}>
                {t(`digital.${TIP_KEYS[q]}`)}{' '}
                {TIP_LINKS[q] && (
                  <Link
                    to={`/rights?q=${encodeURIComponent(TIP_LINKS[q])}`}
                    className="font-bold text-teal-900 underline"
                  >
                    {t('digital.learnMore')} →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8" aria-labelledby="guides-heading">
        <h2 id="guides-heading" className="text-2xl font-bold">
          {t('digital.guidesTitle')}
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {GUIDES.map((g) => (
            <article key={g.titleKey} className="rounded-2xl bg-white p-5 shadow">
              <h3 className="text-xl font-bold">
                <span aria-hidden="true">{g.icon} </span>
                {t(g.titleKey)}
              </h3>
              <p className="mt-2 text-lg">{t(g.textKey)}</p>
            </article>
          ))}
        </div>
      </section>

      <p className="mt-4 text-base text-stone-600" lang={i18n.language}>
        {t('digital.exportNote')}
      </p>
    </div>
  )
}
