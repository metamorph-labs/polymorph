import { lazy, Suspense } from 'react'

import { ChunkBoundary } from './ChunkBoundary'
import { isExemplarRoute } from './pages/routes'
import { isRelayRoute } from './relay/routes'
import { useRoute } from './router'

/*
 * Route-level code splitting. The boot bundle holds the router and the theme engine that
 * `themes.ts` runs at startup. Every route is a chunk that loads on first visit. `isRelayRoute`
 * is imported from `relay/routes.ts` rather than the barrel, so the route check does not download
 * Relay.
 *
 * The Suspense fallbacks are `null`, not a styled placeholder. A fallback is a style decision,
 * and the red rules give application code nowhere to make one. A loading route shows a brief
 * empty page that already wears its pairing.
 */
const IndexPage = lazy(() =>
  import('./IndexPage').then((module) => ({ default: module.IndexPage })),
)
const RelayApp = lazy(() => import('./relay').then((module) => ({ default: module.RelayApp })))
const PagesApp = lazy(() => import('./pages').then((module) => ({ default: module.PagesApp })))
const HostedPage = lazy(() => import('./hosted').then((module) => ({ default: module.HostedPage })))

export function App() {
  const route = useRoute()

  /*
   * Relay and the sample pages render their own `<main>`: `AppShell` and `AuthPage` own the
   * page's landmark, and the window is theirs, as a real product's is. So they render outside
   * the `<main>` below, which would give the page two of a landmark that must be unique.
   */
  if (isRelayRoute(route)) {
    return (
      <ChunkBoundary>
        <Suspense fallback={null}>
          <RelayApp route={route} />
        </Suspense>
      </ChunkBoundary>
    )
  }

  if (isExemplarRoute(route)) {
    return (
      <ChunkBoundary>
        <Suspense fallback={null}>
          <PagesApp route={route} />
        </Suspense>
      </ChunkBoundary>
    )
  }

  // The index is the default route: `/` renders it, and so does any unknown path.
  return (
    <main>
      <ChunkBoundary>
        <Suspense fallback={null}>{route === '/hosted' ? <HostedPage /> : <IndexPage />}</Suspense>
      </ChunkBoundary>
    </main>
  )
}
