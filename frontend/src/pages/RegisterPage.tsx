import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { ApiError, register } from '../lib/api'
import { useApp } from '../state'

export function RegisterPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { refreshAuth } = useApp()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await register(username.trim(), password, displayName.trim())
      await refreshAuth()
      // New normal user: build the profile right away (all questions optional).
      void navigate('/profile')
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'generic'
      setError(t(`auth.errors.${code}`, { defaultValue: t('auth.errors.generic') }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-extrabold">{t('auth.registerTitle')}</h1>
      <p className="mt-2 text-base">{t('auth.userOnlyNote')}</p>
      <form onSubmit={onSubmit} className="mt-4 space-y-3 rounded-2xl bg-white p-5 shadow">
        <label className="block">
          <span className="font-bold">{t('auth.displayName')}</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            autoComplete="name"
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <label className="block">
          <span className="font-bold">{t('auth.username')}</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            aria-describedby="username-hint"
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
          <span id="username-hint" className="mt-1 block text-sm">
            {t('auth.usernameHint')}
          </span>
        </label>
        <label className="block">
          <span className="font-bold">{t('auth.password')}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            aria-describedby="password-hint"
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
          <span id="password-hint" className="mt-1 block text-sm">
            {t('auth.passwordHint')}
          </span>
        </label>
        {error && (
          <p className="rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="touch-target w-full rounded-xl bg-rose-700 px-5 py-3 text-lg font-extrabold text-white hover:bg-rose-800 disabled:opacity-50"
        >
          {t('auth.registerBtn')}
        </button>
      </form>
      <p className="mt-3 text-center text-lg">
        <Link to="/login" className="font-bold text-teal-900 underline">
          {t('auth.haveAccount')}
        </Link>
      </p>
    </div>
  )
}
