import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { load, save, STORAGE_KEYS } from '../lib/storage'
import { FaDownload } from 'react-icons/fa'

interface Contact {
  id: string
  name: string
  phone: string
  method: string
}

interface Plan {
  contacts: Contact[]
  places: string
  commNotes: string
  docs: Record<string, boolean>
}

const DOC_KEYS = ['id', 'phone', 'money', 'clothes', 'medicine', 'keys', 'children', 'papers'] as const
const EMPTY: Plan = { contacts: [], places: '', commNotes: '', docs: {} }

export function SafetyPlanPage() {
  const { t } = useTranslation()
  const [plan, setPlan] = useState<Plan>(() => load(STORAGE_KEYS.safetyPlan, EMPTY))
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState('call')

  useEffect(() => save(STORAGE_KEYS.safetyPlan, plan), [plan])

  function exportPlan() {
    const methodLabel = (m: string) =>
      m === 'message' ? t('safety.methodMessage') : m === 'visit' ? t('safety.methodVisit') : t('safety.methodCall')
    const lines: string[] = [
      `# ${t('safety.title')}`,
      ``,
      `${new Date().toISOString().slice(0, 10)}`,
      ``,
      `## ${t('safety.contactsTitle')}`,
    ]
    if (plan.contacts.length === 0) {
      lines.push(`- ${t('safety.noContacts')}`)
    } else {
      for (const c of plan.contacts) {
        lines.push(`- ${c.name}${c.phone ? ` — ${c.phone}` : ''} (${methodLabel(c.method)})`)
      }
    }
    lines.push(``, `## ${t('safety.placesTitle')}`, plan.places || '—', ``, `## ${t('safety.docsTitle')}`)
    for (const key of DOC_KEYS) {
      lines.push(`- [${plan.docs[key] ? 'x' : ' '}] ${t(`safety.docs.${key}`)}`)
    }
    lines.push(``, `## ${t('safety.commTitle')}`, plan.commNotes || '—')
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `hershield-safety-plan-${new Date().toISOString().slice(0, 10)}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  function addContact(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    setPlan((p) => ({
      ...p,
      contacts: [...p.contacts, { id: `${Date.now()}`, name: name.trim(), phone: phone.trim(), method }],
    }))
    setName('')
    setPhone('')
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('safety.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('safety.intro')}</p>

      <section className="mt-6 rounded-2xl bg-white p-5 shadow" aria-labelledby="contacts-heading">
        <h2 id="contacts-heading" className="text-xl font-bold">
          {t('safety.contactsTitle')}
        </h2>
        {plan.contacts.length === 0 ? (
          <p className="mt-2">{t('safety.noContacts')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {plan.contacts.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 p-3">
                <strong>{c.name}</strong>
                {c.phone && <span>{c.phone}</span>}
                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-sm font-bold text-teal-900">
                  {t(`safety.method${c.method === 'message' ? 'Message' : c.method === 'visit' ? 'Visit' : 'Call'}`)}
                </span>
                <button
                  type="button"
                  onClick={() => setPlan((p) => ({ ...p, contacts: p.contacts.filter((x) => x.id !== c.id) }))}
                  className="touch-target ms-auto rounded-lg bg-red-700 px-3 py-1 font-bold text-white hover:bg-red-800"
                >
                  {t('safety.delete')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addContact} className="mt-4 grid gap-2 sm:grid-cols-3">
          <label className="block">
            <span className="font-bold">{t('safety.contactName')}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <label className="block">
            <span className="font-bold">{t('safety.contactPhone')}</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <label className="block">
            <span className="font-bold">{t('safety.contactMethod')}</span>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            >
              <option value="call">{t('safety.methodCall')}</option>
              <option value="message">{t('safety.methodMessage')}</option>
              <option value="visit">{t('safety.methodVisit')}</option>
            </select>
          </label>
          <button
            type="submit"
            className="touch-target rounded-xl bg-teal-800 px-4 py-2 font-bold text-white hover:bg-teal-900 sm:col-span-3"
          >
            {t('safety.addContact')}
          </button>
        </form>
      </section>

      <section className="mt-4 rounded-2xl bg-white p-5 shadow" aria-labelledby="docs-heading">
        <h2 id="docs-heading" className="text-xl font-bold">
          {t('safety.docsTitle')}
        </h2>
        <ul className="mt-3 space-y-2">
          {DOC_KEYS.map((key) => (
            <li key={key}>
              <label className="flex items-center gap-3 text-lg">
                <input
                  type="checkbox"
                  className="h-6 w-6"
                  checked={Boolean(plan.docs[key])}
                  onChange={(e) =>
                    setPlan((p) => ({ ...p, docs: { ...p.docs, [key]: e.target.checked } }))
                  }
                />
                {t(`safety.docs.${key}`)}
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow">
          <label htmlFor="safe-places" className="text-xl font-bold">
            {t('safety.placesTitle')}
          </label>
          <p className="mt-1 text-base">{t('safety.placesHint')}</p>
          <textarea
            id="safe-places"
            value={plan.places}
            onChange={(e) => setPlan((p) => ({ ...p, places: e.target.value }))}
            rows={4}
            className="mt-2 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </div>
        <div className="rounded-2xl bg-white p-5 shadow">
          <label htmlFor="comm-notes" className="text-xl font-bold">
            {t('safety.commTitle')}
          </label>
          <p className="mt-1 text-base">{t('safety.commHint')}</p>
          <textarea
            id="comm-notes"
            value={plan.commNotes}
            onChange={(e) => setPlan((p) => ({ ...p, commNotes: e.target.value }))}
            rows={4}
            className="mt-2 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </div>
      </section>

      <p className="mt-4 font-bold text-teal-900" role="status">
        {t('safety.saved')}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          to="/journal"
          className="touch-target flex items-center rounded-xl bg-teal-800 px-5 py-3 font-bold text-white hover:bg-teal-900"
        >
          {t('safety.goJournal')}
        </Link>
        <button
          type="button"
          onClick={exportPlan}
          className="touch-target rounded-xl bg-white px-5 py-3 font-bold text-teal-900 ring-2 ring-teal-800 hover:bg-teal-50"
        >
          <FaDownload aria-hidden="true" /> {t('safety.exportPlan')}
        </button>
        <button
          type="button"
          onClick={() => setPlan(EMPTY)}
          className="touch-target rounded-xl bg-white px-5 py-3 font-bold text-red-800 ring-2 ring-red-700 hover:bg-red-50"
        >
          {t('safety.clearAll')}
        </button>
      </div>
    </div>
  )
}
