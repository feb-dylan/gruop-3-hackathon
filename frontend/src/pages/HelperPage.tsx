import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { applyHelper, fetchHelpers, type Helper } from '../lib/api'
import { useApp } from '../state'

/**
 * Survivor-facing helper directory: only verified helpers are listed.
 * A helper listens and explains options; she decides. Applying is possible
 * for signed-in users and requires admin verification before listing.
 */
export function HelperPage() {
  const { t } = useTranslation()
  const { user } = useApp()
  const [helpers, setHelpers] = useState<Helper[]>([])
  const [loading, setLoading] = useState(true)
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [region, setRegion] = useState('')
  const [languages, setLanguages] = useState('')
  const [applied, setApplied] = useState<string | null>(null)

  useEffect(() => {
    fetchHelpers()
      .then(setHelpers)
      .catch(() => setHelpers([]))
      .finally(() => setLoading(false))
  }, [])

  async function onApply(event: FormEvent) {
    event.preventDefault()
    if (!displayName.trim()) return
    try {
      const res = await applyHelper({
        display_name: displayName.trim(),
        bio: bio.trim(),
        region: region.trim(),
        languages: languages.trim(),
      })
      setApplied(res.status)
      setDisplayName('')
      setBio('')
    } catch {
      setApplied('error')
    }
  }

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
        {!user ? (
          <p className="mt-3 text-lg">
            <Link to="/login" className="font-bold text-teal-900 underline">
              {t('auth.loginBtn')}
            </Link>{' '}
            ·{' '}
            <Link to="/register" className="font-bold text-teal-900 underline">
              {t('auth.registerBtn')}
            </Link>
          </p>
        ) : (
          <form onSubmit={onApply} className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="font-bold">{t('helper.displayName')}</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              />
            </label>
            <label className="block">
              <span className="font-bold">{t('helper.region')}</span>
              <input
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-bold">{t('helper.languages')}</span>
              <input
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                placeholder="Burmese, English"
                className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-bold">{t('helper.bio')}</span>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              />
            </label>
            {applied && (
              <p className="rounded-xl bg-teal-100 p-3 font-bold text-teal-950 sm:col-span-2" role="status">
                {applied === 'pending' ? t('helper.appliedPending') : t('helper.applyError')}
              </p>
            )}
            <button
              type="submit"
              className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 sm:col-span-2"
            >
              {t('helper.applyBtn')}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
