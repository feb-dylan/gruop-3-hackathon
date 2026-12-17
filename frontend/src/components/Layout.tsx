import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet } from 'react-router'

import { quickExit, useApp } from '../state'

const NAV = [
  { to: '/', key: 'nav.home' },
  { to: '/dashboard', key: 'nav.dashboard' },
  { to: '/support', key: 'nav.support' },
  { to: '/safety-plan', key: 'nav.safetyPlan' },
  { to: '/digital-safety', key: 'nav.digitalSafety' },
  { to: '/rights', key: 'nav.rights' },
  { to: '/journal', key: 'nav.journal' },
  { to: '/my-case', key: 'mycase.nav' },
  { to: '/help', key: 'nav.help' },
  { to: '/helper', key: 'nav.helper' },
] as const

export function Layout() {
  const { t, i18n } = useTranslation()
  const { discreet, toggleDiscreet, user, authLoading, signOut } = useApp()
  const lang = i18n.language === 'en' ? 'en' : 'my'

  // Alt+Shift+X = Quick Exit (keyboard equivalent of the button).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey && event.shiftKey && event.code === 'KeyX') {
        event.preventDefault()
        quickExit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function changeLanguage(next: string) {
    void i18n.changeLanguage(next)
    try {
      window.localStorage.setItem('hershield.language', next)
    } catch {
      // Preference applies to this visit only.
    }
  }

  const headerBg = discreet ? 'bg-stone-100 text-stone-800' : 'bg-white text-stone-900'
  const pageBg = discreet ? 'bg-stone-100' : 'bg-[#FDFCF8]'

  return (
    <div className={`flex min-h-screen flex-col ${pageBg}`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>

      <div className="border-b border-stone-200 bg-stone-50 px-4 py-2 text-center text-sm font-bold text-stone-600" role="status">
        {t('app.demoBanner')}
      </div>

      <header className={`${headerBg} border-b border-stone-200`}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-xl font-extrabold">
            <span aria-hidden="true">{discreet ? '📝' : '🛡️'}</span>
            {discreet ? t('neutral.title') : t('app.name')}
          </Link>

          <nav aria-label={t('nav.menu')} className="order-3 flex w-full flex-wrap gap-1 lg:order-none lg:w-auto">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `touch-target flex items-center rounded-lg px-3 py-1 text-base ${
                    isActive ? 'bg-teal-800 font-bold text-white' : 'hover:bg-stone-100'
                  }`
                }
              >
                {t(item.key)}
              </NavLink>
            ))}
          </nav>

          <div className="ms-auto flex flex-wrap items-center gap-2">
            {!authLoading &&
              (user ? (
                <>
                  <span className="text-sm font-bold">
                    {t('auth.welcome', { name: user.display_name || user.username })}
                  </span>
                  <Link
                    to="/profile"
                    className="touch-target flex items-center rounded-lg bg-stone-100 px-3 py-2 text-base font-bold hover:bg-stone-200"
                  >
                    {t('auth.profileBtn')}
                  </Link>
                  {user.role === 'admin' && (
                    <Link
                      to="/admin"
                      className="touch-target flex items-center rounded-lg bg-amber-100 px-3 py-2 text-base font-extrabold text-amber-950 hover:bg-amber-200"
                    >
                      🛡{t('admin.title')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="touch-target rounded-lg bg-stone-100 px-3 py-2 text-base font-bold hover:bg-stone-200"
                  >
                    {t('auth.logout')}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="touch-target flex items-center rounded-lg bg-stone-100 px-3 py-2 text-base font-bold hover:bg-stone-200"
                  >
                    {t('auth.loginBtn')}
                  </Link>
                  <Link
                    to="/register"
                    className="touch-target flex items-center rounded-lg bg-teal-800 px-3 py-2 text-base font-extrabold text-white hover:bg-teal-900"
                  >
                    {t('auth.registerBtn')}
                  </Link>
                </>
              ))}
            <label className="flex items-center gap-1 text-sm">
              {t('nav.language')}
              <select
                aria-label={t('nav.language')}
                value={lang}
                onChange={(e) => changeLanguage(e.target.value)}
                className="touch-target rounded-lg border-2 border-stone-400 bg-white px-2 py-1 text-base text-black"
              >
                <option value="my">မြန်မာ</option>
                <option value="en">English</option>
              </select>
            </label>
            <button
              type="button"
              onClick={toggleDiscreet}
              aria-pressed={discreet}
              className="touch-target rounded-lg bg-stone-100 px-3 py-2 text-base font-bold hover:bg-stone-200"
            >
              {t('nav.discreet')}
            </button>
            <button
              type="button"
              onClick={quickExit}
              aria-keyshortcuts="Alt+Shift+X"
              className="touch-target rounded-lg bg-red-700 px-4 py-2 text-base font-extrabold text-white hover:bg-red-800"
            >
              {t('nav.quickExit')}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {discreet ? (
          <section aria-label={t('neutral.title')} className="rounded-2xl bg-white p-6 text-lg text-stone-800 shadow">
            <h1 className="text-2xl font-bold">{t('neutral.title')}</h1>
            <p className="mt-3">{t('neutral.text')}</p>
            <p className="mt-4 text-base text-stone-500">{t('nav.discreetOn')}</p>
          </section>
        ) : (
          <Outlet />
        )}
      </main>

      <footer className="border-t-2 border-stone-300 bg-white px-4 py-4 text-center text-base text-stone-700">
        <p>{t('footer.privacy')}</p>
        <p className="mt-1 font-bold">{t('footer.demo')}</p>
        <p className="mt-1 text-sm">
          {t('quickExit.title')}: {t('quickExit.hint')}
        </p>
      </footer>
    </div>
  )
}
