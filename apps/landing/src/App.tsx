import { useEffect, useRef, type ReactNode } from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import { PageTransitions, Toaster, TooltipProvider } from '@polymorph/react-ui'

import type { Stored } from './data/types'
import { ProductShell } from './product/ProductShell'
import {
  isEntry,
  isProduct,
  matchRoute,
  navigate,
  paths,
  usePathname,
  useSearch,
  type Route,
} from './router'
import { AccountPage } from './screens/AccountPage'
import { ChangelogPage } from './screens/ChangelogPage'
import { ClientsPage } from './screens/ClientsPage'
import { ContactPage } from './screens/ContactPage'
import { CustomersPage, StoryPage } from './screens/CustomersPage'
import { DashboardPage } from './screens/DashboardPage'
import { FeaturesPage } from './screens/FeaturesPage'
import { ArticlePage, HelpPage } from './screens/HelpPage'
import { HomePage } from './screens/HomePage'
import { InvoicePage } from './screens/InvoicePage'
import { InvoicesPage } from './screens/InvoicesPage'
import { LegalPage } from './screens/LegalPage'
import { NotFound } from './screens/NotFound'
import { PricingPage } from './screens/PricingPage'
import { ResetPage } from './screens/ResetPage'
import { SetupPage } from './screens/SetupPage'
import { SignInPage } from './screens/SignInPage'
import { SignUpPage } from './screens/SignUpPage'
import { VerifyPage } from './screens/VerifyPage'
import { SiteShell } from './site/SiteShell'
import { StoreProvider, sessionOf, useStore, type Pace } from './state/store'
import { chooseTheme, currentTheme } from './theme'
import { defaultSystem } from 'virtual:polymorph/theme'

interface PublicPage {
  layout: 'page' | 'full'
  page: ReactNode
}

function publicPage(route: Route): PublicPage | null {
  switch (route.name) {
    case 'home':
      return { layout: 'page', page: <HomePage /> }
    case 'features':
      return { layout: 'page', page: <FeaturesPage /> }
    case 'pricing':
      return { layout: 'page', page: <PricingPage /> }
    case 'customers':
      return { layout: 'page', page: <CustomersPage /> }
    case 'story':
      return { layout: 'full', page: <StoryPage key={route.slug} slug={route.slug} /> }
    case 'changelog':
      return { layout: 'full', page: <ChangelogPage /> }
    case 'help':
      return { layout: 'full', page: <HelpPage /> }
    case 'article':
      return { layout: 'full', page: <ArticlePage key={route.slug} slug={route.slug} /> }
    case 'contact':
      return { layout: 'full', page: <ContactPage /> }
    case 'terms':
    case 'privacy':
      return { layout: 'full', page: <LegalPage key={route.name} which={route.name} /> }
    default:
      return null
  }
}

function entryPage(route: Route): ReactNode {
  switch (route.name) {
    case 'signUp':
      return <SignUpPage />
    case 'verify':
      return <VerifyPage />
    case 'signIn':
      return <SignInPage />
    case 'reset':
      return <ResetPage />
    default:
      return null
  }
}

function productPage(route: Route): ReactNode {
  switch (route.name) {
    case 'setup':
      return <SetupPage />
    case 'dashboard':
      return <DashboardPage />
    case 'invoices':
      return <InvoicesPage />
    case 'invoice':
      return <InvoicePage key={route.id} id={route.id} />
    case 'clients':
      return <ClientsPage />
    case 'account':
      return <AccountPage section={route.section} />
    default:
      return null
  }
}

/** Goes to another address once the page has drawn, for a route the visitor may not see. */
function Redirect({ to }: { to: string }) {
  useEffect(() => {
    navigate(to, { replace: true })
  }, [to])
  return null
}

function Routes() {
  const pathname = usePathname()
  const route = matchRoute(pathname)
  const search = useSearch()
  const { state, remember } = useStore()
  const account = sessionOf(state)
  const signedIn = account !== null && account.verified

  // The account's design system and density are worn while it is signed in, and the site's own
  // are worn again once it is not.
  const system = signedIn ? account.preferences.system : null
  const density = signedIn ? account.preferences.density : null
  const worn = useRef(false)
  useEffect(() => {
    if (system !== null) {
      worn.current = true
      if (currentTheme() !== system) void chooseTheme(system)
    } else if (worn.current) {
      worn.current = false
      void chooseTheme(defaultSystem)
    }
  }, [system])
  useEffect(() => {
    setDensityDefault(density)
  }, [density])

  // A product address opened signed out is kept, so signing in lands on it.
  const kept = isProduct(route) && !signedIn ? pathname + search : null
  useEffect(() => {
    if (kept !== null) remember('entry:next', kept)
  }, [kept, remember])

  if (isProduct(route)) {
    if (!signedIn) return <Redirect to={paths.signIn} />
    return (
      <ProductShell route={route} transitionKey={pathname}>
        {productPage(route)}
      </ProductShell>
    )
  }
  if (isEntry(route)) {
    // The code page belongs to an account that is not confirmed yet, so it is never skipped.
    if (signedIn && route.name !== 'verify') {
      return <Redirect to={account.setup.finished ? paths.dashboard : paths.setup} />
    }
    return entryPage(route)
  }
  const shown = publicPage(route)
  if (shown === null) return <NotFound />
  // A page of the changelog is a new arrival, so it starts at its top. A search is not.
  const key = route.name === 'changelog' ? pathname + search : pathname
  return (
    <SiteShell route={route} transitionKey={key} layout={shown.layout}>
      {shown.page}
    </SiteShell>
  )
}

export interface AppProps {
  /** Makes the seed. A test passes one resolved against a fixed instant. */
  makeSeed?: (now: string) => Stored
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<Stored>
  /** How long the product's waits are. A test passes short ones. */
  pace?: Pace
  /** The clock. A test passes a fixed one. */
  clock?: () => string
  /** The source of codes and ids. A test passes a fixed one. */
  random?: () => number
  /** Starts with the product loaded. A test passes it. */
  loaded?: boolean
}

/**
 * Fennel. The router is given once, to `PageTransitions`, so every member link routes through
 * it. One tooltip provider and one toast viewport serve every screen.
 */
export function App({ makeSeed, initial, pace, clock, random, loaded }: AppProps) {
  return (
    <StoreProvider
      makeSeed={makeSeed}
      initial={initial}
      pace={pace}
      clock={clock}
      random={random}
      loaded={loaded}
    >
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </StoreProvider>
  )
}
