import { getPalette, getSystem, type ModePreference } from '@polymorph/theme'
import { AppShell, Button } from '@polymorph/react-ui'
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'

import { ChunkBoundary } from './ChunkBoundary'
import { Brand } from './harness/Brand'
import { RepositoryLink } from './harness/RepositoryLink'
import { RouteAnnouncer } from './harness/RouteAnnouncer'
import {
  ComponentDetailPage,
  ComponentsPage,
  GuidePage,
  GuidesPage,
  HomePage,
  InstallPage,
  MotionPage,
  NotFoundPage,
  PrinciplesPage,
  StartPage,
  StudioPage,
  SystemsPage,
  TestingPage,
  TokensPage,
} from './pages'
import { useRoute } from './router'
import { SiteFooter } from './shell/SiteFooter'
import { ENTRY_PAGES } from './shell/GuideNav'
import { ThemeControl } from './shell/ThemeControl'
import { SITE } from './site'
import { SiteSearch } from './SiteSearch'
import { DEFAULT_SYSTEM, findSystem, selectPalette, selectSystem } from './themes'

/**
 * The first-level sections, in the order the top bar draws them. The Get started page and the
 * install reference are the first of the guides, so the Guides section is current on them.
 */
const SECTIONS = [
  { path: '/guides', label: 'Guides', pages: ENTRY_PAGES.map((page) => page.path) },
  { path: '/components', label: 'Components', pages: [] },
  { path: '/studio', label: 'Studio', pages: [] },
] as const

function inSection(path: string, section: (typeof SECTIONS)[number]): boolean {
  return (
    path === section.path ||
    path.startsWith(`${section.path}/`) ||
    (section.pages as readonly string[]).includes(path)
  )
}

/**
 * What a route draws and which content layout the shell gives it. `'page'` is
 * the shell's bounded reading surface, for a page composed from members with no
 * archetype around it. `'full'` gives the region to a page archetype, which
 * brings its own measure and padding. A route that fills the region, as Studio
 * does, has no footer under it, because the region does not scroll there.
 */
interface Route {
  layout: 'page' | 'full'
  page: ReactNode
  footer?: boolean
}

function initialSystem(): string {
  return getSystem() ?? DEFAULT_SYSTEM
}

function initialPalette(): string {
  return getPalette() ?? findSystem(initialSystem()).defaultPalette
}

/** How many frames a fragment's section is looked for before the address is taken to name none. */
const SEEK_FRAMES = 240

export function App() {
  const path = useRoute()
  // A pairing is two decisions, held here because two pages read the system
  // (its axes on the tokens page, its temperament on the motion page).
  // `selectSystem` decides which palette a system change moves to.
  const [system, setSystemState] = useState(initialSystem)
  const [palette, setPaletteState] = useState(initialPalette)
  // The theme panel's ModeSwitch reads the document's preference itself. The
  // shell keeps no copy of the mode.
  const onModeChange = (_mode: ModePreference) => {}

  const [searching, setSearching] = useState(false)
  const chooseSystem = (next: string) => {
    setSystemState(next)
    setPaletteState(selectSystem(next))
  }

  // The shell's content region is the page's scroll container, and it keeps
  // its offset when the route changes, because the region is not remounted. A
  // new page starts at its top. The first page is the exception: it keeps the
  // offset the reader gave the saved page (`main.tsx`).
  //
  // An address with a fragment goes to its section. The browser read the
  // fragment before the application drew anything, and a page's chunk or a
  // guide's text may still be loading, so the section is looked for on each
  // frame until it is drawn, for a few seconds.
  const visited = useRef(false)
  useEffect(() => {
    const first = !visited.current
    visited.current = true
    const fragment = window.location.hash.slice(1)
    if (fragment === '') {
      if (!first) document.getElementById('content')?.scrollTo(0, 0)
      return
    }
    let id = fragment
    try {
      id = decodeURIComponent(fragment)
    } catch {
      // A fragment that is not valid percent-encoding is looked up as written.
    }
    let frame = 0
    let frames = 0
    const seek = () => {
      const section = document.getElementById(id)
      if (section) section.scrollIntoView()
      else if (++frames < SEEK_FRAMES) frame = requestAnimationFrame(seek)
    }
    seek()
    return () => cancelAnimationFrame(frame)
  }, [path])

  const route = ((): Route => {
    if (path === '/') return { layout: 'page', page: <HomePage /> }
    if (path === '/components') return { layout: 'full', page: <ComponentsPage /> }
    if (path.startsWith('/components/')) {
      return {
        layout: 'full',
        page: (
          <ComponentDetailPage
            slug={path.slice('/components/'.length)}
            system={system}
            palette={palette}
          />
        ),
      }
    }
    if (path === '/guides') return { layout: 'full', page: <GuidesPage /> }
    if (path.startsWith('/guides/')) {
      return { layout: 'full', page: <GuidePage slug={path.slice('/guides/'.length)} /> }
    }
    if (path === '/tokens') return { layout: 'page', page: <TokensPage system={system} /> }
    if (path === '/systems') {
      return {
        layout: 'page',
        page: <SystemsPage system={system} onSystemChange={chooseSystem} />,
      }
    }
    if (path === '/motion') return { layout: 'page', page: <MotionPage system={system} /> }
    if (path === '/principles') return { layout: 'page', page: <PrinciplesPage /> }
    if (path === '/start') return { layout: 'full', page: <StartPage /> }
    if (path === '/install') return { layout: 'full', page: <InstallPage /> }
    if (path === '/testing') return { layout: 'page', page: <TestingPage /> }
    if (path === '/studio') return { layout: 'full', page: <StudioPage />, footer: false }
    return { layout: 'page', page: <NotFoundPage /> }
  })()

  return (
    <AppShell
      navigation="top"
      contentLayout={route.layout}
      transitionKey={path}
      brand={<Brand name={SITE.name} />}
      sidebar={
        <>
          {/* `href`, not `onSelect`. With an `href`, NavItem renders an `<a>`
              (link.md), so a row can be middle-clicked, cmd-clicked and copied
              like any other link. A plain click stays on the page because
              `interceptLinks` routes it. */}
          {SECTIONS.map((item) => (
            <AppShell.NavItem
              key={item.path}
              label={item.label}
              current={inSection(path, item)}
              href={item.path}
            />
          ))}
        </>
      }
      topbar={{
        leading: <Brand name={SITE.name} inTopbar />,
        trailing: (
          <>
            <Button
              variant="ghost"
              tone="neutral"
              icon="search"
              iconOnly
              label="Search"
              onClick={() => {
                setSearching(true)
              }}
            />
            <ThemeControl
              system={system}
              palette={palette}
              onSystemChange={chooseSystem}
              onPaletteChange={(next) => {
                setPaletteState(next)
                selectPalette(system, next)
              }}
              onModeChange={onModeChange}
            />
            <RepositoryLink />
          </>
        ),
      }}
    >
      <SiteSearch open={searching} onOpenChange={setSearching} />
      <RouteAnnouncer />
      <ChunkBoundary>
        <Suspense fallback={null}>
          {route.page}
          {route.footer === false ? null : <SiteFooter inset={route.layout === 'full'} />}
        </Suspense>
      </ChunkBoundary>
    </AppShell>
  )
}
