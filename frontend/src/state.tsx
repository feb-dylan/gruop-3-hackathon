import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface AppState {
  discreet: boolean
  toggleDiscreet: () => void
}

const AppContext = createContext<AppState>({ discreet: false, toggleDiscreet: () => {} })

export function AppProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [discreet, setDiscreet] = useState(false)

  // Discreet mode: neutral title so the tab does not show what the page is.
  useEffect(() => {
    document.title = discreet ? t('neutral.title') : 'HerShield'
  }, [discreet, t])

  const value = useMemo(
    () => ({ discreet, toggleDiscreet: () => setDiscreet((v) => !v) }),
    [discreet],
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
