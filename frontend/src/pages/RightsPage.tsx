import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { FaDownload, FaExclamationTriangle } from 'react-icons/fa'

import {
  fetchLegalCategories,
  fetchLegalDocument,
  fetchScenarios,
  searchLegal,
  type LegalDocDetail,
  type LegalDocSummary,
  type Scenario,
} from '../lib/api'

const JURISDICTIONS = [
  { value: '', key: 'rights2.allJurisdictions' },
  { value: 'Myanmar', key: 'rights2.myanmarOnly' },
  { value: 'Global', key: 'rights2.globalOnly' },
] as const

const CATEGORY_CHIPS = [
  { value: '', key: 'rights2.allCategories' },
  { value: 'domestic_violence', key: 'rights2.cat_domestic_violence' },
  { value: 'sexual_violence', key: 'rights2.cat_sexual_violence' },
  { value: 'economic', key: 'rights2.cat_economic' },
  { value: 'digital_abuse', key: 'rights2.cat_digital_abuse' },
  { value: 'rights_equality', key: 'rights2.cat_rights_equality' },
  { value: 'comparative_law', key: 'rights2.cat_comparative_law' },
  { value: 'draft_law', key: 'rights2.cat_draft_law' },
] as const

export function RightsPage() {
  const { t, i18n } = useTranslation()
  const [params] = useSearchParams()
  const isEn = i18n.language === 'en'
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [jurisdiction, setJurisdiction] = useState('')
  const [category, setCategory] = useState(params.get('category') ?? '')
  const [categories, setCategories] = useState<string[]>([])
  const [hits, setHits] = useState<LegalDocSummary[] | null>(null)
  const [details, setDetails] = useState<Record<string, LegalDocDetail>>({})
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetchLegalCategories()
      .then((rows) => setCategories([...new Set(rows.map((r) => r.category))].sort()))
      .catch(() => setCategories([]))
    fetchScenarios()
      .then(setScenarios)
      .catch(() => setScenarios([]))
  }, [])

  async function runSearch(q: string, jur: string, cat: string) {
    setBusy(true)
    setError(false)
    try {
      setHits(await searchLegal(q, jur, cat))
    } catch {
      setError(true)
      setHits(null)
    } finally {
      setBusy(false)
    }
  }

  // Initial search (also when arriving from the Home search bar with ?q=).
  useEffect(() => {
    const initial = params.get('q') ?? ''
    void runSearch(initial, '', params.get('category') ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onSearch(event: FormEvent) {
    event.preventDefault()
    void runSearch(query, jurisdiction, category)
  }

  async function toggleDetail(id: string) {
    if (details[id]) {
      setDetails((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      return
    }
    try {
      const detail = await fetchLegalDocument(id)
      setDetails((prev) => ({ ...prev, [id]: detail }))
    } catch {
      setError(true)
    }
  }

  async function exportDoc(hit: LegalDocSummary) {
    let bodyText = summary(hit)
    if (hit.kind === 'document') {
      try {
        const detail = details[hit.id] ?? (await fetchLegalDocument(hit.id))
        bodyText = body(detail)
      } catch {
        // fall back to the summary already shown
      }
    }
    const today = new Date().toISOString().slice(0, 10)
    const md = `# ${title(hit)}\n\n${hit.jurisdiction}${hit.year ? ` · ${hit.year}` : ''} · ${categoryLabel(hit.category)}\n\n${bodyText}\n\n${t('rights2.source')}: ${hit.source_name}${hit.source_url ? ` — ${hit.source_url}` : ''}\n${today}\n`
    const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${hit.id.replace(/[^a-zA-Z0-9-_]+/g, '_')}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const title = (doc: LegalDocSummary) => (isEn ? doc.title_en : doc.title_my)
  const summary = (doc: LegalDocSummary) => (isEn ? doc.summary_en : doc.summary_my)
  const body = (doc: LegalDocDetail) => (isEn ? doc.body_en : doc.body_my)
  const categoryLabel = (cat: string) => t(`rights2.cat_${cat}`, { defaultValue: cat })

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('rights.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('rights.intro')}</p>

      <p className="mt-4 rounded-xl bg-amber-100 p-3 font-bold text-amber-950" role="note">
        <FaExclamationTriangle aria-hidden="true" />{t('rights.disclaimer')}
      </p>

      <form onSubmit={onSearch} className="mt-4 rounded-2xl bg-white p-4 shadow">
        <label htmlFor="legal-q" className="font-bold">
          {t('rights.searchLabel')}
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            id="legal-q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('rights.searchPlaceholder')}
            className="min-h-[3rem] flex-1 rounded-2xl border-2 border-stone-400 px-4 py-3 text-lg"
          />
          <button
            type="submit"
            disabled={busy}
            className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
          >
            {t('rights.search')}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <label className="flex items-center gap-2 font-bold">
            {t('rights2.jurisdiction')}
            <select
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              className="touch-target rounded-xl border-2 border-stone-400 px-3 py-1 text-base"
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.value} value={j.value}>
                  {t(j.key)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 font-bold">
            {t('rights2.category')}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="touch-target rounded-xl border-2 border-stone-400 px-3 py-1 text-base"
            >
              <option value="">{t('rights2.allCategories')}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('rights2.category')}>
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.value}
              type="button"
              aria-pressed={category === chip.value}
              onClick={() => {
                setCategory(chip.value)
                void runSearch(query, jurisdiction, chip.value)
              }}
              className={`touch-target rounded-full px-4 py-2 font-bold ${
                category === chip.value
                  ? 'bg-teal-800 text-white'
                  : 'bg-stone-100 text-stone-800 ring-2 ring-stone-300 hover:bg-stone-200'
              }`}
            >
              {t(chip.key)}
            </button>
          ))}
        </div>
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
        {(hits ?? []).map((hit) => {
          const detail = details[hit.id]
          return (
            <li key={hit.id} className="rounded-2xl bg-white p-5 shadow">
              <p className="flex flex-wrap items-center gap-2">
                <strong className="text-lg">{title(hit)}</strong>
                {hit.kind === 'knowledge' && (
                  <span className="rounded-full bg-amber-300 px-2 py-0.5 text-sm font-extrabold text-amber-950">
                    {t('rights2.knowledgeBadge')}
                  </span>
                )}
                {hit.demo && (
                  <span className="rounded-full bg-amber-300 px-2 py-0.5 text-sm font-extrabold text-amber-950">
                    {t('rights.demoBadge')}
                  </span>
                )}
                {!hit.demo && !hit.verified && (
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sm font-extrabold text-sky-950">
                    {t('rights2.unverifiedBadge')}
                  </span>
                )}
              </p>
              <p className="mt-1 text-base font-bold text-teal-900">
                {hit.jurisdiction}
                {hit.year ? ` · ${hit.year}` : ''} · {categoryLabel(hit.category)}
              </p>
              <p className="mt-2 text-lg">{summary(hit)}</p>
              {detail && <p className="mt-2 text-lg">{body(detail)}</p>}
              <p className="mt-2 text-base">
                {t('rights2.source')}: {hit.source_name}
                {hit.source_url && (
                  <>
                    {' · '}
                    <a
                      href={hit.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-teal-900 underline"
                    >
                      {hit.source_url}
                    </a>
                  </>
                )}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {hit.kind === 'document' && (
                  <button
                    type="button"
                    onClick={() => void toggleDetail(hit.id)}
                    aria-expanded={Boolean(detail)}
                    className="touch-target rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
                  >
                    {detail ? t('rights2.showLess') : t('rights2.readMore')}
                  </button>
                )}
                <Link
                  to={`/support?ask=${encodeURIComponent(`${t('rights2.askAiPrefix')} ${title(hit)}`)}`}
                  className="touch-target flex items-center rounded-xl bg-teal-800 px-4 py-2 font-bold text-white hover:bg-teal-900"
                >
                  {t('rights2.askAi')}
                </Link>
                <button
                  type="button"
                  onClick={() => void exportDoc(hit)}
                  className="touch-target rounded-xl bg-white px-4 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
                >
                  <FaDownload aria-hidden="true" /> {t('rights2.exportDoc')}
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <section className="mt-10" aria-labelledby="scenarios-heading">
        <h2 id="scenarios-heading" className="text-2xl font-bold">
          {t('rights2.scenariosTitle')}
        </h2>
        <p className="mt-1 text-base">{t('rights2.scenariosIntro')}</p>
        <ul className="mt-4 space-y-3">
          {scenarios.map((s) => (
            <li key={s.id} className="rounded-2xl bg-white p-5 shadow">
              <p className="flex flex-wrap items-center gap-2">
                <strong className="text-lg">{isEn ? s.title_en : s.title_my}</strong>
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-sm font-bold text-rose-900">
                  {t(`indicators.${s.category}`, { defaultValue: s.category })}
                </span>
                <span className="rounded-full bg-amber-300 px-2 py-0.5 text-sm font-extrabold text-amber-950">
                  {t('rights.demoBadge')}
                </span>
              </p>
              <p className="mt-2 text-lg">{isEn ? s.summary_en : s.summary_my}</p>
              <details className="mt-2">
                <summary className="touch-target cursor-pointer font-bold text-teal-900">
                  {t('rights2.readMore')}
                </summary>
                <p className="mt-2 text-lg">{isEn ? s.next_steps_en : s.next_steps_my}</p>
                <p className="mt-2 text-sm text-stone-600">{s.source_name}</p>
              </details>
            </li>
          ))}
        </ul>
      </section>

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
