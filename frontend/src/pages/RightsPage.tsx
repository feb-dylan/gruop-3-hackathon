import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { searchLegal, type LegalHit } from '../lib/api'

export function RightsPage() {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<LegalHit[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  async function onSearch(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(false)
    try {
      setHits(await searchLegal(query))
    } catch {
      setError(true)
      setHits(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('rights.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('rights.intro')}</p>

      <p className="mt-4 rounded-xl bg-amber-100 p-3 font-bold text-amber-950" role="note">
        ⚠️ {t('rights.disclaimer')}
      </p>

      <form onSubmit={onSearch} className="mt-4 flex flex-wrap gap-2">
        <label htmlFor="legal-q" className="w-full font-bold">
          {t('rights.searchLabel')}
        </label>
        <input
          id="legal-q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('rights.searchPlaceholder')}
          className="min-h-[3rem] flex-1 rounded-2xl border-2 border-stone-400 bg-white px-4 py-3 text-lg"
        />
        <button
          type="submit"
          disabled={busy || !query.trim()}
          className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
        >
          {t('rights.search')}
        </button>
      </form>

      {busy && <p className="mt-4 font-bold">{t('support.thinking')}</p>}
      {error && (
        <p className="mt-4 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
          {t('support.error')}
        </p>
      )}
      {hits !== null && !busy && hits.length === 0 && !error && (
        <p className="mt-4 text-lg">{t('rights.noResults')}</p>
      )}

      <ul className="mt-4 space-y-3">
        {(hits ?? []).map((hit, i) => (
          <li key={i} className="rounded-2xl bg-white p-5 shadow">
            <p className="flex flex-wrap items-center gap-2 font-bold">
              {hit.source}
              {hit.demo && (
                <span className="rounded-full bg-amber-300 px-2 py-0.5 text-sm font-extrabold text-amber-950">
                  {t('rights.demoBadge')}
                </span>
              )}
            </p>
            <p className="mt-2 text-lg">{hit.excerpt}</p>
          </li>
        ))}
      </ul>

      <section className="mt-8" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-2xl font-bold">
          {t('rights.faqsTitle')}
        </h2>
        <div className="mt-3 space-y-3">
          {[1, 2, 3].map((n) => (
            <article key={n} className="rounded-2xl bg-white p-5 shadow">
              <h3 className="text-lg font-bold">{t(`rights.faq${n}q`)}</h3>
              <p className="mt-1 text-lg">{t(`rights.faq${n}a`)}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
