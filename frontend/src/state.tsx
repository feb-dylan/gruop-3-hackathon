import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { fetchMe, logout as apiLogout, type AnswerLanguage, type AppUser, type Profile } from './lib/api'

interface AppState {
  discreet: boolean
  toggleDiscreet: () => void
  setDiscreet: (value: boolean) => void
  blindMode: boolean
  blindLang: AnswerLanguage
  setBlindMode: (enabled: boolean, lang?: AnswerLanguage) => void
  user: AppUser | null
  profile: Profile | null
  authLoading: boolean
  refreshAuth: () => Promise<void>
  signOut: () => Promise<void>
}

const AppContext = createContext<AppState>({
  discreet: false,
  toggleDiscreet: () => {},
  setDiscreet: () => {},
  blindMode: false,
  blindLang: 'my',
  setBlindMode: () => {},
  user: null,
  profile: null,
  authLoading: true,
  refreshAuth: async () => {},
  signOut: async () => {},
})

export function AppProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [discreet, setDiscreet] = useState(false)
  const [user, setUser] = useState<AppUser | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [blindMode, setBlindModeState] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('hershield.blindMode') === '1'
    } catch {
      return false
    }
  })
  const [blindLang, setBlindLangState] = useState<AnswerLanguage>(() => {
    try {
      return window.localStorage.getItem('hershield.blindLang') === 'en' ? 'en' : 'my'
    } catch {
      return 'my'
    }
  })

  const setBlindMode = useCallback((enabled: boolean, lang?: AnswerLanguage) => {
    setBlindModeState(enabled)
    if (lang) setBlindLangState(lang)
    try {
      window.localStorage.setItem('hershield.blindMode', enabled ? '1' : '0')
      if (lang) window.localStorage.setItem('hershield.blindLang', lang)
    } catch {
      // applies this visit only
    }
  }, [])

  // Discreet mode: neutral title so the tab does not show what the page is.
  useEffect(() => {
    document.title = discreet ? t('neutral.title') : 'HerShield'
  }, [discreet, t])

  const refreshAuth = useCallback(async () => {
    try {
      const result = await fetchMe()
      setUser(result.user)
      setProfile(result.profile)
    } catch {
      setUser(null)
      setProfile(null)
    } finally {
      setAuthLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshAuth()
  }, [refreshAuth])

  const signOut = useCallback(async () => {
    await apiLogout()
    setUser(null)
    setProfile(null)
  }, [])

  const value = useMemo<AppState>(
    () => ({
      discreet,
      toggleDiscreet: () => setDiscreet((v) => !v),
      setDiscreet,
      blindMode,
      blindLang,
      setBlindMode,
      user,
      profile,
      authLoading,
      refreshAuth,
      signOut,
    }),
    [discreet, blindMode, blindLang, setBlindMode, user, profile, authLoading, refreshAuth, signOut],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppState {
  return useContext(AppContext)
}

/** Leave immediately for a neutral page. Honest help text (footer/landing)
 *  says this cannot erase browser history or notifications. */
export function quickExit(): void {
  window.open('https://www.weather.com', '_blank', 'noopener')
  window.location.replace('https://www.google.com')
}
