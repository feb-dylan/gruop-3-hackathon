import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { fetchHelpers, type Helper } from '../lib/api'

/**
 * Survivor-facing helper directory: only verified helpers are listed.
 * A helper listens and explains options; she decides. Applying to become a
 * helper happens on the Profile page (with an NGO recommendation letter that
 * the admin reviews before verification).
 */
export function HelperPage() {
  const { t } = useTranslation()
  const [helpers, setHelpers] = useState<Helper[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchHelpers()
      .then(setHelpers)
      .catch(() => setHelpers([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('helper.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('helper.intro')}</p>

      <section className="mt-6" aria-labelledby="helper-list-title">
        <h2 id="helper-list-title" className="text-2xl font-bold">
          {t('helper.listTitle')}
        </h2>
        {loading ? (
          <p className="mt-2 font-bold">{t('help.loading')}</p>
        ) : helpers.length === 0 ? (
          <p className="mt-2 rounded-2xl bg-white p-5 text-lg shadow">{t('helper.empty')}</p>
        ) : (
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {helpers.map((h) => (
              <li key={h.user_id} className="rounded-2xl bg-white p-5 shadow">
                <p className="flex flex-wrap items-center gap-2">
                  <strong className="text-lg">{h.display_name}</strong>
                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-sm font-bold text-teal-900">
                    {t('helper.verified')}
                  </span>
                </p>
                {h.bio && <p className="mt-1 text-base">{h.bio}</p>}
                <p className="mt-1 text-sm text-stone-600">
                  {[h.region && `${t('helper.region')}: ${h.region}`, h.languages && `${t('helper.languages')}: ${h.languages}`]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 rounded-2xl bg-white p-5 shadow" aria-labelledby="helper-apply-title">
        <h2 id="helper-apply-title" className="text-2xl font-bold">
          {t('helper.applyTitle')}
        </h2>
        <p className="mt-1 text-base">{t('helper.applyIntro')}</p>
        <p className="mt-3 text-lg">
          <Link to="/profile" className="font-bold text-teal-900 underline">
            {t('helper.applyOnProfile')} →
          </Link>
        </p>
      </section>
    </div>
  )
}
