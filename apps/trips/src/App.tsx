import { useEffect, useState } from 'react'

import {
  AppShell,
  Badge,
  Breadcrumbs,
  type BreadcrumbItem,
  PageTransitions,
  Toaster,
  TooltipProvider,
  type IconRole,
} from '@polymorph/react-ui'

import type { Data } from './data/types'
import type { Pace } from './logic/assistant'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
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
// A stay has none: its page draws its own way back to Explore.
function useCrumbs(route: Route): BreadcrumbItem[] {
  const { data, state } = useApp()
  const [explore = '', trips = ''] = data.words.tabs
  const stay = (id: string) => data.stays.find((candidate) => candidate.id === id)?.name
  const trip = (id: string) => state.trips.find((candidate) => candidate.id === id)?.title
  switch (route.name) {
    case 'book':
      return [
        { label: explore, href: paths.explore },
        { label: stay(route.stayId) ?? explore, href: paths.stay(route.stayId) },
        { label: data.words.stay.book },
      ]
    case 'itinerary':
      return [{ label: trips, href: paths.trips }, { label: trip(route.tripId) ?? trips }]
    case 'budget':
      return [
        { label: trips, href: paths.trips },
        { label: trip(route.tripId) ?? trips, href: paths.itinerary(route.tripId) },
        { label: data.words.itinerary.budget },
      ]
    default:
      return []
  }
}

/**
 * The signed-in app: the shell around the screen the address names. On a phone the four
 * destinations are a bar along the foot. The account is the Settings destination, so the rail has
 * no foot, which a bar has no place for.
 */
function Shell({ route }: ScreenProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const { data } = useApp()
  const crumbs = useCrumbs(route)

  return (
    <AppShell
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      resizable
      brand={
        <Badge variant="solid" tone="accent">
          {collapsed ? data.product.name.charAt(0) : data.product.name}
        </Badge>
      }
      compactNavigation="bar"
      transitionKey={screenKey(route)}
      topbar={{
        // Only a screen below a destination has a way up to show. A destination's own name is
        // its page heading, and the bar does not say it a second time.
        leading:
          crumbs.length === 0 ? undefined : (
            <Breadcrumbs label={EXTRA.shell.location} items={crumbs} />
          ),
      }}
      sidebar={
        <>
          {TABS.map((tab, index) => (
            <AppShell.NavItem
              key={tab.href}
              icon={tab.icon}
              label={data.words.tabs[index] ?? ''}
              href={tab.href}
              current={tab.holds.includes(route.name)}
            />
          ))}
        </>
      }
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

/**
 * Outbound. The router is given once, to `PageTransitions`, so every member link routes through
 * it. One tooltip provider and one toast viewport serve every screen.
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
