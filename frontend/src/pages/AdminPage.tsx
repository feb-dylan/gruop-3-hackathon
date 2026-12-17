import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { fetchAdminCases, updateAdminCase, type SupportCase } from '../lib/api'
import { useApp } from '../state'

const STATUSES = ['pending', 'reviewed', 'referred', 'closed'] as const

/**
 * Police/support admin dashboard. Shows ONLY cases a woman explicitly sent
 * from AI Support (consent-gated). Chat transcripts, journals and media are
 * never stored server-side and never appear here.
 */
export function AdminPage() {
  const { t } = useTranslation()
  const { user, authLoading } = useApp()
  const [cases, setCases] = useState<SupportCase[]>([])
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState<SupportCase | null>(null)
  const [note, setNote] = useState('')
  const [status, setStatus] = useState('pending')
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const isAdmin = user?.role === 'admin'

  async function load() {
    setLoading(true)
    setError(false)
    try {
      const rows = await fetchAdminCases(filter)
      setCases(rows)
      if (selected) {
        const fresh = rows.find((c) => c.id === selected.id) ?? null
        setSelected(fresh)
      }
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isAdmin) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, filter])

  function openCase(c: SupportCase) {
    setSelected(c)
    setStatus(c.status)
    setNote(c.admin_note)
    setSaved(false)
  }

  async function saveCase() {
    if (!selected) return
    setSaved(false)
    try {
      const updated = await updateAdminCase(selected.id, { status, admin_note: note })
      setSelected(updated)
      setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setSaved(true)
    } catch {
      setError(true)
    }
  }

  if (authLoading) return <p className="font-bold">{t('help.loading')}</p>

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-extrabold">🛡️ {t('admin.title')}</h1>
        <p className="mt-2 text-lg">{t('admin.loginFirst')}</p>
        <Link
          to="/login"
          className="touch-target mt-4 inline-flex items-center rounded-2xl bg-teal-800 px-6 py-3 font-extrabold text-white hover:bg-teal-900"
        >
          {t('auth.loginBtn')}
        </Link>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-extrabold">🛡️ {t('admin.title')}</h1>
        <p className="mt-2 text-lg font-bold text-red-900" role="alert">
          {t('admin.forbidden')}
        </p>
      </div>
    )
  }

  const counts = {
    total: cases.length,
    urgent: cases.filter((c) => c.urgency === 'urgent').length,
    pending: cases.filter((c) => c.status === 'pending').length,
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">🛡️ {t('admin.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('admin.subtitle')}</p>

      <ul className="mt-4 grid gap-3 sm:grid-cols-3" aria-label={t('admin.title')}>
        <li className="rounded-2xl bg-white p-4 shadow">
          <p className="text-3xl font-extrabold">{counts.total}</p>
          <p className="font-bold">{t('admin.filterAll').replace('…', '')}</p>
        </li>
        <li className="rounded-2xl bg-white p-4 shadow">
          <p className="text-3xl font-extrabold text-red-700">{counts.urgent}</p>
          <p className="font-bold">{t('admin.urgencyUrgent')}</p>
        </li>
        <li className="rounded-2xl bg-white p-4 shadow">
          <p className="text-3xl font-extrabold text-amber-700">{counts.pending}</p>
          <p className="font-bold">{t('admin.statusPending')}</p>
        </li>
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="font-bold" htmlFor="admin-filter">
          {t('admin.filterAll')}
        </label>
        <select
          id="admin-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="touch-target rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
        >
          <option value="">{t('admin.filterAll')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`admin.status${s[0].toUpperCase()}${s.slice(1)}`)}
            </option>
          ))}
        </select>
        {loading && <span className="font-bold">{t('help.loading')}</span>}
        {error && (
          <span className="font-bold text-red-800" role="alert">
            {t('help.error')}
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section aria-label={t('admin.title')}>
          {cases.length === 0 ? (
            <p className="rounded-2xl bg-white p-5 text-lg shadow">{t('admin.noCases')}</p>
          ) : (
            <ul className="space-y-3">
              {cases.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => openCase(c)}
                    aria-pressed={selected?.id === c.id}
                    className={`touch-target block w-full rounded-2xl p-4 text-start shadow ring-2 ${
                      selected?.id === c.id
                        ? 'bg-teal-50 ring-teal-800'
                        : 'bg-white ring-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <span className="flex flex-wrap items-center gap-2 font-bold">
                      #{c.id} · {c.category}
                      {c.urgency === 'urgent' && (
                        <span className="rounded-full bg-red-700 px-2 py-0.5 text-sm text-white">
                          🚨 {t('admin.urgencyUrgent')}
                        </span>
                      )}
                      <span className="rounded-full bg-stone-200 px-2 py-0.5 text-sm">
                        {t(`admin.status${c.status[0].toUpperCase()}${c.status.slice(1)}`, { defaultValue: c.status })}
                      </span>
                    </span>
                    <span className="mt-1 block text-base">{c.summary.slice(0, 140)}</span>
                    <span className="mt-1 block text-sm text-stone-600">
                      {c.created_at} · {c.username ?? t('admin.guest')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label={t('admin.selectCase')} className="rounded-2xl bg-white p-5 shadow">
          {!selected ? (
            <p className="text-lg">{t('admin.selectCase')}</p>
          ) : (
            <>
              <h2 className="text-xl font-extrabold">
                #{selected.id} · {selected.category}
              </h2>
              <p className="mt-2 text-base">
                {t('admin.submittedBy')}: <strong>{selected.username ?? t('admin.guest')}</strong> ·{' '}
                {selected.created_at}
              </p>
              <p className="mt-1 text-base font-bold">
                {t('admin.urgency')}:{' '}
                {selected.urgency === 'urgent' ? t('admin.urgencyUrgent') : t('admin.urgencyNormal')}
              </p>
              {selected.preferred_contact && (
                <p className="mt-1 text-base">
                  {t('admin.preferredContact')}: <strong>{selected.preferred_contact}</strong>
                </p>
              )}
              <p className="mt-3 whitespace-pre-wrap text-lg">{selected.summary}</p>

              <label className="mt-4 block font-bold" htmlFor="case-status">
                {t('admin.statusPending')}/{t('admin.statusReviewed')}/{t('admin.statusReferred')}/
                {t('admin.statusClosed')}
              </label>
              <select
                id="case-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="touch-target mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`admin.status${s[0].toUpperCase()}${s.slice(1)}`)}
                  </option>
                ))}
              </select>

              <label className="mt-3 block font-bold" htmlFor="case-note">
                {t('admin.noteLabel')}
              </label>
              <textarea
                id="case-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              />

              {saved && (
                <p className="mt-3 rounded-xl bg-teal-100 p-3 font-bold text-teal-950" role="status">
                  ✅ {t('admin.saved')}
                </p>
              )}
              <button
                type="button"
                onClick={() => void saveCase()}
                className="touch-target mt-4 rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
              >
                💾 {t('admin.save')}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
