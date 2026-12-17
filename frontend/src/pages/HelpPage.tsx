import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { fetchHelp, type HelpData, type Organisation } from '../lib/api'
import { FaExclamationTriangle } from 'react-icons/fa'

const CATEGORY_FILTERS = [
  { value: 'all', key: 'help.all' },
  { value: 'women_support', key: 'help.womenSupport' },
  { value: 'counselling', key: 'help.counselling' },
  { value: 'medical', key: 'help.medical' },
  { value: 'legal_aid', key: 'help.legalAid' },
] as const

export function HelpPage() {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<HelpData | null>(null)
  const [error, setError] = useState(false)
  const [filter, setFilter] = useState<string>('all')
  const isMy = i18n.language !== 'en'

  useEffect(() => {
    let alive = true
    fetchHelp()
      .then((d) => alive && setData(d))
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [])

  const orgs: Organisation[] = (data?.organisations ?? []).filter(
    (o) => filter === 'all' || o.category === filter,
  )
  const categoryLabel = (category: string): string => {
    switch (category) {
      case 'women_support':
        return t('help.womenSupport')
      case 'counselling':
        return t('help.counselling')
      case 'medical':
        return t('help.medical')
      case 'legal_aid':
        return t('help.legalAid')
      default:
        return category
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('help.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('help.intro')}</p>

      <p className="mt-4 rounded-xl bg-amber-100 p-3 font-bold text-amber-950" role="note">
        <FaExclamationTriangle aria-hidden="true" />{t('help.disclaimer')}
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('help.title')}>
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`touch-target rounded-full px-4 py-2 font-bold ${
              filter === f.value
                ? 'bg-teal-800 text-white'
                : 'bg-white text-stone-800 ring-2 ring-stone-300 hover:bg-stone-100'
            }`}
          >
            {t(f.key)}
          </button>
        ))}
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
          {t('help.error')}
        </p>
      )}
      {!data && !error && <p className="mt-4 font-bold">{t('help.loading')}</p>}

      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {orgs.map((org) => (
          <li key={org.id} className="rounded-2xl bg-white p-5 shadow">
            <p className="flex flex-wrap items-center gap-2">
              <strong className="text-lg">{isMy ? org.name_my : org.name}</strong>
              {org.verified ? (
                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-sm font-extrabold text-teal-900">
                  {t('help.verifiedBadge')}
                </span>
              ) : (
                <span className="rounded-full bg-amber-300 px-2 py-0.5 text-sm font-extrabold text-amber-950">
                  {t('help.demoBadge')}
                </span>
              )}
            </p>
            <p className="mt-1 font-bold text-teal-900">{categoryLabel(org.category)}</p>
            <p className="mt-1 text-base">
              {t('help.region')}: {org.region}
            </p>
            <p className="mt-1 text-base">
              {t('help.phone')}: <span dir="ltr">{org.phone}</span>
            </p>
            <p className="mt-2 text-lg">{org.services}</p>
            {(org.languages || org.availability || org.confidentiality || org.last_verified) && (
              <dl className="mt-2 grid gap-1 text-sm text-stone-700">
                {org.languages && (
                  <div>
                    <dt className="inline font-bold">{t('help.languages')}: </dt>
                    <dd className="inline">{org.languages}</dd>
                  </div>
                )}
                {org.availability && (
                  <div>
                    <dt className="inline font-bold">{t('help.availability')}: </dt>
                    <dd className="inline">{org.availability}</dd>
                  </div>
                )}
                {org.confidentiality && (
                  <div>
                    <dt className="inline font-bold">{t('help.confidentiality')}: </dt>
                    <dd className="inline">{org.confidentiality}</dd>
                  </div>
                )}
                {org.last_verified && (
                  <div>
                    <dt className="inline font-bold">{t('help.lastVerified')}: </dt>
                    <dd className="inline">{org.last_verified}</dd>
                  </div>
                )}
              </dl>
            )}
          </li>
        ))}
      </ul>
      {data && orgs.length === 0 && !error && (
        <p className="mt-4 rounded-2xl bg-white p-5 text-lg shadow">{t('help.empty')}</p>
      )}
    </div>
  )
}
