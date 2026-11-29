import { useEffect, useLayoutEffect, useState } from 'react'

import {
  AppShell,
  Badge,
  Banner,
  Breadcrumbs,
  type BreadcrumbItem,
  Link,
  Toaster,
  TooltipProvider,
  type IconRole,
} from '@polymorph/react-ui'

import type { Data } from './data/types'
import type { Pace } from './logic/assistant'
import { matchRoute, navigate, paths, useNavigate, usePathname, type Route } from './router'
import { AssistantPage } from './screens/AssistantPage'
import { BookPage } from './screens/BookPage'
import { BudgetPage } from './screens/BudgetPage'
import { ExplorePage } from './screens/ExplorePage'
import { ItineraryPage } from './screens/ItineraryPage'
import { NotFound } from './screens/NotFound'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import { StayPage } from './screens/StayPage'
import { TripsPage } from './screens/TripsPage'
import { AppProvider, useApp, type AppState } from './state/store'
import { EXTRA } from './words'

/** The four destinations, in the order the data file names them. */
const TABS: readonly { href: string; icon: IconRole; holds: readonly Route['name'][] }[] = [
  { href: paths.explore, icon: 'search', holds: ['explore', 'stay', 'book'] },
  { href: paths.trips, icon: 'calendar', holds: ['trips', 'itinerary', 'budget'] },
  { href: paths.assistant, icon: 'comment', holds: ['assistant'] },
  { href: paths.settings, icon: 'settings', holds: ['settings'] },
]

interface ScreenProps {
  route: Route
}

function Screen({ route }: ScreenProps) {
  switch (route.name) {
    case 'explore':
      return <ExplorePage />
    case 'stay':
      return <StayPage stayId={route.stayId} />
    case 'book':
      return <BookPage stayId={route.stayId} step={route.step} />
    case 'trips':
      return <TripsPage />
    case 'itinerary':
      return <ItineraryPage tripId={route.tripId} itemId={route.itemId} />
    case 'budget':
      return <BudgetPage tripId={route.tripId} />
    case 'assistant':
      return <AssistantPage />
    case 'settings':
      return <SettingsPage />
    case 'signIn':
    case 'notFound':
      return <NotFound />
  }
}

/**
 * What the shell's transition is keyed on. A booking step is a screen of its own, so the page
 * starts at its top. A booking open inside an itinerary is not: the list keeps its place.
 */
function screenKey(route: Route): string {
  if (route.name === 'stay') return `${route.name}:${route.stayId}`
  if (route.name === 'book') return `${route.name}:${route.stayId}:${route.step}`
  if (route.name === 'itinerary' || route.name === 'budget') return `${route.name}:${route.tripId}`
  return route.name
}

/** Where the screen sits: its destination, then what is open inside it. The last crumb is the page. */
function useCrumbs(route: Route): BreadcrumbItem[] {
  const { data, state } = useApp()
  const [explore = '', trips = '', assistant = '', settings = ''] = data.words.tabs
  const stay = (id: string) => data.stays.find((candidate) => candidate.id === id)?.name
  const trip = (id: string) => state.trips.find((candidate) => candidate.id === id)?.title
  switch (route.name) {
    case 'stay':
      return [{ label: explore, href: paths.explore }, { label: stay(route.stayId) ?? explore }]
    case 'book':
      return [
        { label: explore, href: paths.explore },
        { label: stay(route.stayId) ?? explore, href: paths.stay(route.stayId) },
        { label: data.words.stay.book },
      ]
    case 'trips':
      return [{ label: trips }]
    case 'itinerary':
      return [{ label: trips, href: paths.trips }, { label: trip(route.tripId) ?? trips }]
    case 'budget':
      return [
        { label: trips, href: paths.trips },
        { label: trip(route.tripId) ?? trips, href: paths.itinerary(route.tripId) },
        { label: data.words.itinerary.budget },
      ]
    case 'assistant':
      return [{ label: assistant }]
    case 'settings':
      return [{ label: settings }]
    case 'notFound':
      return [{ label: explore, href: paths.explore }, { label: EXTRA.shell.notFoundTitle }]
    default:
      return [{ label: explore }]
  }
}

/**
 * The signed-in app: the shell around the screen the address names. The delay notice is the
 * shell's banner, so it shows on every screen until the person dismisses it, the delayed booking
 * is cancelled, or the delay notifications are switched off.
 */
function Shell({ route }: ScreenProps) {
  const { data, state } = useApp()
  const goTo = useNavigate()
  const [dismissed, setDismissed] = useState<string | null>(null)

  const delayed = state.notifications.delays
    ? state.trips
        .flatMap((trip) => trip.items.map((item) => ({ trip, item })))
        .find(({ item }) => item.delay !== undefined && item.date >= data.today)
    : undefined
  const crumbs = useCrumbs(route)
  const screen = screenKey(route)

  // The shell keeps its content region's scroll across a change of screen, so a new screen would
  // open as far down as the last one was left. Each screen starts at its top.
  useLayoutEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [screen])

  return (
    <AppShell
      brand={
        <Badge variant="solid" tone="accent">
          {data.product.name}
        </Badge>
      }
      transitionKey={screen}
      topbar={{
        leading: <Breadcrumbs label={EXTRA.shell.location} items={crumbs} onNavigate={goTo} />,
      }}
      banner={
        delayed === undefined || dismissed === delayed.item.id ? undefined : (
          <Banner
            tone="warning"
            dismissLabel={EXTRA.shell.dismissDelay}
            onDismiss={() => setDismissed(delayed.item.id)}
            action={
              <Link
                href={paths.booking(delayed.trip.id, delayed.item.id)}
                variant="standalone"
                onNavigate={goTo}
              >
                {EXTRA.shell.delayAction}
              </Link>
            }
          >
            {delayed.item.delay?.message}
          </Banner>
        )
      }
      sidebar={
        <>
          {TABS.map((tab, index) => (
            <AppShell.NavItem
              key={tab.href}
              icon={tab.icon}
              label={data.words.tabs[index] ?? ''}
              href={tab.href}
              onNavigate={goTo}
              current={tab.holds.includes(route.name)}
            />
          ))}
        </>
      }
      sidebarFooter={<AppShell.UserCard name={state.name} detail={data.person.email} />}
    >
      <Screen route={route} />
    </AppShell>
  )
}

/**
 * Which of the two the person sees. Signed out, every address shows the sign-in screen and keeps
 * its own path, so signing in lands on the address that was asked for. Signed in, the sign-in
 * address goes to Explore.
 */
function Routes() {
  const { state } = useApp()
  const pathname = usePathname()
  const route = matchRoute(pathname)
  const leaveSignIn = state.signedIn && route.name === 'signIn'

  useEffect(() => {
    if (leaveSignIn) navigate(paths.explore, { replace: true })
  }, [leaveSignIn])

  if (!state.signedIn) return <SignInPage />
  if (leaveSignIn) return null
  return <Shell route={route} />
}

export interface AppProps {
  /** The data to start from. A test passes data resolved against a fixed day. */
  data?: Data
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<AppState>
  /** How fast a reply streams. A test passes a fast one. */
  pace?: Pace
}

/** Outbound. One tooltip provider and one toast viewport serve every screen. */
export function App({ data, initial, pace }: AppProps) {
  return (
    <AppProvider data={data} initial={initial} pace={pace}>
      <TooltipProvider>
        <Routes />
        <Toaster />
      </TooltipProvider>
    </AppProvider>
  )
}
