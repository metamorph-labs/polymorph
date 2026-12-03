import { useEffect } from 'react'

import { PageTransitions, Toaster, TooltipProvider } from '@polymorph/react-ui'

import type { Data } from './data/types'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { IssuesPage } from './screens/IssuesPage'
import { NotFound } from './screens/NotFound'
import { SignInPage } from './screens/SignInPage'
import { Shell } from './shell/Shell'
import type { AppState, StartPage } from './state/reduce'
import { AppProvider, useApp, type Pace } from './state/store'

const START: Record<StartPage, string> = {
  'my-work': paths.myWork,
  issues: paths.issues,
  inbox: paths.inbox,
}

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'issues':
      return <IssuesPage />
    default:
      return <NotFound />
  }
}

/**
 * Which of the two the person sees. Signed out, every address shows the sign-in screen and keeps
 * its own path, so signing in lands on the address that was asked for. Signed in, the sign-in
 * address and the bare address go to the person's start page.
 */
function Routes() {
  const { state } = useApp()
  const pathname = usePathname()
  const route = matchRoute(pathname)
  const signedIn = state.accountId !== null
  const toStart = signedIn && (route.name === 'signIn' || route.name === 'home')
  const start = START[state.prefs.startPage]

  useEffect(() => {
    if (toStart) navigate(start, { replace: true })
  }, [toStart, start])

  if (!signedIn) return <SignInPage />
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
}

/**
 * Cairn. The router is given once, to `PageTransitions`, so every member link routes through it.
 * One tooltip provider and one toast viewport serve every screen.
 */
export function App({ data, initial, pace }: AppProps) {
  return (
    <AppProvider data={data} initial={initial} pace={pace}>
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </AppProvider>
  )
}
