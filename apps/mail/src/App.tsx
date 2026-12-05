import { useEffect, useRef, useState } from 'react'

import { setMode } from '@polymorph/react'
import {
  AppShell,
  Badge,
  Banner,
  Button,
  Command,
  Menu,
  PageTransitions,
  Toaster,
  Tooltip,
  TooltipProvider,
  toast,
  type CommandItem,
  type IconRole,
} from '@polymorph/react-ui'

import type { Seed } from './data/types'
import { countText, dayText } from './format'
import { unreadIn } from './logic/mailbox'
import { useKeys, usePaletteKey } from './parts/keys'
import { SelectionBar } from './parts/SelectionBar'
import { Shortcuts } from './parts/Shortcuts'
import {
  FOLDERS,
  INBOX,
  matchRoute,
  navigate,
  paths,
  usePathname,
  type Folder,
  type Route,
} from './router'
import { ComposePage } from './screens/ComposePage'
import { ContactPage } from './screens/ContactPage'
import { ContactsPage } from './screens/ContactsPage'
import { MailboxPage } from './screens/MailboxPage'
import { NotFound } from './screens/NotFound'
import { SearchPage } from './screens/SearchPage'
import { SettingsFiltersPage } from './screens/SettingsFiltersPage'
import { SettingsLabelsPage } from './screens/SettingsLabelsPage'
import { SettingsPage } from './screens/SettingsPage'
import { SettingsRepliesPage } from './screens/SettingsRepliesPage'
import { SignInPage } from './screens/SignInPage'
import { ThreadPage } from './screens/ThreadPage'
import { useCommands } from './state/commands'
import { PickerProvider } from './state/mailbox'
import {
  MailProvider,
  isAway,
  useMail,
  writtenDrafts,
  type Happening,
  type MailState,
  type Pace,
} from './state/store'
import { ThemeSwitch } from './ThemeSwitch'
import { SHELL } from './words'

const FOLDER_ICON: Record<Folder, IconRole> = {
  inbox: 'inbox',
  starred: 'favorite',
  snoozed: 'time',
  drafts: 'edit',
  scheduled: 'calendar',
  sent: 'send',
  archive: 'archive',
  trash: 'delete',
  all: 'mail',
}

/** How long after G its second key still counts. */
const CHORD_MS = 1500

const CHORDS: Record<string, string> = {
  i: paths.inbox,
  s: paths.folder('starred'),
  d: paths.folder('drafts'),
  t: paths.folder('sent'),
  c: paths.contacts,
}

interface ScreenProps {
  route: Route
}

function Screen({ route }: ScreenProps) {
  switch (route.name) {
    case 'mail':
      return <MailboxPage view={route.view} conversationId={route.conversationId} />
    case 'compose':
      return <ComposePage draftId={route.draftId} />
    case 'search':
      return <SearchPage />
    case 'thread':
      return <ThreadPage conversationId={route.conversationId} />
    case 'contacts':
      return <ContactsPage />
    case 'contact':
      return <ContactPage contactId={route.contactId} />
    case 'settings':
      switch (route.section) {
        case 'general':
          return <SettingsPage />
        case 'labels':
          return <SettingsLabelsPage />
        case 'replies':
          return <SettingsRepliesPage />
        default:
          return <SettingsFiltersPage />
      }
    case 'signIn':
    case 'notFound':
      return <NotFound />
  }
}

/**
 * What the shell's transition is keyed on. A conversation opened inside a view is not a new
 * screen, so the list keeps its place.
 */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'mail':
      return route.view.kind === 'folder'
        ? `mail:${route.view.folder}`
        : `label:${route.view.labelId}`
    case 'compose':
      return `compose:${route.draftId}`
    case 'thread':
      return `thread:${route.conversationId}`
    case 'contact':
      return `contact:${route.contactId}`
    case 'settings':
      return `settings:${route.section}`
    default:
      return route.name
  }
}

/**
 * The signed-in app: the folders, the labels and the other areas down the side, the acts that
 * are always in reach along the top, and the screen the address names. The command palette and
 * the keys reach everything the navigation does.
 */
function Shell({ route }: ScreenProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const mail = useMail()
  const { state, dispatch, now } = mail
  const commands = useCommands()
  const [palette, setPalette] = useState(false)
  const [shortcuts, setShortcuts] = useState(false)
  const [awayHidden, setAwayHidden] = useState(false)
  const chord = useRef(0)
  const key = screenKey(route)

  // Ticks belong to the view they were made in.
  useEffect(() => {
    dispatch({ type: 'select', ids: [] })
  }, [key, dispatch])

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
        commands.compose()
        return true
      case '/':
        navigate(paths.search)
        return true
      case '?':
        setShortcuts(true)
        return true
    }
    return false
  })

  const view = route.name === 'mail' ? route.view : null
  const unread = unreadIn(state.conversations, INBOX, now, state.account)
  const counts: Partial<Record<Folder, number>> = {
    inbox: unread,
    drafts: writtenDrafts(state).length,
  }
  const persona = state.persona
  const preferences = state.preferences
  const away = isAway(preferences, now)

  const checkMail = () => {
    if (!mail.fetchNext()) toast({ title: SHELL.happened.nothing, durationMs: 3000 })
  }
  const signOut = () => {
    dispatch({ type: 'signOut' })
    navigate(paths.signIn, { replace: true })
  }

  const items: CommandItem[] = [
    {
      id: 'compose',
      label: SHELL.topbar.compose,
      icon: 'edit',
      hint: 'C',
      group: SHELL.palette.actions,
      onSelect: () => commands.compose(),
    },
    {
      id: 'check',
      label: SHELL.palette.checkMail,
      icon: 'refresh',
      group: SHELL.palette.actions,
      onSelect: checkMail,
    },
    {
      id: 'search',
      label: SHELL.palette.searchFor,
      icon: 'search',
      hint: '/',
      group: SHELL.palette.actions,
      onSelect: () => navigate(paths.search),
    },
    {
      id: 'keys',
      label: SHELL.topbar.shortcuts,
      icon: 'key',
      hint: '?',
      group: SHELL.palette.actions,
      onSelect: () => setShortcuts(true),
    },
    ...FOLDERS.map((folder): CommandItem => ({
      id: `folder:${folder}`,
      label: SHELL.folders[folder],
      icon: FOLDER_ICON[folder],
      group: SHELL.palette.goTo,
      onSelect: () => navigate(paths.folder(folder)),
    })),
    {
      id: 'contacts',
      label: SHELL.navigation.contacts,
      icon: 'team',
      group: SHELL.palette.goTo,
      onSelect: () => navigate(paths.contacts),
    },
    {
      id: 'settings',
      label: SHELL.navigation.settings,
      icon: 'settings',
      group: SHELL.palette.goTo,
      onSelect: () => navigate(paths.settings()),
    },
    ...state.labels.map((label): CommandItem => ({
      id: `label:${label.id}`,
      label: label.name,
      icon: 'tag',
      group: SHELL.palette.labels,
      onSelect: () => navigate(paths.label(label.id)),
    })),
    {
      id: 'mode:light',
      label: SHELL.palette.light,
      icon: 'mode-light',
      group: SHELL.palette.appearance,
      onSelect: () => setMode('light'),
    },
    {
      id: 'mode:dark',
      label: SHELL.palette.dark,
      icon: 'mode-dark',
      group: SHELL.palette.appearance,
      onSelect: () => setMode('dark'),
    },
    {
      id: 'mode:system',
      label: SHELL.palette.system,
      icon: 'mode-system',
      group: SHELL.palette.appearance,
      onSelect: () => setMode('system'),
    },
    ...state.contacts.map((contact): CommandItem => ({
      id: `write:${contact.id}`,
      label: contact.name,
      icon: 'user',
      keywords: [contact.email, contact.company],
      group: SHELL.palette.people,
      onSelect: () => commands.compose([{ name: contact.name, email: contact.email }]),
    })),
  ]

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
        transitionKey={key}
        banner={
          away && !awayHidden && preferences !== null ? (
            <Banner
              tone="warning"
              dismissLabel={SHELL.away.dismiss}
              onDismiss={() => setAwayHidden(true)}
              action={
                <Button
                  variant="outline"
                  tone="neutral"
                  size="sm"
                  label={SHELL.away.turnOff}
                  onClick={() => {
                    dispatch({
                      type: 'preferences',
                      patch: { outOfOffice: { ...preferences.outOfOffice, on: false } },
                    })
                    toast({ title: SHELL.away.turnedOff, durationMs: 4000 })
                  }}
                />
              }
            >
              {SHELL.away.on(dayText(preferences.outOfOffice.end))}
            </Banner>
          ) : undefined
        }
        dock={
          route.name === 'mail' && state.selection.length > 0 ? (
            <SelectionBar view={route.view} conversationId={route.conversationId} />
          ) : undefined
        }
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
              <Tooltip content={SHELL.keys.compose}>
                <Button
                  icon="edit"
                  label={SHELL.topbar.compose}
                  onClick={() => commands.compose()}
                />
              </Tooltip>
              <Menu
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    tone="neutral"
                    iconOnly
                    icon="user"
                    label={SHELL.topbar.account}
                  />
                }
                items={[
                  {
                    label: SHELL.topbar.shortcuts,
                    icon: 'key',
                    onSelect: () => setShortcuts(true),
                  },
                  {
                    label: SHELL.topbar.settings,
                    icon: 'settings',
                    onSelect: () => navigate(paths.settings()),
                  },
                  { label: SHELL.topbar.signOut, icon: 'signout', onSelect: signOut },
                ]}
              />
            </>
          ),
        }}
        sidebarFooter={
          persona === null ? undefined : (
            <AppShell.UserCard name={persona.name} detail={persona.accounts.work.email} />
          )
        }
        sidebar={
          <>
            <AppShell.NavGroup label={SHELL.navigation.mail}>
              {FOLDERS.map((folder) => {
                const count = counts[folder] ?? 0
                return (
                  <AppShell.NavItem
                    key={folder}
                    icon={FOLDER_ICON[folder]}
                    label={SHELL.folders[folder]}
                    href={paths.folder(folder)}
                    current={view?.kind === 'folder' && view.folder === folder}
                    end={
                      count === 0 ? undefined : (
                        <Badge tone={folder === 'inbox' ? 'accent' : 'neutral'}>
                          {countText(count)}
                        </Badge>
                      )
                    }
                  />
                )
              })}
            </AppShell.NavGroup>
            {state.labels.length === 0 ? null : (
              <AppShell.NavGroup label={SHELL.navigation.labels}>
                {state.labels.map((label) => (
                  <AppShell.NavItem
                    key={label.id}
                    icon="tag"
                    label={label.name}
                    href={paths.label(label.id)}
                    current={view?.kind === 'label' && view.labelId === label.id}
                  />
                ))}
              </AppShell.NavGroup>
            )}
            <AppShell.NavGroup label={SHELL.navigation.more}>
              <AppShell.NavItem
                icon="team"
                label={SHELL.navigation.contacts}
                href={paths.contacts}
                current={route.name === 'contacts' || route.name === 'contact'}
              />
              <AppShell.NavItem
                icon="search"
                label={SHELL.navigation.search}
                href={paths.search}
                current={route.name === 'search'}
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
      <Shortcuts open={shortcuts} onOpenChange={setShortcuts} />
    </>
  )
}

/**
 * Which of the two the person sees. Signed out, every address shows the sign-in screen and keeps
 * its own path, so signing in lands on the address that was asked for.
 */
function Routes() {
  const { state } = useMail()
  const route = matchRoute(usePathname())
  const leaveSignIn = state.signedIn && route.name === 'signIn'

  useEffect(() => {
    if (leaveSignIn) navigate(paths.inbox, { replace: true })
  }, [leaveSignIn])

  if (!state.signedIn) return <SignInPage />
  if (leaveSignIn) return null
  return <Shell route={route} />
}

/** Says what happened by itself: a message left after its undo window, or one arrived. */
function happened(happening: Happening): void {
  const open = () => navigate(paths.thread(happening.conversationId))
  if (happening.kind === 'sent') {
    toast({
      tone: 'success',
      title: SHELL.happened.sent,
      action: { label: SHELL.happened.view, onClick: open },
      durationMs: 5000,
    })
  } else {
    toast({
      title: SHELL.happened.arrived(happening.from),
      action: { label: SHELL.happened.open, onClick: open },
      durationMs: 7000,
    })
  }
}

export interface AppProps {
  /** Makes the seed for a persona. A test passes one resolved against a fixed instant. */
  makeSeed?: (personaId: string) => Seed
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<MailState>
  /** How long the mailbox's waits are. A test passes short ones. */
  pace?: Pace
  /** The clock. A test passes a fixed one. */
  clock?: () => string
}

/**
 * Sorrel. The router is given once, to `PageTransitions`, so every member link routes through
 * it. One tooltip provider and one toast viewport serve every screen.
 */
export function App({ makeSeed, initial, pace, clock }: AppProps) {
  return (
    <MailProvider
      makeSeed={makeSeed}
      initial={initial}
      pace={pace}
      clock={clock}
      onHappening={happened}
    >
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <PickerProvider>
            <Routes />
          </PickerProvider>
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </MailProvider>
  )
}
