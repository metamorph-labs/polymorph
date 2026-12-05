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
  Dialog,
  Heading,
  Inline,
  Kbd,
  Menu,
  PageTransitions,
  Stack,
  Text,
  Toaster,
  Tooltip,
  TooltipProvider,
  toast,
  type CommandItem,
} from '@polymorph/react-ui'

import type { Seed } from './data/types'
import { dayText } from './format'
import type { Scheduler } from './logic/engine/runner'
import { useActs } from './parts/acts'
import { chatKey } from './parts/chatKeys'
import { MESSAGE_FIELD } from './parts/Composer'
import { useKeys, usePaletteKey } from './parts/keys'
import { LoadFailed } from './parts/LoadFailed'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { ArtifactPage } from './screens/ArtifactPage'
import { ArtifactsPage } from './screens/ArtifactsPage'
import { ChatPage } from './screens/ChatPage'
import { HistoryPage } from './screens/HistoryPage'
import { LibraryPage } from './screens/LibraryPage'
import { NotFound } from './screens/NotFound'
import { ProjectPage } from './screens/ProjectPage'
import { ProjectsPage } from './screens/ProjectsPage'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import {
  AppProvider,
  artifactOf,
  conversationOf,
  personOf,
  preferencesOf,
  projectOf,
  useApp,
  type AppState,
  type Pace,
} from './state/store'
import { ThemeSwitch } from './ThemeSwitch'
import { ARTIFACT, LIBRARY, SHELL } from './words'

/** How long after G its second key still counts. */
const CHORD_MS = 1500

const CHORDS: Record<string, string> = {
  p: paths.projects,
  h: paths.history(),
  a: paths.artifacts,
  s: paths.settings,
}

interface ScreenProps {
  route: Route
}

function Screen({ route }: ScreenProps) {
  switch (route.name) {
    case 'projects':
      return <ProjectsPage />
    case 'project':
      return <ProjectPage key={route.projectId} projectId={route.projectId} />
    case 'chat':
      return (
        <ChatPage
          key={chatKey(route.projectId, route.conversationId)}
          projectId={route.projectId}
          conversationId={route.conversationId}
        />
      )
    case 'library':
      return (
        <LibraryPage key={route.projectId} projectId={route.projectId} sourceId={route.sourceId} />
      )
    case 'artifacts':
      return <ArtifactsPage />
    case 'artifact':
      return <ArtifactPage key={route.artifactId} artifactId={route.artifactId} />
    case 'history':
      return <HistoryPage />
    case 'settings':
      return <SettingsPage />
    case 'signIn':
    case 'notFound':
      return null
  }
}

/**
 * What the shell's transition is keyed on. A source picked in the library is not a new screen,
 * and a conversation that has just been given its address is the page that started it.
 */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'project':
      return `project:${route.projectId}`
    case 'chat':
      return chatKey(route.projectId, route.conversationId)
    case 'library':
      return `library:${route.projectId}`
    case 'artifact':
      return `artifact:${route.artifactId}`
    default:
      return route.name
  }
}

/** The project a route is inside, when it is inside one. */
function projectIdOf(state: AppState, route: Route): string | undefined {
  switch (route.name) {
    case 'project':
    case 'chat':
    case 'library':
      return route.projectId
    case 'artifact':
      return artifactOf(state, route.artifactId)?.projectId
    default:
      return undefined
  }
}

function useCommands(state: AppState, route: Route): CommandItem[] {
  const words = SHELL.palette
  const here = projectIdOf(state, route)
  const ordered = [...state.projects].sort(
    (first, second) => Number(second.id === here) - Number(first.id === here),
  )
  return [
    ...ordered.map((project): CommandItem => ({
      id: `new:${project.id}`,
      label: words.newChatIn(project.name),
      icon: 'add',
      group: words.actions,
      ...(project.id === (here ?? ordered[0]?.id) ? { hint: 'C' } : {}),
      onSelect: () => navigate(paths.chat(project.id)),
    })),
    ...(
      [
        ['projects', SHELL.navigation.projects, 'home', paths.projects],
        ['history', SHELL.navigation.history, 'time', paths.history()],
        ['artifacts', SHELL.navigation.artifacts, 'artifact', paths.artifacts],
        ['settings', SHELL.navigation.settings, 'settings', paths.settings],
      ] as const
    ).map(([id, label, icon, href]): CommandItem => ({
      id: `go:${id}`,
      label,
      icon,
      group: words.goTo,
      onSelect: () => navigate(href),
    })),
    ...state.projects.map((project): CommandItem => ({
      id: `project:${project.id}`,
      label: project.name,
      icon: project.icon,
      group: words.goTo,
      onSelect: () => navigate(paths.project(project.id)),
    })),
    ...state.conversations
      .filter(
        (conversation) => conversation.archivedAt === null && conversation.messages.length > 0,
      )
      .map((conversation): CommandItem => ({
        id: `chat:${conversation.id}`,
        label: conversation.title,
        icon: 'comment',
        group: words.conversations,
        keywords: [projectOf(state, conversation.projectId)?.name ?? ''],
        onSelect: () => navigate(paths.chat(conversation.projectId, conversation.id)),
      })),
    ...state.sources.map((source): CommandItem => ({
      id: `source:${source.id}`,
      label: source.title,
      icon: 'document',
      group: words.sources,
      keywords: [source.author, LIBRARY.kinds[source.kind]],
      onSelect: () => navigate(paths.library(source.projectId, source.id)),
    })),
    ...state.artifacts.map((artifact): CommandItem => ({
      id: `artifact:${artifact.id}`,
      // Two conversations may each have written an artifact with one title.
      label: state.artifacts.some((other) => other !== artifact && other.title === artifact.title)
        ? `${artifact.title} · ${conversationOf(state, artifact.conversationId)?.title ?? ''}`
        : artifact.title,
      icon: 'artifact',
      group: words.artifacts,
      keywords: [ARTIFACT.kinds[artifact.kind]],
      onSelect: () => navigate(paths.artifact(artifact.id)),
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

/** The list of keys, behind `?` and its button. */
function KeysDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const words = SHELL.keys
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.title}
      description={words.description}
      closeLabel={words.close}
    >
      <Stack gap={5}>
        {words.groups.map((group) => (
          <Stack gap={3} key={group.title}>
            <Heading level={3}>{group.title}</Heading>
            {group.rows.map((row) => (
              <Inline gap={3} align="center" justify="between" key={row.does}>
                <Text>{row.does}</Text>
                <Inline gap={1} align="center">
                  {row.keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </Inline>
              </Inline>
            ))}
          </Stack>
        ))}
      </Stack>
    </Dialog>
  )
}

/**
 * The signed-in app: the workspace's areas, the projects and the pinned conversations down the
 * side, the acts that are always in reach along the top, and the screen the address names.
 */
function Shell({ route }: ScreenProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const { state, dispatch } = useApp()
  const acts = useActs()
  const [palette, setPalette] = useState(false)
  const [keys, setKeys] = useState(false)
  const chord = useRef(0)
  const items = useCommands(state, route)
  const me = personOf(state, state.me)
  const here = projectIdOf(state, route)
  const target = here ?? state.projects[0]?.id
  const newChat = () => {
    if (target === undefined) navigate(paths.projects)
    else navigate(paths.chat(target))
  }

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
        newChat()
        return true
      case '/': {
        // Some keyboards and tools report the question mark as a slash with Shift held.
        if (event.shiftKey) {
          setKeys(true)
          return true
        }
        const field = document.getElementById(MESSAGE_FIELD)
        if (field === null) newChat()
        else field.focus()
        return true
      }
      case '?':
        setKeys(true)
        return true
    }
    return false
  })

  const conversation =
    route.name === 'chat' && route.conversationId !== null
      ? conversationOf(state, route.conversationId)
      : undefined
  const notice =
    conversation === undefined || conversation.archivedAt === null || state.failed ? undefined : (
      <Banner
        tone="warning"
        action={
          <Button
            variant="soft"
            size="sm"
            label={SHELL.banner.restore}
            onClick={() => acts.restore(conversation)}
          />
        }
      >
        {SHELL.banner.archived(dayText(conversation.archivedAt))}
      </Banner>
    )
  const pinned = state.conversations.filter((each) => each.pinned && each.archivedAt === null)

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
        transitionKey={state.failed ? 'failed' : screenKey(route)}
        banner={notice}
        topbar={{
          trailing: (
            <>
              <Tooltip content={SHELL.tips.palette}>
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
              <Tooltip content={SHELL.tips.newChat}>
                <Button variant="soft" icon="add" label={SHELL.topbar.newChat} onClick={newChat} />
              </Tooltip>
              <Menu
                align="end"
                trigger={<AvatarButton name={me.name} label={SHELL.topbar.account(me.name)} />}
                items={[
                  {
                    label: SHELL.topbar.settings,
                    icon: 'settings',
                    onSelect: () => navigate(paths.settings),
                  },
                  { label: SHELL.topbar.keys, icon: 'help', onSelect: () => setKeys(true) },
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
            <AppShell.NavGroup label={SHELL.navigation.workspace}>
              <AppShell.NavItem
                icon="home"
                label={SHELL.navigation.projects}
                href={paths.projects}
                current={route.name === 'projects'}
              />
              <AppShell.NavItem
                icon="time"
                label={SHELL.navigation.history}
                href={paths.history()}
                current={route.name === 'history'}
              />
              <AppShell.NavItem
                icon="artifact"
                label={SHELL.navigation.artifacts}
                href={paths.artifacts}
                current={route.name === 'artifacts' || route.name === 'artifact'}
              />
              <AppShell.NavItem
                icon="settings"
                label={SHELL.navigation.settings}
                href={paths.settings}
                current={route.name === 'settings'}
              />
            </AppShell.NavGroup>
            {/* A workspace that did not load has no projects to list. */}
            {state.projects.length === 0 || state.failed ? null : (
              <AppShell.NavGroup label={SHELL.navigation.yourProjects}>
                {state.projects.map((project) => (
                  <AppShell.NavItem
                    key={project.id}
                    icon={project.icon}
                    label={project.name}
                    href={paths.project(project.id)}
                    current={
                      route.name !== 'artifact' &&
                      here === project.id &&
                      conversation?.pinned !== true
                    }
                  />
                ))}
              </AppShell.NavGroup>
            )}
            {pinned.length === 0 || state.failed ? null : (
              <AppShell.NavGroup label={SHELL.navigation.pinned}>
                {pinned.map((each) => (
                  <AppShell.NavItem
                    key={each.id}
                    icon="pinned"
                    label={each.title}
                    href={paths.chat(each.projectId, each.id)}
                    current={conversation?.id === each.id}
                  />
                ))}
              </AppShell.NavGroup>
            )}
          </>
        }
      >
        {state.failed ? <LoadFailed /> : <Screen route={route} />}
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
      <KeysDialog open={keys} onOpenChange={setKeys} />
    </>
  )
}

/**
 * Which of the three the person sees. Signed out, every address shows the sign-in screen and
 * keeps its own path, so signing in lands on the address that was asked for.
 */
function Routes() {
  const { state } = useApp()
  const route = matchRoute(usePathname())
  const signedIn = state.me !== null
  const leaveSignIn = signedIn && route.name === 'signIn'

  useEffect(() => {
    if (leaveSignIn) navigate(paths.projects, { replace: true })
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
  initial?: Partial<AppState>
  /** How long the waits are. A test passes short ones. */
  pace?: Pace
  /** The clock. A test passes a fixed one. */
  clock?: () => string
  /** The timer replies are written on. A test passes one it steps. */
  scheduler?: Scheduler
}

/**
 * Understory. The router is given once, to `PageTransitions`, so every member link routes
 * through it. One tooltip provider and one toast viewport serve every screen.
 */
export function App({ makeSeed, initial, pace, clock, scheduler }: AppProps) {
  return (
    <AppProvider
      makeSeed={makeSeed}
      initial={initial}
      pace={pace}
      clock={clock}
      scheduler={scheduler}
    >
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </AppProvider>
  )
}
