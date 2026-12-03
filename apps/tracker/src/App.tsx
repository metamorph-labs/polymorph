import { useEffect } from 'react'

import { PageTransitions, Toaster, TooltipProvider } from '@polymorph/react-ui'

import type { Data } from './data/types'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { BoardPage } from './screens/BoardPage'
import { CyclesPage } from './screens/CyclesPage'
import { InboxPage } from './screens/InboxPage'
import { IssuePage } from './screens/IssuePage'
import { IssuesPage } from './screens/IssuesPage'
import { MyWorkPage } from './screens/MyWorkPage'
import { NewIssuePage } from './screens/NewIssuePage'
import { NotFound } from './screens/NotFound'
import { ProjectPage } from './screens/ProjectPage'
import { ProjectsPage } from './screens/ProjectsPage'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import { TeamPage } from './screens/TeamPage'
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
    case 'myWork':
      return <MyWorkPage />
    case 'issues':
      return <IssuesPage />
    case 'newIssue':
      return <NewIssuePage />
    case 'issue':
      return <IssuePage issueId={route.issueId} />
    case 'board':
      return <BoardPage projectId={route.projectId} />
    case 'cycles':
      return <CyclesPage cycleId={route.cycleId} />
    case 'projects':
      return <ProjectsPage />
    case 'project':
      return <ProjectPage projectId={route.projectId} />
    case 'team':
      return <TeamPage personId={route.personId} />
    case 'inbox':
      return <InboxPage noteId={route.noteId} />
    case 'settings':
      return <SettingsPage />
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
