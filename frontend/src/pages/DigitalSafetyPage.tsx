import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { load, save, STORAGE_KEYS } from '../lib/storage'

const QUESTION_KEYS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10'] as const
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
}
const GUIDES = [
  { titleKey: 'digital.locationTitle', textKey: 'digital.locationText', icon: '📍' },
  { titleKey: 'digital.harassTitle', textKey: 'digital.harassText', icon: '🧾' },
  { titleKey: 'digital.imageTitle', textKey: 'digital.imageText', icon: '🖼️' },
  { titleKey: 'digital.passwordTitle', textKey: 'digital.passwordText', icon: '🔑' },
] as const

type Answer = 'yes' | 'no' | 'unsure'
type Answers = Partial<Record<string, Answer>>

export function DigitalSafetyPage() {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState<Answers>(() => load(STORAGE_KEYS.digital, {}))

  useEffect(() => save(STORAGE_KEYS.digital, answers), [answers])

  const answered = QUESTION_KEYS.filter((q) => answers[q]).length
  const done = QUESTION_KEYS.filter((q) => answers[q] === 'yes').length
  const percent = Math.round((done / QUESTION_KEYS.length) * 100)
  const missingTips = QUESTION_KEYS.filter((q) => answers[q] && answers[q] !== 'yes')

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('digital.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('digital.intro')}</p>

      <div className="mt-4 rounded-2xl bg-white p-4 shadow" role="status">
        <p className="font-bold">
          {t('digital.progress')}: {answered}/{QUESTION_KEYS.length} · {percent}% {t('digital.scoreDone')}
        </p>
        <div className="mt-2 h-4 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
          <div className="h-full bg-teal-700" style={{ width: `${percent}%` }} />
        </div>
        <button
          type="button"
          onClick={() => setAnswers({})}
          className="touch-target mt-3 rounded-xl bg-stone-200 px-4 py-2 font-bold hover:bg-stone-300"
        >
          {t('digital.restart')}
        </button>
      </div>

      <ol className="mt-4 space-y-3">
        {QUESTION_KEYS.map((q, idx) => (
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
        ))}
      </ol>

      <section className="mt-6 rounded-2xl bg-white p-5 shadow" aria-labelledby="tips-heading">
        <h2 id="tips-heading" className="text-xl font-bold">
          {t('digital.tipsTitle')}
        </h2>
        {missingTips.length === 0 ? (
          <p className="mt-2 text-lg font-bold text-teal-900">{t('digital.allGood')}</p>
        ) : (
          <ul className="mt-2 list-disc space-y-2 ps-6 text-lg">
            {missingTips.map((q) => (
              <li key={q}>{t(`digital.${TIP_KEYS[q]}`)}</li>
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
    </div>
  )
}
