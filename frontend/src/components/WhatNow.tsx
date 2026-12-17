import { useTranslation } from 'react-i18next'

export type WhatNowChoice = 'safety' | 'rights' | 'talk' | 'plan' | 'record' | 'listen'

/**
 * "What would you like to do now?" — she decides the next step. No option
 * reports to anyone; nothing happens automatically.
 */
export function WhatNow({ onChoose }: { onChoose: (choice: WhatNowChoice) => void }) {
  const { t } = useTranslation()
  const choices: { code: WhatNowChoice; icon: string }[] = [
    { code: 'safety', icon: '🧭' },
    { code: 'rights', icon: '⚖️' },
    { code: 'talk', icon: '🤝' },
    { code: 'plan', icon: '📋' },
    { code: 'record', icon: '📔' },
    { code: 'listen', icon: '👂' },
  ]

  return (
    <section aria-label={t('whatNow.title')} className="mt-4 rounded-2xl bg-white p-5 shadow">
      <h3 className="text-xl font-extrabold">{t('whatNow.title')}</h3>
      <p className="mt-1 text-base">{t('whatNow.intro')}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {choices.map((choice) => (
          <li key={choice.code}>
            <button
              type="button"
              onClick={() => onChoose(choice.code)}
              className="touch-target h-full w-full rounded-2xl bg-stone-50 p-4 text-start ring-2 ring-stone-200 transition hover:bg-stone-100 hover:ring-teal-700"
            >
              <span aria-hidden="true" className="text-2xl">
                {choice.icon}
              </span>
              <span className="mt-1 block text-lg font-bold text-teal-900">
                {t(`whatNow.${choice.code}`)}
              </span>
              <span className="mt-1 block text-base">{t(`whatNow.${choice.code}Desc`)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
