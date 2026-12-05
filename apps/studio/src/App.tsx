import { useEffect, useRef, useState } from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import { setMode } from '@polymorph/react'
import {
  AppShell,
  AvatarButton,
  Badge,
  Button,
  Command,
  Dialog,
  Inline,
  Kbd,
  Menu,
  PageTransitions,
  Stack,
  Table,
  Text,
  Toaster,
  Tooltip,
  TooltipProvider,
  toast,
  type CommandItem,
} from '@polymorph/react-ui'

import type { Seed } from './data/types'
import { useKeys, usePaletteKey } from './parts/keys'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { AlbumsPage } from './screens/AlbumsPage'
import { EditPage } from './screens/EditPage'
import { EpisodePage } from './screens/EpisodePage'
import { EpisodesPage } from './screens/EpisodesPage'
import { HomePage } from './screens/HomePage'
import { LibraryPage } from './screens/LibraryPage'
import { NewEpisodePage } from './screens/NewEpisodePage'
import { NotFound } from './screens/NotFound'
import { PhotoPage } from './screens/PhotoPage'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import { UploadPage } from './screens/UploadPage'
import {
  StudioProvider,
  livePictures,
  personOf,
  preferencesOf,
  useStudio,
  type Pace,
  type StudioState,
} from './state/store'
import { ThemeSwitch } from './ThemeSwitch'
import { EPISODES, SHELL } from './words'

/** How long after G its second key still counts. */
const CHORD_MS = 1500
/** How often the studio looks for a scheduled episode whose time has come. */
const RELEASE_CHECK_MS = 15_000

const CHORDS: Record<string, string> = {
  h: paths.home,
  l: paths.library(),
  a: paths.albums(),
  e: paths.episodes,
  s: paths.settings(),
}

interface ScreenProps {
  route: Route
}

function Screen({ route }: ScreenProps) {
  switch (route.name) {
    case 'home':
      return <HomePage />
    case 'library':
      return <LibraryPage />
    case 'add':
      return <UploadPage />
    case 'photo':
      return <PhotoPage key={route.pictureId} pictureId={route.pictureId} />
    case 'edit':
      return <EditPage key={route.pictureId} pictureId={route.pictureId} />
    case 'albums':
      return <AlbumsPage albumId={route.albumId} />
    case 'episodes':
      return <EpisodesPage />
    case 'newEpisode':
      return <NewEpisodePage />
    case 'episode':
      return <EpisodePage key={route.episodeId} episodeId={route.episodeId} />
    case 'settings':
      return <SettingsPage section={route.section} />
    case 'signIn':
    case 'notFound':
      return null
  }
}

/**
 * What the shell's transition is keyed on. An album picked in the list beside it is not a new
 * screen, so the list keeps its place.
 */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'photo':
    case 'edit':
      return `${route.name}:${route.pictureId}`
    case 'episode':
      return `episode:${route.episodeId}`
    case 'settings':
      return `settings:${route.section}`
    default:
      return route.name
  }
}

/** A scheduled episode goes out by itself when its time comes, while the studio is open. */
function useReleases(): void {
  const { state, dispatch, now } = useStudio()
  const out = useRef(new Set<string>())
  const episodes = state.episodes
  useEffect(() => {
    const check = () => {
      const at = now()
      for (const episode of episodes) {
        if (
          episode.state !== 'scheduled' ||
          episode.publishAt === null ||
          episode.publishAt > at ||
          out.current.has(`${episode.id}:${episode.publishAt}`)
        ) {
          continue
        }
        out.current.add(`${episode.id}:${episode.publishAt}`)
        dispatch({
          type: 'patchEpisode',
          id: episode.id,
          patch: { state: 'published', publishedAt: episode.publishAt, publishAt: null },
          at,
          log: 'published',
        })
        toast.success(EPISODES.release.arrived(episode.title), { durationMs: 6000 })
      }
    }
    check()
    const timer = window.setInterval(check, RELEASE_CHECK_MS)
    return () => window.clearInterval(timer)
  }, [episodes, dispatch, now])
}

function commandsOf(state: StudioState, openShortcuts: () => void): CommandItem[] {
  const words = SHELL.palette
  return [
    {
      id: 'add',
      label: words.addPictures,
      icon: 'upload',
      hint: 'U',
      group: words.actions,
      onSelect: () => navigate(paths.add()),
    },
    {
      id: 'new-episode',
      label: words.newEpisode,
      icon: 'add',
      group: words.actions,
      onSelect: () => navigate(paths.newEpisode),
    },
    {
      id: 'shortcuts',
      label: words.shortcuts,
      icon: 'help',
      hint: '?',
      group: words.actions,
      onSelect: openShortcuts,
    },
    ...(
      [
        ['home', SHELL.navigation.home, 'home', paths.home],
        ['library', SHELL.navigation.library, 'folder', paths.library()],
        ['albums', SHELL.navigation.albums, 'duplicate', paths.albums()],
        ['episodes', SHELL.navigation.episodes, 'record', paths.episodes],
        ['settings', SHELL.navigation.settings, 'settings', paths.settings()],
      ] as const
    ).map(([id, label, icon, href]): CommandItem => ({
      id: `go:${id}`,
      label,
      icon,
      group: words.goTo,
      onSelect: () => navigate(href),
    })),
    ...state.episodes.map((episode): CommandItem => ({
      id: `episode:${episode.id}`,
      label: words.episode(episode.number, episode.title),
      icon: 'record',
      group: words.episodes,
      keywords: [EPISODES.state[episode.state], ...episode.guests],
      onSelect: () => navigate(paths.episode(episode.id)),
    })),
    ...state.albums.map((album): CommandItem => ({
      id: `album:${album.id}`,
      label: album.name,
      icon: 'folder',
      group: words.albums,
      onSelect: () => navigate(paths.albums(album.id)),
    })),
    ...livePictures(state).map((picture): CommandItem => ({
      id: `picture:${picture.id}`,
      label: picture.name,
      icon: 'document',
      group: words.pictures,
      keywords: picture.tags,
      onSelect: () => navigate(paths.photo(picture.id)),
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

interface ShortcutsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Every key the studio answers to, by where it works. */
function Shortcuts({ open, onOpenChange }: ShortcutsProps) {
  const words = SHELL.shortcuts
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.title}
      description={words.description}
      closeLabel={words.close}
      footer={
        <Button
          variant="outline"
          tone="neutral"
          label={words.close}
          onClick={() => onOpenChange(false)}
        />
      }
    >
      <Stack gap={5}>
        {words.groups.map((group) => (
          <Table key={group.title} caption={group.title} captionVisible>
            <Table.Body>
              {group.keys.map((row) => (
                <Table.Row key={row.what}>
                  <Table.Cell>
                    <Inline gap={1} align="center">
                      {row.keys.map((key, index) => (
                        <Inline key={key} gap={1} align="center">
                          {index > 0 && 'chord' in row ? (
                            <Text size="sm" tone="secondary">
                              {words.then}
                            </Text>
                          ) : null}
                          <Kbd>{key}</Kbd>
                        </Inline>
                      ))}
                    </Inline>
                  </Table.Cell>
                  <Table.Cell>{row.what}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        ))}
      </Stack>
    </Dialog>
  )
}

/**
 * The signed-in app: the library and the show down the side, the acts that are always in reach
 * along the top, and the screen the address names. The command palette and the keys reach
 * everything the navigation does.
 */
function Shell({ route }: ScreenProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const { state, dispatch } = useStudio()
  const [palette, setPalette] = useState(false)
  const [shortcuts, setShortcuts] = useState(false)
  const chord = useRef(0)
  const me = personOf(state, state.me ?? '')
  const deleted = state.pictures.length - livePictures(state).length
  useReleases()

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
      case 'u':
        navigate(paths.add())
        return true
      case '?':
        setShortcuts(true)
        return true
    }
    return false
  })

  const signOut = () => {
    dispatch({ type: 'signOut' })
    navigate(paths.signIn, { replace: true })
    toast({ title: SHELL.toasts.signedOut, durationMs: 3000 })
  }
  const inLibrary =
    route.name === 'library' ||
    route.name === 'add' ||
    route.name === 'photo' ||
    route.name === 'edit'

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
              <Tooltip content={SHELL.keys.add}>
                <Button
                  variant="soft"
                  icon="upload"
                  label={SHELL.topbar.add}
                  onClick={() => navigate(paths.add())}
                />
              </Tooltip>
              <Menu
                align="end"
                trigger={<AvatarButton name={me.name} label={SHELL.topbar.account(me.name)} />}
                items={[
                  {
                    label: SHELL.topbar.settings,
                    icon: 'settings',
                    onSelect: () => navigate(paths.settings()),
                  },
                  {
                    label: SHELL.topbar.shortcuts,
                    icon: 'help',
                    kbd: '?',
                    onSelect: () => setShortcuts(true),
                  },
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
            <AppShell.NavGroup label={SHELL.navigation.studio}>
              <AppShell.NavItem
                icon="home"
                label={SHELL.navigation.home}
                href={paths.home}
                current={route.name === 'home'}
              />
              <AppShell.NavItem
                icon="folder"
                label={SHELL.navigation.library}
                href={paths.library()}
                current={inLibrary}
                end={deleted === 0 ? undefined : <Badge>{String(deleted)}</Badge>}
              />
              <AppShell.NavItem
                icon="duplicate"
                label={SHELL.navigation.albums}
                href={paths.albums()}
                current={route.name === 'albums'}
              />
            </AppShell.NavGroup>
            <AppShell.NavGroup label={SHELL.navigation.show}>
              <AppShell.NavItem
                icon="record"
                label={SHELL.navigation.episodes}
                href={paths.episodes}
                current={route.name === 'episodes' || route.name === 'episode'}
              />
              <AppShell.NavItem
                icon="add"
                label={SHELL.navigation.newEpisode}
                href={paths.newEpisode}
                current={route.name === 'newEpisode'}
              />
            </AppShell.NavGroup>
            <AppShell.NavGroup label={SHELL.navigation.more}>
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
        items={commandsOf(state, () => setShortcuts(true))}
        label={SHELL.palette.label}
        placeholder={SHELL.palette.placeholder}
        emptyMessage={SHELL.palette.empty}
        escapeHint={SHELL.palette.escape}
      />
      <Shortcuts open={shortcuts} onOpenChange={setShortcuts} />
    </>
  )
}

/**
 * Which of the three the person sees. Signed out, every address shows the sign-in screen and
 * keeps its own path, so signing in lands on the address that was asked for.
 */
function Routes() {
  const { state } = useStudio()
  const route = matchRoute(usePathname())
  const signedIn = state.me !== null
  const leaveSignIn = signedIn && route.name === 'signIn'

  useEffect(() => {
    if (leaveSignIn) navigate(paths.home, { replace: true })
  }, [leaveSignIn])

  // The stored preference is what the document wears, including after a reset puts it back.
  const density = preferencesOf(state).density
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
  initial?: Partial<StudioState>
  /** How long the studio's waits are. A test passes short ones. */
  pace?: Pace
  /** The clock. A test passes a fixed one. */
  clock?: () => string
}

/**
 * Fernlight. The router is given once, to `PageTransitions`, so every member link routes through
 * it. One tooltip provider and one toast viewport serve every screen.
 */
export function App({ makeSeed, initial, pace, clock }: AppProps) {
  return (
    <StudioProvider makeSeed={makeSeed} initial={initial} pace={pace} clock={clock}>
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </StudioProvider>
  )
}
