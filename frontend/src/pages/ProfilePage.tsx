import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { updateProfile, applyHelper, deleteMyAccount, deleteMyData, uploadHelperLetter, type AnswerLanguage } from '../lib/api'
import { clearDeviceData } from '../lib/storage'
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
  const [confirmDeleteData, setConfirmDeleteData] = useState(false)
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState(false)
  const [helperName, setHelperName] = useState('')
  const [helperBio, setHelperBio] = useState('')
  const [helperRegion, setHelperRegion] = useState('')
  const [helperLanguages, setHelperLanguages] = useState('')
  const [helperLetter, setHelperLetter] = useState<File | null>(null)
  const [helperResult, setHelperResult] = useState<string | null>(null)
  const [helperBusy, setHelperBusy] = useState(false)

  async function onHelperApply(event: FormEvent) {
    event.preventDefault()
    if (!helperName.trim()) return
    setHelperBusy(true)
    setHelperResult(null)
    try {
      const res = await applyHelper({
        display_name: helperName.trim(),
        bio: helperBio.trim(),
        region: helperRegion.trim(),
        languages: helperLanguages.trim(),
      })
      if (res.status === 'error') {
        setHelperResult('error')
      } else if (helperLetter) {
        await uploadHelperLetter(helperLetter)
        setHelperResult('sentWithLetter')
      } else {
        setHelperResult('sent')
      }
    } catch {
      setHelperResult('error')
    } finally {
      setHelperBusy(false)
    }
  }

  async function onDeleteData() {
    setBusy(true)
    try {
      await deleteMyData()
      clearDeviceData()
      setConfirmDeleteData(false)
      await refreshAuth()
    } catch {
      setDeleteError(true)
    } finally {
      setBusy(false)
    }
  }

  async function onDeleteAccount() {
    setBusy(true)
    setDeleteError(false)
    try {
      await deleteMyAccount(deletePassword)
      clearDeviceData()
      await refreshAuth()
      void navigate('/')
    } catch {
      setDeleteError(true)
    } finally {
      setBusy(false)
    }
  }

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

  if (user?.role === 'police') {
    // Supporter accounts have no survivor profile/settings to manage.
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-extrabold">{t('admin.title')}</h1>
        <p className="mt-3 text-lg">{t('admin.useDesk')}</p>
        <Link
          to="/admin"
          className="touch-target mt-4 inline-flex items-center rounded-2xl bg-teal-800 px-6 py-3 font-extrabold text-white hover:bg-teal-900"
        >
          {t('admin.title')} →
        </Link>
      </div>
    )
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

      <section className="mt-6 rounded-2xl bg-white p-5 shadow" aria-labelledby="helper-apply-title">
        <h2 id="helper-apply-title" className="text-2xl font-extrabold">
          {t('helper.applyTitle')}
        </h2>
        <p className="mt-1 text-base">{t('helper.applyIntro')}</p>
        <form onSubmit={(e) => void onHelperApply(e)} className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="font-bold">{t('helper.displayName')}</span>
            <input
              value={helperName}
              onChange={(e) => setHelperName(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <label className="block">
            <span className="font-bold">{t('helper.region')}</span>
            <input
              value={helperRegion}
              onChange={(e) => setHelperRegion(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="font-bold">{t('helper.languages')}</span>
            <input
              value={helperLanguages}
              onChange={(e) => setHelperLanguages(e.target.value)}
              placeholder="Burmese, English"
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="font-bold">{t('helper.bio')}</span>
            <textarea
              value={helperBio}
              onChange={(e) => setHelperBio(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="font-bold">{t('helper.letterLabel')}</span>
            <span className="mt-1 block text-base">{t('helper.letterHint')}</span>
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              onChange={(e) => setHelperLetter(e.target.files?.[0] ?? null)}
              className="mt-2 block w-full text-base"
            />
            {helperLetter && <span className="mt-1 block text-sm font-bold">{helperLetter.name}</span>}
          </label>
          {helperResult && (
            <p
              className={`rounded-xl p-3 font-bold sm:col-span-2 ${
                helperResult === 'error' ? 'bg-red-100 text-red-900' : 'bg-teal-100 text-teal-950'
              }`}
              role="status"
            >
              {helperResult === 'sentWithLetter'
                ? t('helper.appliedWithLetter')
                : helperResult === 'sent'
                  ? t('helper.appliedPending')
                  : t('helper.applyError')}
            </p>
          )}
          <button
            type="submit"
            disabled={helperBusy}
            className="touch-target rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900 disabled:opacity-50 sm:col-span-2"
          >
            {t('helper.applyBtn')}
          </button>
        </form>
      </section>

      <section className="mt-6 rounded-2xl bg-white p-5 shadow" aria-labelledby="privacy-data-title">
        <h2 id="privacy-data-title" className="text-2xl font-extrabold">
          {t('profile.privacyTitle')}
        </h2>
        <p className="mt-1 text-base">{t('profile.privacyIntro')}</p>

        <div className="mt-4 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <h3 className="text-lg font-bold">{t('profile.deleteDataTitle')}</h3>
          <p className="mt-1 text-base">{t('profile.deleteDataText')}</p>
          {!confirmDeleteData ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteData(true)}
              className="touch-target mt-2 rounded-xl bg-white px-5 py-2 font-bold text-red-800 ring-2 ring-red-700 hover:bg-red-50"
            >
              {t('profile.deleteDataBtn')}
            </button>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="font-bold text-red-900">{t('profile.confirmSure')}</span>
              <button
                type="button"
                onClick={() => void onDeleteData()}
                disabled={busy}
                className="touch-target rounded-xl bg-red-700 px-5 py-2 font-extrabold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {t('profile.confirmYes')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteData(false)}
                className="touch-target rounded-xl bg-white px-5 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
              >
                {t('profile.cancel')}
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 rounded-xl bg-red-50 p-4 ring-1 ring-red-300">
          <h3 className="text-lg font-bold text-red-950">{t('profile.deleteAccountTitle')}</h3>
          <p className="mt-1 text-base text-red-950">{t('profile.deleteAccountText')}</p>
          {!confirmDeleteAccount ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="touch-target mt-2 rounded-xl bg-red-700 px-5 py-2 font-bold text-white hover:bg-red-800"
            >
              {t('profile.deleteAccountBtn')}
            </button>
          ) : (
            <div className="mt-2 grid gap-2">
              <label className="block font-bold text-red-950" htmlFor="delete-account-password">
                {t('profile.confirmPassword')}
              </label>
              <input
                id="delete-account-password"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
                className="w-full max-w-sm rounded-xl border-2 border-red-400 px-3 py-2 text-lg"
              />
              {deleteError && (
                <p className="rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
                  {t('profile.deleteAccountError')}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void onDeleteAccount()}
                  disabled={busy || !deletePassword}
                  className="touch-target rounded-xl bg-red-700 px-5 py-2 font-extrabold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {t('profile.confirmDeleteAccount')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteAccount(false)
                    setDeletePassword('')
                  }}
                  className="touch-target rounded-xl bg-white px-5 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
                >
                  {t('profile.cancel')}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
