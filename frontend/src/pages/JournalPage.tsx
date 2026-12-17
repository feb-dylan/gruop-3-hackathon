import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import {
  addAttachment,
  clearAllAttachments,
  clearEntryAttachments,
  deleteAttachment,
  listAttachments,
  MAX_ATTACHMENT_BYTES,
  type Attachment,
} from '../lib/mediaDb'
import { load, save, STORAGE_KEYS } from '../lib/storage'
import { FaDownload, FaImage, FaPen, FaTimes, FaVideo, FaVolumeUp } from 'react-icons/fa'

interface Entry {
  id: string
  date: string
  title: string
  /** One incident can involve several abuse types at once. */
  categories: string[]
  description: string
  feelings?: string
  actions?: string
}

const CATEGORIES = ['physical', 'emotional', 'sexual', 'economic', 'digital', 'threat', 'other'] as const

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/** Older entries stored a single `category`: migrate to `categories`. */
function loadEntries(): Entry[] {
  const raw = load<(Entry & { category?: string })[]>(STORAGE_KEYS.journal, [])
  return raw.map((e) => ({
    ...e,
    categories: e.categories ?? (e.category ? [e.category] : []),
  }))
}

const categoryLabel = (t: (k: string) => string, c: string) =>
  t(`journal.cat${c[0].toUpperCase()}${c.slice(1)}`)

export function JournalPage() {
  const { t, i18n } = useTranslation()
  const [entries, setEntries] = useState<Entry[]>(loadEntries)
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [date, setDate] = useState(today)
  const [title, setTitle] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [description, setDescription] = useState('')
  const [feelings, setFeelings] = useState('')
  const [actions, setActions] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [timeline, setTimeline] = useState(false)

  useEffect(() => save(STORAGE_KEYS.journal, entries), [entries])

  async function refreshAttachments() {
    try {
      setAttachments(await listAttachments())
    } catch {
      setAttachments([])
    }
  }

  useEffect(() => {
    void refreshAttachments()
  }, [])

  // Object URLs for media previews (revoked when the list changes/unmounts).
  const mediaUrls = useMemo(() => {
    const map: Record<string, string> = {}
    for (const a of attachments) map[a.id] = URL.createObjectURL(a.blob)
    return map
  }, [attachments])
  useEffect(() => {
    return () => {
      for (const url of Object.values(mediaUrls)) URL.revokeObjectURL(url)
    }
  }, [mediaUrls])

  function resetForm() {
    setEditingId(null)
    setDate(today())
    setTitle('')
    setCategories([])
    setDescription('')
    setFeelings('')
    setActions('')
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() && !description.trim()) return
    if (editingId) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === editingId
            ? { ...e, date, title: title.trim(), categories, description: description.trim(), feelings: feelings.trim(), actions: actions.trim() }
            : e,
        ),
      )
    } else {
      setEntries((prev) => [
        {
          id: `${Date.now()}`,
          date,
          title: title.trim(),
          categories,
          description: description.trim(),
          feelings: feelings.trim(),
          actions: actions.trim(),
        },
        ...prev,
      ])
    }
    resetForm()
  }

  function startEdit(entry: Entry) {
    setEditingId(entry.id)
    setDate(entry.date)
    setTitle(entry.title)
    setCategories(entry.categories)
    setDescription(entry.description)
    setFeelings(entry.feelings ?? '')
    setActions(entry.actions ?? '')
    document.getElementById('journal-form')?.scrollIntoView({ behavior: 'smooth' })
  }

  function toggleCategory(c: string) {
    setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))
  }

  async function onAttach(entryId: string, files: FileList | null) {
    if (!files || files.length === 0) return
    setMediaError(null)
    for (const file of Array.from(files)) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setMediaError(t('journalMedia.fileTooBig'))
        continue
      }
      try {
        await addAttachment(entryId, file)
      } catch {
        setMediaError(t('journalMedia.storageFull'))
      }
    }
    await refreshAttachments()
  }

  async function removeEntry(entry: Entry) {
    setEntries((prev) => prev.filter((x) => x.id !== entry.id))
    if (editingId === entry.id) resetForm()
    await clearEntryAttachments(entry.id)
    await refreshAttachments()
  }

  async function removeMedia(id: string) {
    await deleteAttachment(id)
    await refreshAttachments()
  }

  function exportAll() {
    const lines = entries.map((e) => {
      const names = attachments.filter((a) => a.entryId === e.id).map((a) => a.name)
      const mediaLine = names.length > 0 ? `\nAttachments (on device only, not included): ${names.join(', ')}\n` : ''
      const cats = e.categories.map((c) => categoryLabel(t, c)).join(', ') || '—'
      const extra = [e.feelings && `Feelings: ${e.feelings}`, e.actions && `Actions taken: ${e.actions}`]
        .filter(Boolean)
        .join('\n')
      return `## ${e.date} — ${e.title || t('journal.catGeneral')}\n\nCategory: ${cats}\n\n${e.description}\n${extra ? extra + '\n' : ''}${mediaLine}`
    })
    download(
      'hershield-journal.md',
      `# HerShield Journal Export\n\nExported ${today()} (language: ${i18n.language})\n\n${lines.join('\n---\n\n')}`,
    )
  }

  async function clearAll() {
    setEntries([])
    resetForm()
    await clearAllAttachments()
    await refreshAttachments()
  }

  const mediaFor = (entryId: string) => attachments.filter((a) => a.entryId === entryId)

  const visible = entries
    .filter((e) => (filter ? e.categories.includes(filter) : true))
    .filter((e) => {
      const q = query.trim().toLowerCase()
      if (!q) return true
      return `${e.title} ${e.description} ${e.feelings ?? ''} ${e.actions ?? ''}`.toLowerCase().includes(q)
    })
    .sort((a, b) => (timeline ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)))

  const byMonth = new Map<string, Entry[]>()
  for (const e of visible) {
    const month = e.date.slice(0, 7)
    byMonth.set(month, [...(byMonth.get(month) ?? []), e])
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('journal.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('journal.intro')}</p>
      <p className="mt-1 max-w-3xl text-base font-bold text-teal-900">{t('journalMedia.mediaNote')}</p>

      <form id="journal-form" onSubmit={onSubmit} className="mt-6 grid gap-3 rounded-2xl bg-white p-5 shadow sm:grid-cols-2">
        <h2 className="text-xl font-extrabold sm:col-span-2">
          {editingId ? t('journal.editEntry') : t('journal.newEntry')}
        </h2>
        <label className="block">
          <span className="font-bold">{t('journal.date')}</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <div className="block">
          <span className="font-bold">{t('journal.category')}</span>
          <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label={t('journal.category')}>
            {CATEGORIES.map((c) => (
              <label
                key={c}
                className={`touch-target flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-base font-bold ring-2 ${
                  categories.includes(c)
                    ? 'bg-teal-800 text-white ring-teal-800'
                    : 'bg-white ring-stone-300 hover:bg-stone-100'
                }`}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={categories.includes(c)}
                  onChange={() => toggleCategory(c)}
                />
                {categoryLabel(t, c)}
              </label>
            ))}
          </div>
        </div>
        <label className="block sm:col-span-2">
          <span className="font-bold">{t('journal.entryTitle')}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="font-bold">{t('journal.description')}</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <label className="block">
          <span className="font-bold">{t('journal.feelings')}</span>
          <input
            value={feelings}
            onChange={(e) => setFeelings(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <label className="block">
          <span className="font-bold">{t('journal.actions')}</span>
          <input
            value={actions}
            onChange={(e) => setActions(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button
            type="submit"
            className="touch-target rounded-xl bg-teal-800 px-5 py-3 font-extrabold text-white hover:bg-teal-900"
          >
            {editingId ? t('journal.saveChanges') : t('journal.add')}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="touch-target rounded-xl bg-white px-5 py-3 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              {t('journal.cancelEdit')}
            </button>
          )}
        </div>
      </form>

      {mediaError && (
        <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
          {mediaError}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="flex flex-1 items-center gap-2">
          <span className="sr-only">{t('journal.search')}</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('journal.search')}
            className="min-h-[2.75rem] w-full max-w-xs rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <select
          aria-label={t('journal.category')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="touch-target rounded-xl border-2 border-stone-400 px-3 py-2 text-base"
        >
          <option value="">{t('journal.allCategories')}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(t, c)}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={timeline}
          onClick={() => setTimeline((v) => !v)}
          className={`touch-target rounded-xl px-4 py-2 font-bold ring-2 ${
            timeline ? 'bg-teal-800 text-white ring-teal-800' : 'bg-white ring-stone-300 hover:bg-stone-100'
          }`}
        >
          {t('journal.timeline')}
        </button>
        <button
          type="button"
          onClick={exportAll}
          disabled={entries.length === 0}
          className="touch-target rounded-xl bg-teal-800 px-4 py-2 font-bold text-white hover:bg-teal-900 disabled:opacity-50"
        >
          <FaDownload aria-hidden="true" /> {t('journal.export')}
        </button>
        <button
          type="button"
          onClick={() => void clearAll()}
          disabled={entries.length === 0}
          className="touch-target rounded-xl bg-white px-4 py-2 font-bold text-red-800 ring-2 ring-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          {t('journal.clearAll')}
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="mt-6 text-lg">{t('journal.noEntries')}</p>
      ) : (
        [...byMonth.entries()].map(([month, list]) => (
          <section key={month} aria-label={month} className="mt-6">
            <h2 className="text-xl font-bold text-stone-700">{month}</h2>
            <ol className="mt-2 space-y-3">
              {list.map((entry) => (
                <li key={entry.id} className="rounded-2xl bg-white p-5 shadow">
                  <p className="flex flex-wrap items-center gap-2">
                    <strong>{entry.date}</strong>
                    {entry.title && <strong>— {entry.title}</strong>}
                    <button
                      type="button"
                      aria-label={`${t('journal.edit')}: ${entry.title || entry.date}`}
                      onClick={() => startEdit(entry)}
                      className="touch-target ms-auto rounded-lg bg-stone-200 px-3 py-1 font-bold hover:bg-stone-300"
                    >
                      <FaPen aria-hidden="true" /> {t('journal.edit')}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t('journal.remove')}: ${entry.title || entry.date}`}
                      onClick={() => void removeEntry(entry)}
                      className="touch-target rounded-lg bg-red-700 px-3 py-1 font-bold text-white hover:bg-red-800"
                    >
                      {t('journal.delete')}
                    </button>
                  </p>
                  {entry.categories.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-1">
                      {entry.categories.map((c) => (
                        <span
                          key={c}
                          className="rounded-full bg-rose-100 px-2 py-0.5 text-sm font-bold text-rose-900"
                        >
                          {categoryLabel(t, c)}
                        </span>
                      ))}
                    </p>
                  )}
                  <p className="mt-1 text-lg">{entry.description}</p>
                  {(entry.feelings || entry.actions) && (
                    <p className="mt-1 text-base text-stone-700">
                      {entry.feelings && `${t('journal.feelings')}: ${entry.feelings}`}
                      {entry.feelings && entry.actions && ' · '}
                      {entry.actions && `${t('journal.actions')}: ${entry.actions}`}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-3">
                    {mediaFor(entry.id).map((a) => (
                      <figure key={a.id} className="max-w-xs">
                        {a.kind === 'photo' && mediaUrls[a.id] && (
                          <img src={mediaUrls[a.id]} alt={a.name} className="max-h-48 rounded-xl" />
                        )}
                        {a.kind === 'audio' && mediaUrls[a.id] && (
                          <audio controls src={mediaUrls[a.id]} className="w-full" aria-label={a.name} />
                        )}
                        {a.kind === 'video' && mediaUrls[a.id] && (
                          <video controls src={mediaUrls[a.id]} className="max-h-64 w-full rounded-xl" aria-label={a.name} />
                        )}
                        <figcaption className="mt-1 flex items-center gap-2 text-sm">
                          <span aria-hidden="true">{a.kind === 'photo' ? <FaImage aria-hidden="true" /> : a.kind === 'audio' ? <FaVolumeUp aria-hidden="true" /> : <FaVideo aria-hidden="true" />}</span>
                          <span className="truncate">{a.name}</span>
                          <button
                            type="button"
                            aria-label={`${t('journalMedia.deleteMedia')}: ${a.name}`}
                            onClick={() => void removeMedia(a.id)}
                            className="touch-target rounded-lg bg-red-700 px-2 py-0.5 font-bold text-white hover:bg-red-800"
                          >
                            <FaTimes aria-hidden="true" />
                          </button>
                        </figcaption>
                      </figure>
                    ))}
                  </div>

                  <label className="touch-target mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800">
                    {t('journalMedia.attach')}
                    <input
                      type="file"
                      accept="image/*,audio/*,video/*"
                      multiple
                      className="sr-only"
                      aria-label={`${t('journalMedia.attach')}: ${entry.title || entry.date}`}
                      onChange={(e) => {
                        void onAttach(entry.id, e.target.files)
                        e.target.value = ''
                      }}
                    />
                  </label>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </div>
  )
}
