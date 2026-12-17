import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { ApiError, login } from '../lib/api'
import { useApp } from '../state'

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { refreshAuth, setDiscreet } = useApp()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const result = await login(username.trim(), password)
      await refreshAuth()
      if (result.profile.discreet_default) setDiscreet(true)
      // Police supporters go straight to the Support Desk; survivors finish setup first.
      if (result.user.role === 'police') {
        void navigate('/admin')
      } else {
        void navigate(result.profile.completed ? '/' : '/profile')
      }
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'generic'
      setError(t(`auth.errors.${code}`, { defaultValue: t('auth.errors.generic') }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-extrabold">{t('auth.loginTitle')}</h1>
      <p className="mt-2 text-base">{t('auth.userOnlyNote')}</p>
      <form onSubmit={onSubmit} className="mt-4 space-y-3 rounded-2xl bg-white p-5 shadow">
        <label className="block">
          <span className="font-bold">{t('auth.username')}</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        <label className="block">
          <span className="font-bold">{t('auth.password')}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>
        {error && (
          <p className="rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="touch-target w-full rounded-xl bg-teal-800 px-5 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
        >
          {t('auth.loginBtn')}
        </button>
      </form>
      <p className="mt-3 text-center text-lg">
        <Link to="/register" className="font-bold text-teal-900 underline">
          {t('auth.noAccount')}
        </Link>
      </p>
    </div>
  )
}
