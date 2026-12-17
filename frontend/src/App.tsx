import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'

import { Layout } from './components/Layout'
import { PinGate } from './components/PinGate'
import { AdminPage } from './pages/AdminPage'
import { DigitalSafetyPage } from './pages/DigitalSafetyPage'
import { HelperPage } from './pages/HelperPage'
import { HelpPage } from './pages/HelpPage'
import { JournalPage } from './pages/JournalPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { MyCasePage } from './pages/MyCasePage'
import { ProfilePage } from './pages/ProfilePage'
import { RegisterPage } from './pages/RegisterPage'
import { RightsPage } from './pages/RightsPage'
import { SafetyPlanPage } from './pages/SafetyPlanPage'
import { SupportPage } from './pages/SupportPage'
import { AppProvider } from './state'

/** On every page change: start at the top and put focus on the page headline,
 *  so keyboard and screen-reader users hear where they arrived instead of the
 *  previous page's leftover content. */
function RouteChangeFocus() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    const heading = document.querySelector<HTMLElement>('main h1')
    if (heading) {
      heading.setAttribute('tabindex', '-1')
      heading.focus({ preventScroll: true })
    }
  }, [pathname])
  return null
}

export default function App() {
  return (
    <AppProvider>
      <RouteChangeFocus />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/support" element={<SupportPage />} />
          <Route
            path="/safety-plan"
            element={
              <PinGate>
                <SafetyPlanPage />
              </PinGate>
            }
          />
          <Route path="/digital-safety" element={<DigitalSafetyPage />} />
          <Route path="/rights" element={<RightsPage />} />
          <Route
            path="/journal"
            element={
              <PinGate>
                <JournalPage />
              </PinGate>
            }
          />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/helper" element={<HelperPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/my-case" element={<MyCasePage />} />
        </Route>
      </Routes>
    </AppProvider>
  )
}
