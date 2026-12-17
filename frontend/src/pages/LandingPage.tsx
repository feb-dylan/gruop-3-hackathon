import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

const TYPE_KEYS = ['physical', 'emotional', 'sexual', 'economic', 'digital', 'control'] as const
const TYPE_ICONS: Record<string, string> = {
  physical: '✋',
  emotional: '💬',
  sexual: '⚠️',
  economic: '💰',
  digital: '📱',
  control: '🔒',
}

export function LandingPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [lawQuery, setLawQuery] = useState('')

  function onLawSearch(event: FormEvent) {
    event.preventDefault()
    void navigate(`/rights?q=${encodeURIComponent(lawQuery.trim())}`)
  }
  return (
    <div>
      <section className="text-center">
        <p aria-hidden="true" className="text-6xl">
          🛡️
        </p>
        <h1 className="mt-2 text-4xl font-extrabold text-teal-950">{t('landing.title')}</h1>
        <p className="mx-auto mt-2 text-xl font-bold text-rose-700">{t('app.tagline')}</p>
        <p className="mx-auto mt-4 max-w-2xl text-lg">{t('landing.intro')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/support"
            className="touch-target flex items-center rounded-2xl bg-rose-700 px-8 py-4 text-xl font-extrabold text-white hover:bg-rose-800"
          >
            {t('landing.getSupport')}
          </Link>
          <Link
            to="/safety-plan"
            className="touch-target flex items-center rounded-2xl bg-teal-800 px-8 py-4 text-xl font-extrabold text-white hover:bg-teal-900"
          >
            {t('landing.makePlan')}
          </Link>
        </div>
        <form onSubmit={onLawSearch} className="mx-auto mt-6 flex max-w-xl gap-2" role="search">
          <label htmlFor="home-law-search" className="sr-only">
            {t('rights.searchLabel')}
          </label>
          <input
            id="home-law-search"
            value={lawQuery}
            onChange={(e) => setLawQuery(e.target.value)}
            placeholder={t('rights2.searchHomePlaceholder')}
            className="min-h-[3rem] flex-1 rounded-2xl border-2 border-stone-400 bg-white px-4 py-3 text-lg"
          />
          <button
            type="submit"
            className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
          >
            🔎 {t('rights.search')}
          </button>
        </form>
      </section>

      <section className="mt-12 rounded-2xl bg-white p-6 shadow" aria-labelledby="what-is">
        <h2 id="what-is" className="text-2xl font-bold">
          {t('landing.whatIs')}
        </h2>
        <p className="mt-3 text-lg">{t('landing.whatIsText')}</p>
        <p className="mt-3 text-lg font-bold text-rose-800">{t('landing.notYourFault')}</p>
      </section>

      <section className="mt-8" aria-labelledby="types-title">
        <h2 id="types-title" className="text-2xl font-bold">
          {t('landing.typesTitle')}
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TYPE_KEYS.map((key) => (
            <li key={key} className="rounded-2xl bg-white p-4 shadow">
              <span aria-hidden="true" className="text-3xl">
                {TYPE_ICONS[key]}
              </span>
              <p className="mt-2 text-lg font-bold">{t(`landing.types.${key}`)}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
