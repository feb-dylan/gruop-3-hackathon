import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { updateProfile, type AnswerLanguage } from '../lib/api'
import { useApp } from '../state'

const REGIONS = [
  'Yangon',
  'Mandalay',
  'Naypyidaw',
  'Ayeyarwady',
  'Bago',
  'Magway',
  'Sagaing',
  'Tanintharyi',
  'Shan State',
  'Kachin State',
  'Kayah State',
  'Kayin State',
  'Mon State',
  'Rakhine State',
  'Chin State',
  'Other / outside Myanmar',
] as const

const SITUATIONS = ['physical', 'emotional', 'sexual', 'economic', 'digital', 'coercive_control'] as const

/** Profile-building questionnaire: shown after first login, editable anytime.
 *  Every question is optional — skipping saves defaults and marks it completed
 *  only when the user presses Continue/Save. */
export function ProfilePage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { user, profile, refreshAuth, setDiscreet } = useApp()
  const [language, setLanguage] = useState<AnswerLanguage>('my')
  const [region, setRegion] = useState('')
  const [situation, setSituation] = useState('')
  const [trustedName, setTrustedName] = useState('')
  const [trustedPhone, setTrustedPhone] = useState('')
  const [discreetDefault, setDiscreetDefault] = useState(false)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (profile) {
      setLanguage(profile.language)
      setRegion(profile.region)
      setSituation(profile.situation_category)
      setTrustedName(profile.trusted_contact_name)
      setTrustedPhone(profile.trusted_contact_phone)
      setDiscreetDefault(profile.discreet_default)
    }
  }, [profile])

  function applyLanguage(next: AnswerLanguage) {
    setLanguage(next)
    void i18n.changeLanguage(next)
    try {
      window.localStorage.setItem('hershield.language', next)
    } catch {
      // applies this visit only
    }
  }

  async function save(completed: boolean) {
    setBusy(true)
    try {
      await updateProfile({
        language,
        region,
        situation_category: situation,
        trusted_contact_name: trustedName,
        trusted_contact_phone: trustedPhone,
        discreet_default: discreetDefault,
        completed,
      })
      await refreshAuth()
      if (discreetDefault) setDiscreet(true)
      setSaved(true)
      if (completed) void navigate('/dashboard')
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void save(true)
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-extrabold">{t('profile.title')}</h1>
        <p className="mt-3 text-lg">
          <Link to="/login" className="font-bold text-teal-900 underline">
            {t('auth.loginBtn')}
          </Link>{' '}
          ·{' '}
          <Link to="/register" className="font-bold text-teal-900 underline">
            {t('auth.registerBtn')}
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-3xl font-extrabold">{t('profile.title')}</h1>
      <p className="mt-2 text-lg">{t('profile.intro')}</p>

      <form onSubmit={onSubmit} className="mt-4 space-y-4 rounded-2xl bg-white p-5 shadow">
        <label className="block">
          <span className="font-bold">{t('profile.language')}</span>
          <select
            value={language}
            onChange={(e) => applyLanguage(e.target.value as AnswerLanguage)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          >
            <option value="my">မြန်မာ</option>
            <option value="en">English</option>
          </select>
        </label>

        <label className="block">
          <span className="font-bold">{t('profile.region')}</span>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          >
            <option value="">{t('profile.regionSelect')}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="font-bold">{t('profile.situation')}</span>
          <select
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          >
            <option value="">{t('profile.situationNone')}</option>
            {SITUATIONS.map((s) => (
              <option key={s} value={s}>
                {t(`indicators.${s}`)}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="font-bold">{t('profile.trustedName')}</span>
          <input
            value={trustedName}
            onChange={(e) => setTrustedName(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>

        <label className="block">
          <span className="font-bold">{t('profile.trustedPhone')}</span>
          <input
            type="tel"
            value={trustedPhone}
            onChange={(e) => setTrustedPhone(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
          />
        </label>

        <label className="flex items-center gap-3 text-lg font-bold">
          <input
            type="checkbox"
            className="h-6 w-6"
            checked={discreetDefault}
            onChange={(e) => setDiscreetDefault(e.target.checked)}
          />
          {t('profile.discreetDefault')}
        </label>

        {saved && (
          <p className="rounded-xl bg-teal-100 p-3 font-bold text-teal-950" role="status">
            {t('profile.saved')}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="touch-target rounded-xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50"
          >
            {t('profile.save')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(true)}
            className="touch-target rounded-xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100 disabled:opacity-50"
          >
            {t('profile.skip')}
          </button>
        </div>
      </form>
    </div>
  )
}
