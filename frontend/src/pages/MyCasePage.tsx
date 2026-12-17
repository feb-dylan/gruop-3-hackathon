import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import {
  fetchCaseByAccess,
  fetchMyCases,
  replyToCase,
  type CaseDetail,
} from '../lib/api'
import { useApp } from '../state'
import { FaKey, FaShieldAlt } from 'react-icons/fa'

interface Receipt {
  id: number
  ref_code: string
  access_code: string
}

function loadReceipts(): Receipt[] {
  try {
    const raw = window.localStorage.getItem('hershield.myCases')
    return raw ? (JSON.parse(raw) as Receipt[]) : []
  } catch {
    return []
  }
}

function statusLabelKey(status: string): string {
  return `admin.status${status[0].toUpperCase()}${status.slice(1)}`
}

/**
 * Survivor's view of her own case(s): status timeline, helper messages,
 * safe replies, and the police packet when the helper prepared one.
 * Access via login (own cases) or saved receipt / manual code entry.
 */
export function MyCasePage() {
  const { t } = useTranslation()
  const { user } = useApp()
  const [mine, setMine] = useState<CaseDetail[]>([])
  const [receipts] = useState<Receipt[]>(() => loadReceipts())
  const [selected, setSelected] = useState<CaseDetail | null>(null)
  const [selectedAccess, setSelectedAccess] = useState<string | undefined>(undefined)
  const [caseIdInput, setCaseIdInput] = useState('')
  const [accessInput, setAccessInput] = useState('')
  const [replyText, setReplyText] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!user) return
    fetchMyCases()
      .then(setMine)
      .catch(() => setMine([]))
  }, [user])

  async function openById(id: number, access?: string) {
    setError(false)
    try {
      const detail = access ? await fetchCaseByAccess(id, access) : await fetchCaseByAccess(id, '')
      setSelected(detail)
      setSelectedAccess(access)
    } catch {
      // Logged-in owners can open via the mine list (session cookie path below).
      try {
        const detail = await fetchMyCases()
        const found = detail.find((c) => c.id === id) ?? null
        if (found) {
          setSelected(found)
          setSelectedAccess(undefined)
        } else {
          setError(true)
        }
      } catch {
        setError(true)
      }
    }
  }

  async function openMine(c: CaseDetail) {
    setError(false)
    try {
      const receipt = receipts.find((r) => r.id === c.id)
      const detail = receipt ? await fetchCaseByAccess(c.id, receipt.access_code) : c
      setSelected(detail)
      setSelectedAccess(receipt?.access_code)
    } catch {
      setSelected(c)
      setSelectedAccess(undefined)
    }
  }

  function onOpenByCode(event: FormEvent) {
    event.preventDefault()
    const id = Number(caseIdInput.trim())
    if (Number.isInteger(id) && id > 0) void openById(id, accessInput.trim() || undefined)
  }

  async function sendReply() {
    if (!selected || !replyText.trim()) return
    setError(false)
    try {
      const updated = await replyToCase(selected.id, replyText.trim(), selectedAccess)
      setSelected(updated)
      setReplyText('')
      if (user) {
        const rows = await fetchMyCases().catch(() => null)
        if (rows) setMine(rows)
      }
    } catch {
      setError(true)
    }
  }

  const detailEntries = selected
    ? Object.entries(selected.details ?? {}).filter(([, v]) => v !== '' && v !== false)
    : []

  return (
    <div>
      <h1 className="text-3xl font-extrabold"><FaShieldAlt aria-hidden="true" />{t('mycase.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('mycase.intro')}</p>

      {user && (
        <section className="mt-6" aria-label={t('mycase.title')}>
          <h2 className="text-xl font-bold">
            {t('mycase.savedReceipts')} ({mine.length})
          </h2>
          {mine.length === 0 ? (
            <p className="mt-2 text-lg">{t('mycase.noCases')}</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {mine.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => void openMine(c)}
                    aria-pressed={selected?.id === c.id}
                    className="touch-target block w-full rounded-2xl bg-white p-4 text-start shadow ring-2 ring-stone-200 hover:bg-stone-50"
                  >
                    <span className="font-bold">
                      {c.ref_code || `#${c.id}`} · {c.category} ·{' '}
                      {t(statusLabelKey(c.status), { defaultValue: c.status })}
                    </span>
                    <span className="mt-1 block text-base">{c.summary.slice(0, 140)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-6 rounded-2xl bg-white p-5 shadow" aria-label={t('mycase.openBtn')}>
        <h2 className="text-xl font-extrabold">
          {t('mycase.savedReceipts')} ({receipts.length})
        </h2>
        {receipts.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {receipts.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => void openById(r.id, r.access_code)}
                  className="touch-target rounded-full bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
                >
                  {r.ref_code} (#{r.id})
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={onOpenByCode} className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="font-bold">{t('mycase.caseId')}</span>
            <input
              value={caseIdInput}
              onChange={(e) => setCaseIdInput(e.target.value)}
              inputMode="numeric"
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <label className="block">
            <span className="font-bold">{t('mycase.accessCode')}</span>
            <input
              value={accessInput}
              onChange={(e) => setAccessInput(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <button
            type="submit"
            className="touch-target self-end rounded-2xl bg-teal-800 px-6 py-3 font-extrabold text-white hover:bg-teal-900"
          >
            <FaKey aria-hidden="true" /> {t('mycase.openBtn')}
          </button>
        </form>
        {error && (
          <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
            {t('cases.error')}
          </p>
        )}
        {!user && (
          <p className="mt-3 text-base">
            <Link to="/login" className="font-bold text-teal-900 underline">
              {t('auth.loginBtn')}
            </Link>{' '}
            ·{' '}
            <Link to="/register" className="font-bold text-teal-900 underline">
              {t('auth.registerBtn')}
            </Link>
          </p>
        )}
      </section>

      {selected && (
        <section className="mt-6 rounded-2xl bg-white p-5 shadow" aria-label={t('mycase.title')}>
          <h2 className="text-2xl font-extrabold">
            {selected.ref_code || `#${selected.id}`} · {selected.category}
          </h2>
          <p className="mt-1 text-lg font-bold text-teal-900">
            {t(statusLabelKey(selected.status), { defaultValue: selected.status })} · {selected.created_at}
          </p>
          <p className="mt-1 text-base">
            {t('admin.consentPolice')}: <strong>{selected.consent_police ? '✓' : '—'}</strong> ·{' '}
            {t('admin.consentMedical')}: <strong>{selected.consent_medical ? '✓' : '—'}</strong>
          </p>
          <p className="mt-3 whitespace-pre-wrap text-lg">{selected.summary}</p>

          {detailEntries.length > 0 && (
            <div className="mt-4">
              <h3 className="font-extrabold">{t('admin.detailsTitle')}</h3>
              <ul className="mt-1 list-disc space-y-1 ps-6 text-base">
                {detailEntries.map(([key, value]) => (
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
            <label className="mt-3 block font-bold" htmlFor="mycase-reply">
              {t('mycase.replyLabel')}
            </label>
            <textarea
              id="mycase-reply"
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
              {t('mycase.sendReply')}
            </button>
          </div>

          {selected.packet && (
            <div className="mt-5">
              <h3 className="font-extrabold">{t('mycase.packetTitle')}</h3>
              <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-sm ring-1 ring-stone-200">
                {selected.packet}
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
