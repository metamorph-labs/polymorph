import { PageTransitions, Toaster, TooltipProvider } from '@polymorph/react-ui'

import type { Stored } from './data/types'
import { matchRoute, navigate, usePathname, useSearch, type Route } from './router'
import { ChangelogPage } from './screens/ChangelogPage'
import { ContactPage } from './screens/ContactPage'
import { CustomersPage, StoryPage } from './screens/CustomersPage'
import { FeaturesPage } from './screens/FeaturesPage'
import { ArticlePage, HelpPage } from './screens/HelpPage'
import { HomePage } from './screens/HomePage'
import { LegalPage } from './screens/LegalPage'
import { NotFound } from './screens/NotFound'
import { PricingPage } from './screens/PricingPage'
import { SiteShell } from './site/SiteShell'
import { StoreProvider, type Pace } from './state/store'

interface PublicPage {
  layout: 'page' | 'full'
  page: React.ReactNode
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

function Routes() {
  const pathname = usePathname()
  const route = matchRoute(pathname)
  const search = useSearch()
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
