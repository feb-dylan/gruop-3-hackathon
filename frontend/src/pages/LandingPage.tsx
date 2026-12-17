import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { useApp } from '../state'
import { FaBalanceScale, FaBook, FaCommentDots, FaDoorOpen, FaExclamationTriangle, FaHandPaper, FaLock, FaMobileAlt, FaMoneyBillWave, FaSearch, FaUserSecret } from 'react-icons/fa'

// landing.types key -> Support category code for the deep link (/support?category=…)
const TYPES = [
  { key: 'physical', code: 'physical', icon: <FaHandPaper aria-hidden="true" /> },
  { key: 'emotional', code: 'emotional', icon: <FaCommentDots aria-hidden="true" /> },
  { key: 'sexual', code: 'sexual', icon: <FaExclamationTriangle aria-hidden="true" /> },
  { key: 'economic', code: 'economic', icon: <FaMoneyBillWave aria-hidden="true" /> },
  { key: 'digital', code: 'digital', icon: <FaMobileAlt aria-hidden="true" /> },
  { key: 'control', code: 'coercive_control', icon: <FaLock aria-hidden="true" /> },
] as const

const MODULES = [
  { to: '/support', titleKey: 'dashboard.supportTitle', textKey: 'dashboard.supportText' },
  { to: '/safety-plan', titleKey: 'dashboard.safetyTitle', textKey: 'dashboard.safetyText' },
  { to: '/digital-safety', titleKey: 'dashboard.digitalTitle', textKey: 'dashboard.digitalText' },
  { to: '/rights', titleKey: 'dashboard.rightsTitle', textKey: 'dashboard.rightsText' },
  { to: '/help', titleKey: 'dashboard.helpTitle', textKey: 'dashboard.helpText' },
  { to: '/journal', titleKey: 'dashboard.journalTitle', textKey: 'dashboard.journalText' },
] as const

/**
 * Main page for a woman who may be experiencing abuse. Order is deliberate:
 * reassurance and safe next steps first (above the fold), then the module
 * hub (formerly a separate Dashboard page), education last.
 * Burmese strings need native-speaker review.
 */
export function LandingPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { toggleDiscreet } = useApp()
  const [lawQuery, setLawQuery] = useState('')

  function onLawSearch(event: FormEvent) {
    event.preventDefault()
    void navigate(`/rights?q=${encodeURIComponent(lawQuery.trim())}`)
  }

  return (
    <div>
      <section className="text-center" aria-labelledby="home-title">
        <h1 id="home-title" className="mt-2 text-4xl font-extrabold text-teal-950">
          {t('landing.title')}
        </h1>
        <figure
          className="mx-auto mt-4 max-w-2xl rounded-2xl bg-white px-6 py-5 shadow-sm ring-1 ring-stone-200"
          style={{ borderTop: '4px solid #C73439' }}
        >
          <FaCommentDots aria-hidden="true" className="mx-auto text-2xl" style={{ color: '#C73439' }} />
          <blockquote className="mt-2">
            <p className="text-2xl font-bold leading-relaxed sm:text-3xl" style={{ color: '#C73439' }}>
              {t('landing.heroNotYourFault')}
            </p>
          </blockquote>
        </figure>
        <p className="mx-auto mt-3 max-w-2xl text-lg">{t('landing.heroPrivate')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/support"
            className="touch-target flex items-center rounded-2xl bg-teal-800 px-8 py-4 text-xl font-extrabold text-white hover:bg-teal-900"
          >
            {t('landing.talkNow')}
          </Link>
          <Link
            to="/support"
            className="touch-target flex items-center gap-2 rounded-2xl bg-teal-800 px-8 py-4 text-xl font-extrabold text-white hover:bg-teal-900"
          >
            <FaSearch aria-hidden="true" /> {t('landing.checkSigns')}
          </Link>
        </div>
        <p className="mt-3 text-lg">
          <Link to="/safety-plan" className="font-bold text-teal-900 underline">
            {t('landing.makePlan')}
          </Link>
        </p>
      </section>

      <section
        aria-labelledby="safety-now-title"
        className="mt-8 rounded-2xl border-4 border-red-300 bg-red-50 p-5 shadow"
      >
        <h2 id="safety-now-title" className="text-2xl font-extrabold text-red-900">
          {t('landing.safetyNowTitle')}
        </h2>
        <p className="mt-2 text-lg">{t('landing.safetyNowText')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/help"
            className="touch-target flex items-center rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
          >
            {t('nav.help')} →
          </Link>
          <button
            type="button"
            onClick={toggleDiscreet}
            className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-extrabold text-stone-800 ring-2 ring-stone-400 hover:bg-stone-100"
          >
            <FaUserSecret aria-hidden="true" />{t('nav.discreet')}
          </button>
        </div>
      </section>

      <section aria-label={t('landing.privacyTitle')} className="mt-6">
        <ul className="grid gap-3 text-center sm:grid-cols-3">
          <li className="rounded-2xl bg-white p-4 shadow">
            <span aria-hidden="true" className="text-3xl">
              <FaLock aria-hidden="true" />
            </span>
            <p className="mt-1 text-lg font-bold">{t('landing.privacyNoAccount')}</p>
          </li>
          <li className="rounded-2xl bg-white p-4 shadow">
            <span aria-hidden="true" className="text-3xl">
              <FaBook aria-hidden="true" />
            </span>
            <p className="mt-1 text-lg font-bold">{t('landing.privacyDeviceOnly')}</p>
          </li>
          <li className="rounded-2xl bg-white p-4 shadow">
            <span aria-hidden="true" className="text-3xl">
              <FaDoorOpen aria-hidden="true" />
            </span>
            <p className="mt-1 text-lg font-bold">{t('landing.privacyQuickExit')}</p>
          </li>
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="signs-title">
        <h2 id="signs-title" className="text-2xl font-bold">
          {t('landing.signsTitle')}
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TYPES.map((type) => (
            <li key={type.key}>
              <Link
                to={`/support?category=${type.code}`}
                className="block h-full rounded-2xl bg-white p-4 shadow transition hover:shadow-lg"
              >
                <span aria-hidden="true" className="text-3xl">
                  {type.icon}
                </span>
                <span className="mt-2 block text-lg font-bold">{t(`landing.types.${type.key}`)}</span>
                <span className="mt-1 block font-bold text-teal-800">{t('landing.checkSigns')} →</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="modules-title">
        <h2 id="modules-title" className="text-2xl font-bold">
          {t('dashboard.title')}
        </h2>
        <p className="mt-1 text-lg">{t('dashboard.subtitle')}</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {MODULES.map((card) => (
            <li key={card.to}>
              <Link
                to={card.to}
                className="block h-full rounded-2xl bg-white p-4 shadow transition hover:shadow-lg"
              >
                <h3 className="text-lg font-bold text-teal-900">{t(card.titleKey)}</h3>
                <p className="mt-1 text-base">{t(card.textKey)}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 rounded-2xl bg-white p-6 shadow" aria-labelledby="what-is">
        <h2 id="what-is" className="text-2xl font-bold">
          {t('landing.whatIs')}
        </h2>
        <p className="mt-3 text-lg">{t('landing.whatIsText')}</p>
      </section>

      <section className="mt-8 rounded-2xl bg-white p-6 shadow" aria-labelledby="law-search-title">
        <h2 id="law-search-title" className="text-2xl font-bold">
          <FaBalanceScale aria-hidden="true" />{t('rights.title')}
        </h2>
        <form onSubmit={onLawSearch} className="mt-3 flex gap-2" role="search">
          <label htmlFor="home-law-search" className="sr-only">
            {t('rights.searchLabel')}
          </label>
          <input
            id="home-law-search"
            value={lawQuery}
            onChange={(e) => setLawQuery(e.target.value)}
            placeholder={t('rights2.searchHomePlaceholder')}
            className="min-h-[3rem] flex-1 rounded-2xl border-2 border-stone-400 px-4 py-3 text-lg"
          />
          <button
            type="submit"
            className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
          >
            <FaSearch aria-hidden="true" /> {t('rights.search')}
          </button>
        </form>
      </section>
    </div>
  )
}
