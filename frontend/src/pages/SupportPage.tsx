import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { answerLanguage, sendSupportChat, type ChatResult } from '../lib/api'

interface Message {
  role: 'user' | 'assistant'
  text: string
  result?: ChatResult
}

const SUGGESTION_LINKS = ['/safety-plan', '/digital-safety', '/journal', '/help'] as const

export function SupportPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lang = answerLanguage(i18n.language)

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    setError(null)
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }])
    setDraft('')
    setBusy(true)
    try {
      const result = await sendSupportChat(trimmed, lang)
      setMessages((prev) => [...prev, { role: 'assistant', text: result.reply, result }])
    } catch {
      setError(t('support.error'))
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void send(draft)
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('support.title')}</h1>
      <p className="mt-2 max-w-3xl text-lg">{t('support.intro')}</p>

      <div className="mt-4 rounded-2xl bg-white p-4 shadow">
        <p className="font-bold">{t('support.tryExample')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDraft(t('support.exampleEn'))}
            className="touch-target rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
          >
            {t('support.useExample')} (EN)
          </button>
          <button
            type="button"
            onClick={() => setDraft(t('support.exampleMy'))}
            className="touch-target rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
          >
            {t('support.useExample')} (MY)
          </button>
        </div>
      </div>

      <section aria-label={t('support.title')} className="mt-4 space-y-3">
        {messages.map((msg, i) =>
          msg.role === 'user' ? (
            <div key={i} className="ml-auto max-w-[85%] rounded-2xl bg-teal-800 p-4 text-white">
              <p className="text-lg">{msg.text}</p>
            </div>
          ) : (
            <div key={i} className="mr-auto max-w-[92%] rounded-2xl bg-white p-4 shadow">
              <p className="text-lg">{msg.text}</p>
              {msg.result && msg.result.urgent && (
                <p className="mt-3 rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
                  🚨 {t('support.urgent')}
                </p>
              )}
              {msg.result && msg.result.indicators.length > 0 && (
                <div className="mt-3">
                  <p className="font-bold">{t('support.indicatorsTitle')}</p>
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {msg.result.indicators.map((code) => (
                      <li
                        key={code}
                        className="rounded-full bg-rose-100 px-3 py-1 font-bold text-rose-900"
                      >
                        {t(`indicators.${code}`, { defaultValue: code })}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {msg.result && (
                <div className="mt-3">
                  <p className="font-bold">{t('support.suggestionsTitle')}</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {msg.result.suggestions.map((suggestion, idx) => (
                      <button
                        key={`${suggestion}-${idx}`}
                        type="button"
                        onClick={() => void navigate(SUGGESTION_LINKS[idx] ?? '/dashboard')}
                        className="touch-target rounded-xl bg-teal-700 px-3 py-2 font-bold text-white hover:bg-teal-800"
                      >
                        {suggestion} →
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ),
        )}
        {busy && <p className="font-bold">{t('support.thinking')}</p>}
        {error && (
          <p className="rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
            {error}
          </p>
        )}
      </section>

      <form onSubmit={onSubmit} className="mt-4 flex gap-2">
        <label htmlFor="support-input" className="sr-only">
          {t('support.placeholder')}
        </label>
        <textarea
          id="support-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('support.placeholder')}
          rows={3}
          className="min-h-[3rem] flex-1 rounded-2xl border-2 border-stone-400 bg-white px-4 py-3 text-lg"
        />
        <button
          type="submit"
          disabled={busy}
          className="touch-target self-start rounded-2xl bg-rose-700 px-6 py-3 text-lg font-extrabold text-white hover:bg-rose-800 disabled:opacity-50"
        >
          {t('support.send')}
        </button>
      </form>

      <p className="mt-4 rounded-xl bg-amber-100 p-3 text-base font-bold text-amber-950">
        {t('support.disclaimer')}
      </p>
    </div>
  )
}
