import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet } from 'react-router'

import { hasPin, verifyPin } from '../lib/pin'
import { FaSignOutAlt } from 'react-icons/fa'
import { useApp } from '../state'
import { FaLock } from 'react-icons/fa'

const NAV_PRIMARY = [
  { to: '/support', key: 'nav.support' },
  { to: '/rights', key: 'nav.rights' },
] as const

const NAV_REST = [
  { to: '/digital-safety', key: 'nav.digitalSafety' },
  { to: '/journal', key: 'nav.journal' },
  { to: '/my-case', key: 'mycase.nav' },
  { to: '/safety-plan', key: 'nav.safetyPlan' },
  { to: '/help', key: 'nav.help' },
  { to: '/helper', key: 'nav.helper' },
] as const

/**
 * Full-screen notes-app disguise. Replaces the entire site (no HerShield text,
 * nav, or footer). Notes are editable and saved on this device. To return, tap
 * the lock button: a PIN is required if one was set (Journal/Safety Plan PIN),
 * otherwise it returns directly.
 */
function DiscreetNotes({ onExit }: { onExit: () => void }) {
  const { t } = useTranslation()
  const [notes, setNotes] = useState<{ id: string; title: string; body: string }[]>(() => {
    try {
      const raw = window.localStorage.getItem('hershield.discreetNotes.v1')
      if (raw) return JSON.parse(raw) as { id: string; title: string; body: string }[]
    } catch {
      // fall through to the default note
    }
    return [
      { id: '1', title: 'Shopping', body: 'Rice, eggs, vegetables, tea.' },
      { id: '2', title: 'Reminders', body: 'Call mother on Sunday.' },
    ]
  })
  const [activeId, setActiveId] = useState('1')
  const [askingPin, setAskingPin] = useState(false)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState(false)

  useEffect(() => {
    try {
      window.localStorage.setItem('hershield.discreetNotes.v1', JSON.stringify(notes))
    } catch {
      // applies this visit only
    }
  }, [notes])

  const active = notes.find((n) => n.id === activeId) ?? notes[0]

  function updateActive(patch: Partial<{ title: string; body: string }>) {
    setNotes((prev) => prev.map((n) => (n.id === active.id ? { ...n, ...patch } : n)))
  }

  function addNote() {
    const id = `${Date.now()}`
    setNotes((prev) => [{ id, title: 'New note', body: '' }, ...prev])
    setActiveId(id)
  }

  async function tryExit() {
    if (!hasPin()) {
      onExit()
      return
    }
    if (await verifyPin(pin)) {
      setPin('')
      setAskingPin(false)
      onExit()
    } else {
      setPinError(true)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white text-stone-800">
      <header className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <h1 className="text-xl font-bold">Notes</h1>
        <button
          type="button"
          onClick={addNote}
          className="touch-target rounded-lg bg-stone-100 px-3 py-1 font-bold hover:bg-stone-200"
        >
          + New
        </button>
      </header>
      <div className="flex flex-1 overflow-hidden">
        <ul className="w-1/3 max-w-xs overflow-y-auto border-e border-stone-200" aria-label="Notes list">
          {notes.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => setActiveId(n.id)}
                aria-pressed={n.id === active.id}
                className={`block w-full truncate border-b border-stone-100 px-3 py-3 text-start text-base ${
                  n.id === active.id ? 'bg-amber-50 font-bold' : 'hover:bg-stone-50'
                }`}
              >
                {n.title || 'Untitled'}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-1 flex-col overflow-y-auto p-4">
          <input
            aria-label="Note title"
            value={active.title}
            onChange={(e) => updateActive({ title: e.target.value })}
            className="text-2xl font-bold outline-none"
          />
          <textarea
            aria-label="Note text"
            value={active.body}
            onChange={(e) => updateActive({ body: e.target.value })}
            className="mt-3 min-h-[40vh] flex-1 resize-none text-lg outline-none"
          />
          <div className="mt-4 flex items-center justify-end gap-2">
            {askingPin ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void tryExit()
                }}
                className="flex items-center gap-2"
              >
                <label htmlFor="discreet-pin" className="sr-only">
                  PIN
                </label>
                <input
                  id="discreet-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value)
                    setPinError(false)
                  }}
                  autoFocus
                  className={`w-28 rounded-lg border-2 px-2 py-1 text-center text-lg tracking-widest ${
                    pinError ? 'border-red-500' : 'border-stone-300'
                  }`}
                />
                <button
                  type="submit"
                  className="touch-target rounded-lg bg-stone-800 px-3 py-1 font-bold text-white"
                >
                  OK
                </button>
                {pinError && (
                  <span className="text-sm font-bold text-red-700">{t('pin.wrongPin')}</span>
                )}
              </form>
            ) : (
              <button
                type="button"
                aria-label="Lock"
                onClick={() => (hasPin() ? setAskingPin(true) : onExit())}
                className="touch-target rounded-lg px-3 py-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <FaLock aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * App shell: light header (account menu, language swap, notes disguise),
 * sectioned sidebar navigation, and the page content.
 */
export function Layout() {
  const { t, i18n } = useTranslation()
  const { discreet, toggleDiscreet, user, authLoading, signOut } = useApp()
  const lang = i18n.language === 'en' ? 'en' : 'my'
  const isSupporter = user?.role === 'police'

  // Alt+Shift+X = Notes disguise on/off (keyboard equivalent of the button).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey && event.shiftKey && event.code === 'KeyX') {
        event.preventDefault()
        toggleDiscreet()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleDiscreet])

  function changeLanguage(next: string) {
    void i18n.changeLanguage(next)
    try {
      window.localStorage.setItem('hershield.language', next)
    } catch {
      // Preference applies to this visit only.
    }
  }

  if (discreet) return <DiscreetNotes onExit={toggleDiscreet} />

  return (
    <div className="flex min-h-screen flex-col bg-[#FDFCF8]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>

      <header className="border-b border-stone-200 bg-white text-stone-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-xl font-extrabold">
            <img
              src="/logo.webp"
              alt=""
              aria-hidden="true"
              className="h-10 w-10 rounded-full object-cover"
            />
            <span style={{ color: '#C73439' }}>{t('app.name')}</span>
          </Link>

          <div className="ms-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => changeLanguage(lang === 'my' ? 'en' : 'my')}
              aria-label={t('nav.language')}
              lang={lang === 'my' ? 'en' : 'my'}
              className="touch-target rounded-lg bg-stone-100 px-3 py-2 text-base font-bold hover:bg-stone-200"
            >
              {lang === 'my' ? 'English' : 'မြန်မာ'}
            </button>

            {!isSupporter && (
              <button
                type="button"
                onClick={toggleDiscreet}
                aria-pressed={discreet}
                aria-keyshortcuts="Alt+Shift+X"
                className="touch-target rounded-lg bg-stone-100 px-3 py-2 text-base font-bold hover:bg-stone-200"
              >
                {t('nav.discreet')}
              </button>
            )}

            {!authLoading &&
              (user ? (
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-800 text-lg font-extrabold text-white"
                    >
                      {(user.display_name || user.username).charAt(0).toUpperCase()}
                    </span>
                    {!isSupporter && (
                      <Link to="/profile" className="max-w-[10rem] truncate font-bold hover:underline">
                        {user.display_name || user.username}
                      </Link>
                    )}
                    {isSupporter && (
                      <span className="font-bold">{user.display_name || user.username}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="touch-target flex items-center gap-1 rounded-lg bg-stone-100 px-3 py-2 text-base font-bold hover:bg-stone-200"
                  >
                    <FaSignOutAlt aria-hidden="true" /> {t('auth.logout')}
                  </button>
                </div>
              ) : (
                <details className="relative">
                  <summary className="touch-target cursor-pointer list-none rounded-lg bg-teal-800 px-4 py-2 text-base font-extrabold text-white hover:bg-teal-900">
                    {t('auth.accountMenu')}
                  </summary>
                  <div className="absolute end-0 z-10 mt-2 flex w-48 flex-col rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
                    <Link
                      to="/login"
                      className="rounded-lg px-3 py-2 font-bold hover:bg-stone-100"
                    >
                      {t('auth.loginBtn')}
                    </Link>
                    <Link
                      to="/register"
                      className="rounded-lg px-3 py-2 font-bold hover:bg-stone-100"
                    >
                      {t('auth.registerBtn')}
                    </Link>
                  </div>
                </details>
              ))}
          </div>
        </div>
      </header>

      <nav
        aria-label={t('nav.menu')}
        className="border-b border-stone-200 bg-white"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-2">
          {isSupporter ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `touch-target flex items-center rounded-lg px-3 py-2 text-base ${
                  isActive ? 'bg-teal-800 font-bold text-white' : 'hover:bg-stone-100'
                }`
              }
            >
              {t('admin.title')}
            </NavLink>
          ) : (
            <>
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `touch-target flex items-center rounded-lg px-3 py-2 text-base ${
                    isActive ? 'bg-teal-800 font-bold text-white' : 'hover:bg-stone-100'
                  }`
                }
              >
                {t('nav.home')}
              </NavLink>
              {NAV_PRIMARY.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `touch-target flex items-center rounded-lg px-3 py-2 text-base ${
                      isActive ? 'bg-teal-800 font-bold text-white' : 'hover:bg-stone-100'
                    }`
                  }
                >
                  {t(item.key)}
                </NavLink>
              ))}
              <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-stone-200 sm:block" />
              {NAV_REST.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `touch-target flex items-center rounded-lg px-3 py-2 text-base ${
                      isActive ? 'bg-teal-800 font-bold text-white' : 'hover:bg-stone-100'
                    }`
                  }
                >
                  {t(item.key)}
                </NavLink>
              ))}
            </>
          )}
        </div>
      </nav>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
        <main id="main" className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      <footer className="border-t-2 border-stone-300 bg-white px-4 py-4 text-center text-base text-stone-700">
        <p>{t('footer.privacy')}</p>
        <p className="mt-1 font-bold">{t('footer.demo')}</p>
        <p className="mt-1 text-sm">{t('nav.discreetHint')}</p>
      </footer>
    </div>
  )
}
