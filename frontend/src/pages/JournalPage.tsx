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

interface Entry {
  id: string
  date: string
  title: string
  category: string
  description: string
  demo?: boolean
}

const CATEGORIES = ['general', 'physical', 'emotional', 'digital', 'threat', 'other'] as const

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

export function JournalPage() {
  const { t, i18n } = useTranslation()
  const [entries, setEntries] = useState<Entry[]>(() => load(STORAGE_KEYS.journal, []))
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [date, setDate] = useState(today)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<string>('general')
  const [description, setDescription] = useState('')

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

  function addEntry(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() && !description.trim()) return
    setEntries((prev) => [
      { id: `${Date.now()}`, date, title: title.trim(), category, description: description.trim() },
      ...prev,
    ])
    setTitle('')
    setDescription('')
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
    await clearEntryAttachments(entry.id)
    await refreshAttachments()
  }

  async function removeMedia(id: string) {
    await deleteAttachment(id)
    await refreshAttachments()
  }

  function loadSample() {
    setEntries((prev) => [
      {
        id: `${Date.now()}`,
        date: today(),
        title: t('journal.sampleTitle'),
        category: 'digital',
        description: t('journal.sampleText'),
        demo: true,
      },
      ...prev,
    ])
  }

  function exportAll() {
    const lines = entries.map((e) => {
      const names = attachments.filter((a) => a.entryId === e.id).map((a) => a.name)
      const mediaLine = names.length > 0 ? `\nAttachments (on device only, not included): ${names.join(', ')}\n` : ''
      return `## ${e.date} — ${e.title || t('journal.catGeneral')}\n\nCategory: ${e.category}\n\n${e.description}\n${mediaLine}`
    })
    download(
      'hershield-journal.md',
      `# HerShield Journal Export\n\nExported ${today()} (language: ${i18n.language})\n\n${lines.join('\n---\n\n')}`,
    )
  }

  async function clearAll() {
    setEntries([])
    await clearAllAttachments()
    await refreshAttachments()
  }

  const mediaFor = (entryId: string) => attachments.filter((a) => a.entryId === entryId)

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('journal.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('journal.intro')}</p>
      <p className="mt-1 max-w-3xl text-base font-bold text-teal-900">{t('journalMedia.mediaNote')}</p>

      <form onSubmit={addEntry} className="mt-6 grid gap-3 rounded-2xl bg-white p-5 shadow sm:grid-cols-2">
        <label className="block">
          <span className="font-bold">{t('journal.date')}</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <label className="block">
          <span className="font-bold">{t('journal.category')}</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`journal.cat${c[0].toUpperCase()}${c.slice(1)}`)}
              </option>
            ))}
          </select>
        </label>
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
        <button
          type="submit"
          className="touch-target rounded-xl bg-rose-700 px-5 py-3 font-extrabold text-white hover:bg-rose-800 sm:col-span-2"
        >
          {t('journal.add')}
        </button>
      </form>

      {mediaError && (
        <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
          {mediaError}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={loadSample}
          className="touch-target rounded-xl bg-amber-300 px-4 py-2 font-bold text-amber-950 hover:bg-amber-400"
        >
          {t('journal.loadSample')}
        </button>
        <button
          type="button"
          onClick={exportAll}
          disabled={entries.length === 0}
          className="touch-target rounded-xl bg-teal-800 px-4 py-2 font-bold text-white hover:bg-teal-900 disabled:opacity-50"
        >
          {t('journal.export')}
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
        <ul className="mt-6 space-y-3">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-2xl bg-white p-5 shadow">
              <p className="flex flex-wrap items-center gap-2">
                <strong>{entry.date}</strong>
                {entry.title && <strong>— {entry.title}</strong>}
                {entry.demo && (
                  <span className="rounded-full bg-amber-300 px-2 py-0.5 text-sm font-extrabold text-amber-950">
                    DEMO
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`${t('journal.remove')}: ${entry.title || entry.date}`}
                  onClick={() => void removeEntry(entry)}
                  className="touch-target ms-auto rounded-lg bg-red-700 px-3 py-1 font-bold text-white hover:bg-red-800"
                >
                  {t('journal.delete')}
                </button>
              </p>
              <p className="mt-1 text-base font-bold text-teal-900">
                {t(`journal.cat${entry.category[0].toUpperCase()}${entry.category.slice(1)}`, {
                  defaultValue: entry.category,
                })}
              </p>
              <p className="mt-1 text-lg">{entry.description}</p>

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
                      <span aria-hidden="true">{a.kind === 'photo' ? '🖼️' : a.kind === 'audio' ? '🔊' : '🎬'}</span>
                      <span className="truncate">{a.name}</span>
                      <button
                        type="button"
                        aria-label={`${t('journalMedia.deleteMedia')}: ${a.name}`}
                        onClick={() => void removeMedia(a.id)}
                        className="touch-target rounded-lg bg-red-700 px-2 py-0.5 font-bold text-white hover:bg-red-800"
                      >
                        ✕
                      </button>
                    </figcaption>
                  </figure>
                ))}
              </div>

              <label className="touch-target mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800">
                📎 {t('journalMedia.attach')}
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
        </ul>
      )}
    </div>
  )
}
