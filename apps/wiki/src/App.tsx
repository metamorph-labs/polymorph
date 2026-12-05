import { useEffect, useRef, useState } from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import { setMode } from '@polymorph/react'
import {
  AppShell,
  AvatarButton,
  Badge,
  Banner,
  Button,
  Command,
  Link,
  Menu,
  PageTransitions,
  Toaster,
  Tooltip,
  TooltipProvider,
  toast,
  type CommandItem,
} from '@polymorph/react-ui'

import type { Seed } from './data/types'
import { dayText, monthText } from './format'
import { isLive } from './logic/tree'
import { useKeys, usePaletteKey } from './parts/keys'
import { matchRoute, navigate, paths, useParam, usePathname, type Route } from './router'
import { ActivityPage } from './screens/ActivityPage'
import { ArchivePage } from './screens/ArchivePage'
import { EditPage, NewPage } from './screens/EditPage'
import { HelpPage } from './screens/HelpPage'
import { HistoryPage } from './screens/HistoryPage'
import { HomePage } from './screens/HomePage'
import { NotFound } from './screens/NotFound'
import { PeoplePage } from './screens/PeoplePage'
import { PersonPage } from './screens/PersonPage'
import { ReadPage } from './screens/ReadPage'
import { SearchPage } from './screens/SearchPage'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import { SpacePage } from './screens/SpacePage'
import { TemplatesPage } from './screens/TemplatesPage'
import {
  WikiProvider,
  accountOf,
  pageOf,
  personOf,
  useWiki,
  type Pace,
  type WikiState,
} from './state/store'
import { ThemeSwitch } from './ThemeSwitch'
import { SHELL } from './words'

/** How long after G its second key still counts. */
const CHORD_MS = 1500
const DAY_MS = 86_400_000

const CHORDS: Record<string, string> = {
  h: paths.home,
  a: paths.activity,
  p: paths.people,
  t: paths.templates,
  s: paths.settings(),
}

interface ScreenProps {
  route: Route
}

function Screen({ route }: ScreenProps) {
  switch (route.name) {
    case 'home':
      return <HomePage />
    case 'space':
      return <SpacePage key={route.spaceId} spaceId={route.spaceId} pageId={route.pageId} />
    case 'page':
      return <ReadPage key={route.pageId} pageId={route.pageId} />
    case 'edit':
      return <EditPage key={route.pageId} pageId={route.pageId} />
    case 'history':
      return <HistoryPage key={route.pageId} pageId={route.pageId} version={route.version} />
    case 'new':
      return <NewPage />
    case 'search':
      return <SearchPage />
    case 'activity':
      return <ActivityPage />
    case 'people':
      return <PeoplePage />
    case 'person':
      return <PersonPage key={route.personId} personId={route.personId} />
    case 'templates':
      return <TemplatesPage />
    case 'archive':
      return <ArchivePage />
    case 'help':
      return <HelpPage />
    case 'settings':
      return <SettingsPage section={route.section} />
    case 'signIn':
    case 'notFound':
      return null
  }
}

/**
 * What the shell's transition is keyed on. A page picked inside a space's tree, and a version
 * picked in a page's history, are not new screens, so the list keeps its place.
 */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'space':
      return `space:${route.spaceId}`
    case 'page':
    case 'edit':
    case 'history':
      return `${route.name}:${route.pageId}`
    case 'person':
      return `person:${route.personId}`
    case 'settings':
      return `settings:${route.section}`
    default:
      return route.name
  }
}

/** The notice the frame shows for the page being read: archived, an old version, or unconfirmed. */
function useNotice(route: Route) {
  const { state, dispatch, now } = useWiki()
  const version = useParam('v')
  const [hidden, setHidden] = useState<string[]>([])
  if (route.name !== 'page') return undefined
  const page = pageOf(state, route.pageId)
  if (page === undefined) return undefined

  if (page.archivedAt !== null) {
    return (
      <Banner
        tone="warning"
        action={
          <Button
            variant="soft"
            size="sm"
            label={SHELL.banner.restore}
            onClick={() => {
              dispatch({ type: 'unarchive', pageId: page.id })
              toast.success(SHELL.banner.restored, { durationMs: 4000 })
            }}
          />
        }
      >
        {SHELL.banner.archived(dayText(page.archivedAt))}
      </Banner>
    )
  }
  const latest = page.versions[page.versions.length - 1]?.number ?? 1
  const old = page.versions.find((held) => String(held.number) === version)
  if (old !== undefined && old.number !== latest) {
    return (
      <Banner tone="info" action={<Link href={paths.page(page.id)}>{SHELL.banner.current}</Link>}>
        {SHELL.banner.oldVersion(old.number, latest, dayText(old.at))}
      </Banner>
    )
  }
  const months = accountOf(state).preferences.reviewMonths
  const age = new Date(now()).getTime() - new Date(page.reviewedAt).getTime()
  if (age > months * 30.4 * DAY_MS && !hidden.includes(page.id)) {
    return (
      <Banner
        tone="neutral"
        dismissLabel={SHELL.banner.dismiss}
        onDismiss={() => setHidden((held) => [...held, page.id])}
        action={
          <Button
            variant="soft"
            size="sm"
            label={SHELL.banner.confirm}
            onClick={() => {
              dispatch({ type: 'reviewed', pageId: page.id, at: now() })
              toast.success(SHELL.banner.confirmed, { durationMs: 4000 })
            }}
          />
        }
      >
        {SHELL.banner.stale(monthText(page.reviewedAt))}
      </Banner>
    )
  }
  return undefined
}

function useCommands(state: WikiState, route: Route): CommandItem[] {
  const words = SHELL.palette
  const here = route.name === 'page' ? pageOf(state, route.pageId) : undefined
  return [
    {
      id: 'search',
      label: words.searchAll,
      icon: 'search',
      hint: '/',
      group: words.actions,
      onSelect: () => navigate(paths.search()),
    },
    {
      id: 'new',
      label: words.newPage,
      icon: 'add',
      hint: 'C',
      group: words.actions,
      onSelect: () => navigate(paths.create()),
    },
    ...(here === undefined || !isLive(here)
      ? []
      : [
          {
            id: 'edit',
            label: words.editThis,
            icon: 'edit' as const,
            hint: 'E',
            group: words.actions,
            onSelect: () => navigate(paths.edit(here.id)),
          },
          {
            id: 'history',
            label: words.historyOf,
            icon: 'time' as const,
            group: words.actions,
            onSelect: () => navigate(paths.history(here.id)),
          },
        ]),
    ...(
      [
        ['home', SHELL.navigation.home, 'home', paths.home],
        ['activity', SHELL.navigation.activity, 'time', paths.activity],
        ['people', SHELL.navigation.people, 'team', paths.people],
        ['templates', SHELL.navigation.templates, 'duplicate', paths.templates],
        ['archive', SHELL.navigation.archive, 'archive', paths.archive],
        ['help', SHELL.navigation.help, 'help', paths.help],
        ['settings', SHELL.navigation.settings, 'settings', paths.settings()],
      ] as const
    ).map(([id, label, icon, href]): CommandItem => ({
      id: `go:${id}`,
      label,
      icon,
      group: words.goTo,
      onSelect: () => navigate(href),
    })),
    ...state.spaces.map((space): CommandItem => ({
      id: `space:${space.id}`,
      label: space.name,
      icon: space.icon,
      group: SHELL.navigation.spaces,
      onSelect: () => navigate(paths.space(space.id)),
    })),
    ...state.spaces.flatMap((space) =>
      state.pages
        .filter((page) => isLive(page) && page.spaceId === space.id)
        .map((page): CommandItem => ({
          id: `page:${page.id}`,
          label: page.title,
          icon: 'document',
          group: space.name,
          keywords: [space.name, personOf(state, page.updatedBy).name],
          onSelect: () => navigate(paths.page(page.id)),
        })),
    ),
    ...state.people.map((person): CommandItem => ({
      id: `person:${person.id}`,
      label: person.name,
      icon: 'user',
      group: words.people,
      keywords: [person.role, person.team],
      onSelect: () => navigate(paths.person(person.id)),
    })),
    {
      id: 'mode:light',
      label: words.light,
      icon: 'mode-light',
      group: words.appearance,
      onSelect: () => setMode('light'),
    },
    {
      id: 'mode:dark',
      label: words.dark,
      icon: 'mode-dark',
      group: words.appearance,
      onSelect: () => setMode('dark'),
    },
    {
      id: 'mode:system',
      label: words.system,
      icon: 'mode-system',
      group: words.appearance,
      onSelect: () => setMode('system'),
    },
  ]
}

/**
 * The signed-in app: the spaces and the areas down the side, the acts that are always in reach
 * along the top, and the screen the address names. The command palette and the keys reach
 * everything the navigation does.
 */
function Shell({ route }: ScreenProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const { state, dispatch } = useWiki()
  const [palette, setPalette] = useState(false)
  const chord = useRef(0)
  const notice = useNotice(route)
  const items = useCommands(state, route)
  const me = personOf(state, state.me ?? '')

  usePaletteKey(() => setPalette(true))
  useKeys((pressed, event) => {
    if (chord.current !== 0 && event.timeStamp - chord.current < CHORD_MS) {
      chord.current = 0
      const href = CHORDS[pressed]
      if (href === undefined) return false
      navigate(href)
      return true
    }
    switch (pressed) {
      case 'g':
        chord.current = event.timeStamp
        return true
      case 'c':
        navigate(paths.create())
        return true
      case '/':
        navigate(paths.search())
        return true
      case '?':
        navigate(paths.help)
        return true
      case 'e': {
        const page = route.name === 'page' ? pageOf(state, route.pageId) : undefined
        if (page === undefined || !isLive(page)) return false
        navigate(paths.edit(page.id))
        return true
      }
    }
    return false
  })

  const open = route.name === 'page' || route.name === 'edit' || route.name === 'history'
  const openSpace = open ? pageOf(state, route.pageId)?.spaceId : undefined
  const currentSpace = route.name === 'space' ? route.spaceId : openSpace
  const archived = state.pages.filter((page) => !isLive(page)).length

  const signOut = () => {
    dispatch({ type: 'signOut' })
    navigate(paths.signIn, { replace: true })
    toast({ title: SHELL.toasts.signedOut, durationMs: 3000 })
  }

  return (
    <>
      <AppShell
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        resizable
        brand={
          <Badge variant="solid" tone="accent">
            {collapsed ? SHELL.product.charAt(0) : SHELL.product}
          </Badge>
        }
        transitionKey={screenKey(route)}
        banner={notice}
        topbar={{
          trailing: (
            <>
              <Tooltip content={SHELL.keys.palette}>
                <Button
                  variant="ghost"
                  tone="neutral"
                  iconOnly
                  icon="search"
                  label={SHELL.topbar.palette}
                  onClick={() => setPalette(true)}
                />
              </Tooltip>
              <ThemeSwitch words={SHELL.look} modeOrder={['system', 'light', 'dark']} />
              <Tooltip content={SHELL.keys.newPage}>
                <Button
                  variant="soft"
                  icon="add"
                  label={SHELL.topbar.newPage}
                  onClick={() => navigate(paths.create())}
                />
              </Tooltip>
              <Menu
                align="end"
                trigger={<AvatarButton name={me.name} label={SHELL.topbar.account(me.name)} />}
                items={[
                  {
                    label: SHELL.topbar.profile,
                    icon: 'user',
                    onSelect: () => navigate(paths.person(me.id)),
                  },
                  {
                    label: SHELL.topbar.settings,
                    icon: 'settings',
                    onSelect: () => navigate(paths.settings()),
                  },
                  { label: SHELL.topbar.help, icon: 'help', onSelect: () => navigate(paths.help) },
                  { kind: 'separator' },
                  { label: SHELL.topbar.signOut, icon: 'signout', onSelect: signOut },
                ]}
              />
            </>
          ),
        }}
        sidebarFooter={<AppShell.UserCard name={me.name} detail={me.role} />}
        sidebar={
          <>
            <AppShell.NavGroup label={SHELL.navigation.wiki}>
              <AppShell.NavItem
                icon="home"
                label={SHELL.navigation.home}
                href={paths.home}
                current={route.name === 'home'}
              />
              <AppShell.NavItem
                icon="search"
                label={SHELL.navigation.search}
                href={paths.search()}
                current={route.name === 'search'}
              />
              <AppShell.NavItem
                icon="time"
                label={SHELL.navigation.activity}
                href={paths.activity}
                current={route.name === 'activity'}
              />
              <AppShell.NavItem
                icon="team"
                label={SHELL.navigation.people}
                href={paths.people}
                current={route.name === 'people' || route.name === 'person'}
              />
            </AppShell.NavGroup>
            <AppShell.NavGroup label={SHELL.navigation.spaces}>
              {state.spaces.map((space) => (
                <AppShell.NavItem
                  key={space.id}
                  icon={space.icon}
                  label={space.name}
                  href={paths.space(space.id)}
                  current={currentSpace === space.id}
                />
              ))}
            </AppShell.NavGroup>
            <AppShell.NavGroup label={SHELL.navigation.more}>
              <AppShell.NavItem
                icon="duplicate"
                label={SHELL.navigation.templates}
                href={paths.templates}
                current={route.name === 'templates'}
              />
              <AppShell.NavItem
                icon="archive"
                label={SHELL.navigation.archive}
                href={paths.archive}
                current={route.name === 'archive'}
                end={archived === 0 ? undefined : <Badge>{String(archived)}</Badge>}
              />
              <AppShell.NavItem
                icon="help"
                label={SHELL.navigation.help}
                href={paths.help}
                current={route.name === 'help'}
              />
              <AppShell.NavItem
                icon="settings"
                label={SHELL.navigation.settings}
                href={paths.settings()}
                current={route.name === 'settings'}
              />
            </AppShell.NavGroup>
          </>
        }
      >
        <Screen route={route} />
      </AppShell>
      <Command
        open={palette}
        onOpenChange={setPalette}
        items={items}
        label={SHELL.palette.label}
        placeholder={SHELL.palette.placeholder}
        emptyMessage={SHELL.palette.empty}
        escapeHint={SHELL.palette.escape}
      />
    </>
  )
}

/**
 * Which of the three the person sees. Signed out, every address shows the sign-in screen and
 * keeps its own path, so signing in lands on the address that was asked for.
 */
function Routes() {
  const { state } = useWiki()
  const route = matchRoute(usePathname())
  const signedIn = state.me !== null
  const leaveSignIn = signedIn && route.name === 'signIn'
  const start = accountOf(state).preferences

  useEffect(() => {
    if (!leaveSignIn) return
    const href =
      start.startPage === 'activity'
        ? paths.activity
        : start.startPage === 'space'
          ? paths.space(start.homeSpace)
          : paths.home
    navigate(href, { replace: true })
  }, [leaveSignIn, start.startPage, start.homeSpace])

  // The stored preference is what the document wears, including after a reset puts it back.
  const density = start.density
  useEffect(() => {
    setDensityDefault(density === 'system' ? null : density)
  }, [density])

  if (!signedIn) return <SignInPage />
  if (leaveSignIn) return null
  if (route.name === 'notFound') return <NotFound />
  return <Shell route={route} />
}

export interface AppProps {
  /** Makes the seed. A test passes one resolved against a fixed instant. */
  makeSeed?: (now: string) => Seed
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<WikiState>
  /** How long the wiki's waits are. A test passes short ones. */
  pace?: Pace
  /** The clock. A test passes a fixed one. */
  clock?: () => string
}

/**
 * Brindle. The router is given once, to `PageTransitions`, so every member link routes through
 * it. One tooltip provider and one toast viewport serve every screen.
 */
export function App({ makeSeed, initial, pace, clock }: AppProps) {
  return (
    <WikiProvider makeSeed={makeSeed} initial={initial} pace={pace} clock={clock}>
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </WikiProvider>
  )
}
