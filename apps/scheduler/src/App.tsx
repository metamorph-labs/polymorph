import { useEffect } from 'react'

import { PageTransitions, Toaster, TooltipProvider } from '@polymorph/react-ui'

import type { Data } from './data/types'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { BookPage } from './screens/BookPage'
import { CalendarPage } from './screens/CalendarPage'
import { ClinicsPage } from './screens/ClinicsPage'
import { InsightsPage } from './screens/InsightsPage'
import { IntakePage } from './screens/IntakePage'
import { LockPage } from './screens/LockPage'
import { NotFound } from './screens/NotFound'
import { PatientPage } from './screens/PatientPage'
import { PatientsPage } from './screens/PatientsPage'
import { RotaPage } from './screens/RotaPage'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import { TodayPage } from './screens/TodayPage'
import { WaitingListPage } from './screens/WaitingListPage'
import { rightFor, Shell } from './shell/Shell'
import type { AppState } from './state/reduce'
import { AppProvider, useApp, type Pace } from './state/store'
import { WORDS } from './words'

function Screen({ route }: { route: Route }) {
  const { can } = useApp()
  const needs = rightFor(route)
  if (needs !== undefined && !can[needs]) {
    return (
      <NotFound
        title={WORDS.shell.notYoursTitle}
        body={WORDS.shell.notYoursBody(
          WORDS.shell.notYoursWho[needs === 'manage' ? 'manage' : 'desk'],
        )}
      />
    )
  }
  switch (route.name) {
    case 'today':
      return <TodayPage />
    case 'calendar':
      return <CalendarPage view={route.view} day={route.day} />
    case 'book':
      return <BookPage />
    case 'patients':
      return <PatientsPage />
    case 'newPatient':
      return <IntakePage key="new" />
    case 'editPatient':
      return <IntakePage key={route.patientId} patientId={route.patientId} />
    case 'patient':
      return <PatientPage key={route.patientId} patientId={route.patientId} />
    case 'waitlist':
      return <WaitingListPage entryId={route.entryId} />
    case 'rota':
      return <RotaPage month={route.month} />
    case 'clinics':
      return <ClinicsPage key={route.clinicId ?? ''} clinicId={route.clinicId} />
    case 'insights':
      return <InsightsPage />
    case 'settings':
      return <SettingsPage />
    default:
      return <NotFound />
  }
}

/**
 * Which of the three the person sees. Signed out, every address shows the sign-in screen and keeps
 * its own path, so signing in lands on the address that was asked for. Signed in, the sign-in
 * address and the bare address go to today. A locked desk shows only the lock, at any address.
 */
function Routes() {
  const { state } = useApp()
  const pathname = usePathname()
  const route = matchRoute(pathname)
  const signedIn = state.accountId !== null
  const toStart = signedIn && (route.name === 'signIn' || route.name === 'home')

  useEffect(() => {
    if (toStart) navigate(paths.today, { replace: true })
  }, [toStart])

  if (!signedIn) return <SignInPage />
  if (state.locked) return <LockPage />
  if (toStart) return null
  return (
    <Shell route={route}>
      <Screen route={route} />
    </Shell>
  )
}

export interface AppProps {
  /** The data to start from. A test passes data built against a fixed day. */
  data?: Data
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<AppState>
  /** How long simulated work takes. A test passes zeros. */
  pace?: Partial<Pace>
  /** This instant. A test passes a fixed one. */
  clock?: () => number
}

/**
 * Linden Desk. The router is given once, to `PageTransitions`, so every member link routes through
 * it. One tooltip provider and one toast viewport serve every screen.
 */
export function App({ data, initial, pace, clock }: AppProps) {
  return (
    <AppProvider data={data} initial={initial} pace={pace} clock={clock}>
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </AppProvider>
  )
}
