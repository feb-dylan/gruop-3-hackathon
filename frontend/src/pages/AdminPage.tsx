import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import {
  fetchAdminCase,
  fetchAdminCases,
  fetchAdminHelpers,
  helperReply,
  preparePacket,
  setHelperStatus,
  updateAdminCase,
  type AdminHelper,
  type CaseDetail,
  type SupportCase,
} from '../lib/api'
import { useApp } from '../state'
import { FaCheckCircle, FaDownload, FaExclamationTriangle, FaFileAlt, FaSyncAlt } from 'react-icons/fa'

const STATUSES = ['submitted', 'reviewing', 'needs_info', 'info_provided', 'packet_ready', 'referred', 'closed'] as const

function statusLabelKey(status: string): string {
  return `admin.status${status[0].toUpperCase()}${status.slice(1)}`
}

/**
 * Support Desk for the helper/admin (not police): cases women chose to send,
 * a two-way message thread, and one-click police packet preparation.
 * Chat transcripts, journals and checker answers are never shown here.
 */
export function AdminPage() {
  const { t } = useTranslation()
  const { user, authLoading } = useApp()
  const [cases, setCases] = useState<SupportCase[]>([])
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState<CaseDetail | null>(null)
  const [note, setNote] = useState('')
  const [status, setStatus] = useState('submitted')
  const [replyText, setReplyText] = useState('')
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [helpers, setHelpers] = useState<AdminHelper[]>([])

  const isAdmin = user?.role === 'police'

  async function load() {
    setLoading(true)
    setError(false)
    try {
      setCases(await fetchAdminCases(filter))
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isAdmin) return
    void load()
    // Live desk: new reports arrive while it is open, so re-fetch every 15 s
    // (the API only returns submitted cases; nothing else changes here).
    const timer = window.setInterval(() => void load(), 15_000)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, filter])

  useEffect(() => {
    if (!isAdmin) return
    fetchAdminHelpers()
      .then(setHelpers)
      .catch(() => setHelpers([]))
  }, [isAdmin])

  async function changeHelperStatus(userId: number, status: string) {
    try {
      const updated = await setHelperStatus(userId, status)
      setHelpers((prev) =>
        prev.map((h) => (h.user_id === updated.user_id ? { ...h, ...updated } : h)),
      )
    } catch {
      setError(true)
    }
  }

  async function openCase(c: SupportCase) {
    setSaved(false)
    setReplyText('')
    try {
      const detail = await fetchAdminCase(c.id)
      setSelected(detail)
      setStatus(detail.status)
      setNote(detail.admin_note)
    } catch {
      setError(true)
    }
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

  async function sendReply() {
    if (!selected || !replyText.trim()) return
    try {
      const updated = await helperReply(selected.id, replyText.trim())
      setSelected(updated)
      setStatus(updated.status)
      setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setReplyText('')
    } catch {
      setError(true)
    }
  }

  async function makePacket() {
    if (!selected) return
    setSaved(false)
    try {
      const res = await preparePacket(selected.id)
      setSelected(res.case)
      setStatus(res.case.status)
      setCases((prev) => prev.map((c) => (c.id === res.case.id ? res.case : c)))
    } catch {
      setError(true)
    }
  }

  function downloadPacket() {
    if (!selected?.packet) return
    const url = URL.createObjectURL(new Blob([selected.packet], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `hershield-packet-${selected.ref_code || selected.id}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (authLoading) return <p className="font-bold">{t('help.loading')}</p>

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-extrabold">{t('admin.title')}</h1>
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
        <h1 className="text-2xl font-extrabold">{t('admin.title')}</h1>
        <p className="mt-2 text-lg font-bold text-red-900" role="alert">
          {t('admin.forbidden')}
        </p>
      </div>
    )
  }

  const counts = {
    total: cases.length,
    urgent: cases.filter((c) => c.urgency === 'urgent').length,
    submitted: cases.filter((c) => c.status === 'submitted').length,
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('admin.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('admin.subtitle')}</p>

      <ul className="mt-4 grid gap-3 sm:grid-cols-3" aria-label={t('admin.title')}>
        <li className="rounded-2xl bg-white p-4 shadow">
          <p className="text-3xl font-extrabold">{counts.total}</p>
          <p className="font-bold">{t('admin.filterAll')}</p>
        </li>
        <li className="rounded-2xl bg-white p-4 shadow">
          <p className="text-3xl font-extrabold text-red-700">{counts.urgent}</p>
          <p className="font-bold">{t('admin.urgencyUrgent')}</p>
        </li>
        <li className="rounded-2xl bg-white p-4 shadow">
          <p className="text-3xl font-extrabold text-amber-700">{counts.submitted}</p>
          <p className="font-bold">{t('admin.statusSubmitted')}</p>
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
              {t(statusLabelKey(s))}
            </option>
          ))}
        </select>
        {loading && <span className="font-bold">{t('help.loading')}</span>}
        <button
          type="button"
          onClick={() => void load()}
          className="touch-target rounded-xl bg-stone-200 px-4 py-2 font-bold hover:bg-stone-300"
        >
          <FaSyncAlt aria-hidden="true" /> {t('admin.refresh')}
        </button>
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
                    onClick={() => void openCase(c)}
                    aria-pressed={selected?.id === c.id}
                    className={`touch-target block w-full rounded-2xl p-4 text-start shadow ring-2 ${
                      selected?.id === c.id
                        ? 'bg-teal-50 ring-teal-800'
                        : 'bg-white ring-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <span className="flex flex-wrap items-center gap-2 font-bold">
                      {c.ref_code || `#${c.id}`} · {c.category}
                      {c.urgency === 'urgent' && (
                        <span className="rounded-full bg-red-700 px-2 py-0.5 text-sm text-white">
                          {t('admin.urgencyUrgent')}
                        </span>
                      )}
                      <span className="rounded-full bg-stone-200 px-2 py-0.5 text-sm">
                        {t(statusLabelKey(c.status), { defaultValue: c.status })}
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
                {selected.ref_code || `#${selected.id}`} · {selected.category}
              </h2>
              <p className="mt-2 text-base">
                {t('admin.submittedBy')}: <strong>{selected.username ?? t('admin.guest')}</strong> ·{' '}
                {selected.created_at}
              </p>
              <p className="mt-1 text-base font-bold">
                {t('admin.urgency')}:{' '}
                {selected.urgency === 'urgent' ? t('admin.urgencyUrgent') : t('admin.urgencyNormal')}
              </p>
              <p className="mt-1 text-base">
                {t('admin.consentPolice')}: <strong>{selected.consent_police ? '✓' : '—'}</strong> ·{' '}
                {t('admin.consentMedical')}: <strong>{selected.consent_medical ? '✓' : '—'}</strong>
              </p>
              {selected.preferred_contact && (
                <p className="mt-1 text-base">
                  {t('admin.preferredContact')}: <strong>{selected.preferred_contact}</strong>
                </p>
              )}
              <p className="mt-3 whitespace-pre-wrap text-lg">{selected.summary}</p>

              {Object.entries(selected.details ?? {}).filter(([, v]) => v !== '' && v !== false).length > 0 && (
                <div className="mt-4">
                  <h3 className="font-extrabold">{t('admin.detailsTitle')}</h3>
                  <ul className="mt-1 list-disc space-y-1 ps-6 text-base">
                    {Object.entries(selected.details)
                      .filter(([, v]) => v !== '' && v !== false)
                      .map(([key, value]) => (
                        <li key={key}>
                          {t(`cases.fields.${key}`, { defaultValue: key.replace(/_/g, ' ') })}:{' '}
                          <strong>{value === true ? '✓' : String(value)}</strong>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              <div className="mt-4">
                <h3 className="font-extrabold">{t('admin.threadTitle')}</h3>
                {selected.messages.length === 0 ? (
                  <p className="mt-1 text-base text-stone-600">—</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {selected.messages.map((m) => (
                      <li
                        key={m.id}
                        className={`rounded-xl p-3 text-base ${
                          m.sender === 'helper' ? 'bg-teal-50 ring-1 ring-teal-200' : 'bg-rose-50 ring-1 ring-rose-200'
                        }`}
                      >
                        <strong>
                          {m.sender === 'helper' ? t('admin.fromHelper') : t('admin.fromSurvivor')}
                        </strong>{' '}
                        <span className="text-sm text-stone-500">{m.created_at}</span>
                        <br />
                        {m.body}
                      </li>
                    ))}
                  </ul>
                )}
                <label className="mt-3 block font-bold" htmlFor="helper-reply">
                  {t('admin.replyLabel')}
                </label>
                <textarea
                  id="helper-reply"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                />
                <button
                  type="button"
                  onClick={() => void sendReply()}
                  disabled={!replyText.trim()}
                  className="touch-target mt-2 rounded-xl bg-teal-800 px-5 py-3 font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
                >
                  {t('admin.sendReply')}
                </button>
              </div>

              <div className="mt-5 border-t-2 border-stone-200 pt-4">
                <h3 className="font-extrabold">{t('admin.packetTitle')}</h3>
                {!selected.consent_police && (
                  <p className="mt-1 text-base font-bold text-amber-900" role="alert">
                    <FaExclamationTriangle aria-hidden="true" />{t('admin.consentPolice')}: —
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void makePacket()}
                    className="touch-target rounded-xl bg-teal-800 px-5 py-3 font-extrabold text-white hover:bg-teal-900"
                  >
                    {t('admin.preparePacket')}
                  </button>
                  {selected.packet && (
                    <button
                      type="button"
                      onClick={downloadPacket}
                      className="touch-target rounded-xl bg-white px-5 py-3 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
                    >
                      <FaDownload aria-hidden="true" /> {t('admin.downloadPacket')}
                    </button>
                  )}
                </div>
                {selected.packet && (
                  <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-sm ring-1 ring-stone-200">
                    {selected.packet}
                  </pre>
                )}
              </div>

              <label className="mt-4 block font-bold" htmlFor="case-status">
                {t('admin.statusSubmitted')}/{t('admin.statusReviewing')}/{t('admin.statusNeedsInfo')}/
                {t('admin.statusInfoProvided')}/{t('admin.statusPacketReady')}/
                {t('admin.statusReferred')}/{t('admin.statusClosed')}
              </label>
              <select
                id="case-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="touch-target mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(statusLabelKey(s))}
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
                  <FaCheckCircle aria-hidden="true" /> {t('admin.saved')}
                </p>
              )}
              <button
                type="button"
                onClick={() => void saveCase()}
                className="touch-target mt-4 rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
              >
                {t('admin.save')}
              </button>
            </>
          )}
        </section>
      </div>

      <section className="mt-8" aria-labelledby="helpers-admin-title">
        <h2 id="helpers-admin-title" className="text-2xl font-extrabold">
          {t('admin.helpersTitle')}
        </h2>
        <p className="mt-1 text-base">{t('admin.helpersHint')}</p>
        {helpers.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-white p-5 text-lg shadow">{t('admin.noHelpers')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {helpers.map((h) => (
              <li key={h.user_id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-4 shadow">
                <strong>{h.display_name || h.username}</strong>
                <span className="text-sm text-stone-600">@{h.username}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-sm font-bold ${
                    h.status === 'verified'
                      ? 'bg-teal-100 text-teal-900'
                      : h.status === 'blocked'
                        ? 'bg-red-100 text-red-900'
                        : 'bg-amber-100 text-amber-950'
                  }`}
                >
                  {t(`admin.helperStatus_${h.status}`)}
                </span>
                {h.region && <span className="text-sm">{h.region}</span>}
                {h.letter_name && (
                  <a
                    href={`/api/admin/helpers/${h.user_id}/letter`}
                    target="_blank"
                    rel="noreferrer"
                    className="touch-target rounded-lg bg-amber-100 px-3 py-1 font-bold text-amber-950 hover:bg-amber-200"
                  >
                    <FaFileAlt aria-hidden="true" /> {t('admin.viewLetter')}
                  </a>
                )}
                <div className="ms-auto flex gap-2">
                  {h.status !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => void changeHelperStatus(h.user_id, 'verified')}
                      className="touch-target rounded-lg bg-teal-800 px-3 py-1 font-bold text-white hover:bg-teal-900"
                    >
                      {t('admin.verifyHelper')}
                    </button>
                  )}
                  {h.status !== 'blocked' && (
                    <button
                      type="button"
                      onClick={() => void changeHelperStatus(h.user_id, 'blocked')}
                      className="touch-target rounded-lg bg-red-700 px-3 py-1 font-bold text-white hover:bg-red-800"
                    >
                      {t('admin.blockHelper')}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
