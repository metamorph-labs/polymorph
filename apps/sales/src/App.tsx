import { useEffect, useMemo, useState } from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import {
  AppShell,
  Badge,
  Breadcrumbs,
  Button,
  Command,
  Dialog,
  Inline,
  Kbd,
  Menu,
  PageTransitions,
  Table,
  Text,
  Toaster,
  TooltipProvider,
  type BreadcrumbItem,
  type CommandItem,
  type IconRole,
} from '@polymorph/react-ui'

import { isOpen } from './data/types'
import { FORMAT } from './format'
import { DealActionsProvider, useDealActions } from './parts/DealActions'
import { focusSearch, isTyping, overlayOpen } from './parts/keys'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { AccountPage } from './screens/AccountPage'
import { AccountsPage } from './screens/AccountsPage'
import { DealPage } from './screens/DealPage'
import { ForecastPage } from './screens/ForecastPage'
import { NotFound } from './screens/NotFound'
import { OverviewPage } from './screens/OverviewPage'
import { PipelinePage } from './screens/PipelinePage'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import { TeamPage } from './screens/TeamPage'
import type { AppState } from './state/state'
import { AppProvider, useApp, type Clock } from './state/store'
import { ThemeSwitch } from './ThemeSwitch'
import { COMMON, SHELL, STAGE_LABEL } from './words'

interface Destination {
  href: string
  icon: IconRole
  label: string
  holds: readonly Route['name'][]
}

const GROUPS: readonly { label: string; items: readonly Destination[] }[] = [
  {
    label: SHELL.groups.sell,
    items: [
      { href: paths.overview, icon: 'home', label: SHELL.nav.overview, holds: ['overview'] },
      {
        href: paths.pipeline,
        icon: 'table',
        label: SHELL.nav.pipeline,
        holds: ['pipeline', 'deal'],
      },
      { href: paths.forecast, icon: 'calendar', label: SHELL.nav.forecast, holds: ['forecast'] },
    ],
  },
  {
    label: SHELL.groups.people,
    items: [
      {
        href: paths.accounts,
        icon: 'folder',
        label: SHELL.nav.accounts,
        holds: ['accounts', 'account'],
      },
      { href: paths.team, icon: 'team', label: SHELL.nav.team, holds: ['team'] },
    ],
  },
  {
    label: SHELL.groups.workspace,
    items: [
      { href: paths.settings, icon: 'settings', label: SHELL.nav.settings, holds: ['settings'] },
    ],
  },
]

interface ScreenProps {
  route: Route
}

function Screen({ route, onShortcuts }: ScreenProps & { onShortcuts: () => void }) {
  switch (route.name) {
    case 'overview':
      return <OverviewPage />
    case 'pipeline':
      return <PipelinePage />
    case 'deal':
      return <DealPage key={route.dealId} dealId={route.dealId} />
    case 'forecast':
      return <ForecastPage />
    case 'accounts':
      return <AccountsPage />
    case 'account':
      return <AccountPage key={route.accountId} accountId={route.accountId} />
    case 'team':
      return <TeamPage />
    case 'settings':
      return <SettingsPage onShortcuts={onShortcuts} />
    default:
      return <NotFound />
  }
}

/** What the shell's transition is keyed on: the page, and the record a detail page shows. */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'deal':
      return `deal:${route.dealId}`
    case 'account':
      return `account:${route.accountId}`
    default:
      return route.name
  }
}

/** Where a detail page sits: its list, then the record. The last crumb is the page. */
function useCrumbs(route: Route): BreadcrumbItem[] {
  const { state, account } = useApp()
  switch (route.name) {
    case 'deal': {
      const deal = state.deals.find((candidate) => candidate.id === route.dealId)
      return [
        { label: SHELL.nav.pipeline, href: paths.pipeline },
        { label: deal?.name ?? COMMON.dealId(route.dealId) },
      ]
    }
    case 'account':
      return [
        { label: SHELL.nav.accounts, href: paths.accounts },
        { label: account(route.accountId)?.name ?? route.accountId },
      ]
    default:
      return []
  }
}

function useCommands(close: () => void): CommandItem[] {
  const { state, account } = useApp()
  const { edit } = useDealActions()
  const { deals, accounts } = state
  return useMemo(() => {
    const go = (href: string) => () => {
      close()
      navigate(href)
    }
    return [
      ...GROUPS.flatMap((group) => group.items).map((item) => ({
        id: `page:${item.href}`,
        label: item.label,
        icon: item.icon,
        group: SHELL.command.pages,
        onSelect: go(item.href),
      })),
      {
        id: 'new:deal',
        label: SHELL.newDeal,
        icon: 'add' as const,
        group: SHELL.command.actions,
        keywords: ['create', 'opportunity'],
        onSelect: () => {
          close()
          edit(null)
        },
      },
      ...deals
        .filter(isOpen)
        .sort((one, other) => other.value - one.value)
        .map((deal) => ({
          id: `deal:${deal.id}`,
          label: deal.name,
          icon: 'document' as const,
          hint: `${STAGE_LABEL[deal.stage]} · ${FORMAT.short(deal.value)}`,
          group: SHELL.command.deals,
          keywords: [deal.id, account(deal.accountId)?.city ?? ''],
          onSelect: go(paths.deal(deal.id)),
        })),
      ...accounts.map((entry) => ({
        id: `account:${entry.id}`,
        label: entry.name,
        icon: 'folder' as const,
        hint: entry.city,
        group: SHELL.command.accounts,
        onSelect: go(paths.account(entry.id)),
      })),
    ]
  }, [deals, accounts, account, close, edit])
}

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function Shortcuts({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const words = SHELL.keys
  const rows: readonly { keys: readonly string[]; join?: string; does: string }[] = [
    { keys: [MAC ? '⌘' : 'Ctrl', 'K'], does: words.palette },
    { keys: ['/'], does: words.search },
    { keys: ['N'], does: words.newDeal },
    { keys: ['?'], does: words.help },
    { keys: ['←', '→'], join: words.or, does: words.chart },
  ]
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.title}
      description={words.description}
      footer={
        <Button
          variant="outline"
          tone="neutral"
          label={words.close}
          onClick={() => onOpenChange(false)}
        />
      }
    >
      <Table label={words.title}>
        <Table.Body>
          {rows.map((row) => (
            <Table.Row key={row.does}>
              <Table.Cell>
                <Inline gap={1} align="center">
                  {row.keys.map((key, index) => (
                    <Inline key={key} gap={1} align="center">
                      {index > 0 && row.join !== undefined ? (
                        <Text size="sm" tone="secondary">
                          {row.join}
                        </Text>
                      ) : null}
                      <Kbd>{key}</Kbd>
                    </Inline>
                  ))}
                </Inline>
              </Table.Cell>
              <Table.Cell>{row.does}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Dialog>
  )
}

/**
 * The signed-in app: the shell around the screen the address names. The rail holds the six
 * destinations in three groups, with the account at its foot. The topbar holds where a detail
 * page sits, the way to a new deal, and the command palette.
 */
function Shell({ route }: ScreenProps) {
  const { dispatch, me } = useApp()
  const { edit: newDeal } = useDealActions()
  const crumbs = useCrumbs(route)
  const [commandOpen, setCommandOpen] = useState(false)
  const [keysOpen, setKeysOpen] = useState(false)
  const closeCommand = useMemo(() => () => setCommandOpen(false), [])
  const commands = useCommands(closeCommand)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((on) => !on)
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target) || overlayOpen()) return
      if (event.key === '?') {
        event.preventDefault()
        setKeysOpen(true)
      } else if (event.key === 'n' || event.key === 'N') {
        event.preventDefault()
        newDeal(null)
      } else if (event.key === '/' && focusSearch()) {
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [newDeal])

  return (
    <AppShell
      brand={
        <Badge variant="solid" tone="accent" icon="ledger">
          {SHELL.brand}
        </Badge>
      }
      transitionKey={screenKey(route)}
      topbar={{
        leading:
          crumbs.length === 0 ? undefined : <Breadcrumbs label={SHELL.location} items={crumbs} />,
        trailing: (
          <Inline gap={2} align="center">
            <Button
              variant="soft"
              size="sm"
              icon="add"
              label={SHELL.newDeal}
              onClick={() => newDeal(null)}
            />
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="search"
              label={SHELL.search}
              onClick={() => setCommandOpen(true)}
            />
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="help"
              label={SHELL.shortcuts}
              onClick={() => setKeysOpen(true)}
            />
            <ThemeSwitch size="sm" words={SHELL.look} />
          </Inline>
        ),
      }}
      sidebar={
        <>
          {GROUPS.map((group) => (
            <AppShell.NavGroup key={group.label} label={group.label}>
              {group.items.map((item) => (
                <AppShell.NavItem
                  key={item.href}
                  icon={item.icon}
                  label={item.label}
                  href={item.href}
                  current={item.holds.includes(route.name)}
                />
              ))}
            </AppShell.NavGroup>
          ))}
        </>
      }
      sidebarFooter={
        <AppShell.UserCard
          name={me.name}
          detail={me.title}
          end={
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="overflow"
                  label={SHELL.account}
                />
              }
              items={[
                {
                  label: SHELL.nav.settings,
                  icon: 'settings',
                  onSelect: () => navigate(paths.settings),
                },
                { label: SHELL.shortcuts, icon: 'key', onSelect: () => setKeysOpen(true) },
                { kind: 'separator' },
                {
                  label: SHELL.signOut,
                  icon: 'signout',
                  onSelect: () => {
                    dispatch({ type: 'signOut' })
                    navigate(paths.signIn)
                  },
                },
              ]}
            />
          }
        />
      }
    >
      <Screen route={route} onShortcuts={() => setKeysOpen(true)} />
      <Command
        open={commandOpen}
        onOpenChange={setCommandOpen}
        items={commands}
        label={SHELL.command.label}
        placeholder={SHELL.command.placeholder}
        emptyMessage={SHELL.command.empty}
        escapeHint={SHELL.command.escape}
      />
      <Shortcuts open={keysOpen} onOpenChange={setKeysOpen} />
    </AppShell>
  )
}

/**
 * Which of the two the person sees. Signed out, every address shows the sign-in screen and keeps
 * its own path, so signing in lands on the address that was asked for. Signed in, the sign-in
 * address goes to the overview.
 */
function Routes() {
  const { state } = useApp()
  const pathname = usePathname()
  const route = matchRoute(pathname)
  const signedIn = state.accountId !== null
  const leaveSignIn = signedIn && route.name === 'signIn'

  // Density is the system's unless the person chose one in Settings.
  useEffect(() => {
    setDensityDefault(state.settings.density === 'system' ? null : state.settings.density)
  }, [state.settings.density])

  useEffect(() => {
    if (leaveSignIn) navigate(paths.overview, { replace: true })
  }, [leaveSignIn])

  if (!signedIn) return <SignInPage />
  if (leaveSignIn) return null
  return (
    <DealActionsProvider>
      <Shell route={route} />
    </DealActionsProvider>
  )
}

export interface AppProps {
  /** The clock. A test passes one fixed at a known moment. */
  clock?: Clock
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<AppState>
  /** How long a page pretends to load on a first visit. A test passes 0. */
  loadMs?: number
  /** Whether the state is kept in the browser. A test passes false. */
  persist?: boolean
}

/**
 * Plumbline. The router is given once, to `PageTransitions`, so every member link routes through
 * it. One tooltip provider and one toast viewport serve every screen.
 */
export function App(props: AppProps) {
  return (
    <AppProvider {...props}>
      <PageTransitions onNavigate={navigate}>
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </PageTransitions>
    </AppProvider>
  )
}
