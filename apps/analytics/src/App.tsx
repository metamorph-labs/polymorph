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

import { KINDS } from './logic/reports'
import { focusSearch, isTyping, overlayOpen } from './parts/keys'
import { KIND_ICON } from './parts/kinds'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { AccountsPage } from './screens/AccountsPage'
import { AnnotationsPage } from './screens/AnnotationsPage'
import { HomePage } from './screens/HomePage'
import { NotFound } from './screens/NotFound'
import { ReportPage } from './screens/ReportPage'
import { ReportsPage } from './screens/ReportsPage'
import { SegmentPage } from './screens/SegmentPage'
import { SegmentsPage } from './screens/SegmentsPage'
import { SettingsPage } from './screens/SettingsPage'
import { SignInPage } from './screens/SignInPage'
import type { AppState } from './state/state'
import { AppProvider, useApp, type Clock } from './state/store'
import { ThemeSwitch } from './ThemeSwitch'
import { KIND_HELP, KIND_LABEL, SHELL } from './words'

interface Destination {
  href: string
  icon: IconRole
  label: string
  holds: readonly Route['name'][]
}

const GROUPS: readonly { label: string; items: readonly Destination[] }[] = [
  {
    label: SHELL.groups.read,
    items: [
      { href: paths.home, icon: 'home', label: SHELL.nav.home, holds: ['home'] },
      {
        href: paths.reports,
        icon: 'document',
        label: SHELL.nav.reports,
        holds: ['reports', 'report', 'newReport'],
      },
      { href: paths.accounts, icon: 'team', label: SHELL.nav.accounts, holds: ['accounts'] },
    ],
  },
  {
    label: SHELL.groups.define,
    items: [
      {
        href: paths.segments,
        icon: 'filter',
        label: SHELL.nav.segments,
        holds: ['segments', 'segment'],
      },
      {
        href: paths.annotations,
        icon: 'pinned',
        label: SHELL.nav.annotations,
        holds: ['annotations'],
      },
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
    case 'home':
      return <HomePage />
    case 'reports':
      return <ReportsPage />
    case 'newReport':
      return <ReportPage key={`new:${route.kind}`} reportId={null} kind={route.kind} />
    case 'report':
      return <ReportPage key={route.reportId} reportId={route.reportId} kind={null} />
    case 'accounts':
      return <AccountsPage accountId={route.accountId} />
    case 'segments':
      return <SegmentsPage />
    case 'segment':
      return <SegmentPage key={route.segmentId ?? 'new'} segmentId={route.segmentId} />
    case 'annotations':
      return <AnnotationsPage />
    case 'settings':
      return <SettingsPage onShortcuts={onShortcuts} />
    default:
      return <NotFound />
  }
}

/** What the shell's transition is keyed on: the page, not the account open inside it. */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'report':
      return `report:${route.reportId}`
    case 'newReport':
      return `report:new:${route.kind}`
    case 'segment':
      return `segment:${route.segmentId ?? 'new'}`
    default:
      return route.name
  }
}

/** Where the screen sits: its destination, then what is open inside it. The last crumb is the page. */
function useCrumbs(route: Route): BreadcrumbItem[] {
  const { state, data } = useApp()
  switch (route.name) {
    case 'report':
      return [
        { label: SHELL.nav.reports, href: paths.reports },
        {
          label:
            state.reports.find((report) => report.id === route.reportId)?.name ?? route.reportId,
        },
      ]
    case 'newReport':
      return [
        { label: SHELL.nav.reports, href: paths.reports },
        { label: SHELL.newReportOf(KIND_LABEL[route.kind]) },
      ]
    case 'accounts': {
      if (route.accountId === null) return []
      const account = data.accounts.find((candidate) => candidate.id === route.accountId)
      return [
        { label: SHELL.nav.accounts, href: paths.accounts },
        { label: account?.name ?? route.accountId },
      ]
    }
    case 'segment':
      return [
        { label: SHELL.nav.segments, href: paths.segments },
        {
          label:
            state.segments.find((segment) => segment.id === route.segmentId)?.name ??
            SHELL.command.newSegment,
        },
      ]
    default:
      return []
  }
}

function useCommands(close: () => void): CommandItem[] {
  const { state, data } = useApp()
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
      ...KINDS.map((kind) => ({
        id: `new:${kind}`,
        label: SHELL.newReportOf(KIND_LABEL[kind]),
        icon: KIND_ICON[kind],
        hint: KIND_HELP[kind],
        group: SHELL.command.create,
        keywords: ['new', 'report', 'create', kind],
        onSelect: go(paths.newReport(kind)),
      })),
      {
        id: 'new:segment',
        label: SHELL.command.newSegment,
        icon: 'filter' as const,
        group: SHELL.command.create,
        keywords: ['create', 'rules'],
        onSelect: go(paths.newSegment),
      },
      {
        id: 'new:annotation',
        label: SHELL.command.newAnnotation,
        icon: 'pinned' as const,
        group: SHELL.command.create,
        keywords: ['note', 'date', 'mark'],
        onSelect: go(`${paths.annotations}?new=1`),
      },
      ...state.reports.map((report) => ({
        id: `report:${report.id}`,
        label: report.name,
        icon: KIND_ICON[report.def.kind],
        hint: KIND_LABEL[report.def.kind],
        group: SHELL.command.reports,
        keywords: [...report.tags, report.def.kind],
        onSelect: go(paths.report(report.id)),
      })),
      ...state.segments.map((segment) => ({
        id: `segment:${segment.id}`,
        label: segment.name,
        icon: 'filter' as const,
        group: SHELL.command.segments,
        onSelect: go(paths.segment(segment.id)),
      })),
      // The largest accounts: enough to find one by name without listing thousands.
      ...[...data.accounts]
        .sort((one, other) => other.mrr - one.mrr)
        .slice(0, 60)
        .map((account) => ({
          id: `account:${account.id}`,
          label: account.name,
          icon: 'team' as const,
          hint: account.id,
          group: SHELL.command.accounts,
          onSelect: go(paths.account(account.id)),
        })),
    ]
  }, [state.reports, state.segments, data, close])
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
    { keys: ['?'], does: words.help },
    { keys: ['←', '→'], join: words.or, does: words.chartHelp },
    { keys: ['Enter'], does: words.chartSelect },
    { keys: ['Shift', '→'], does: words.chartBrush },
    { keys: ['Esc'], does: words.chartClear },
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
 * destinations in three groups, with the account at its foot. The topbar holds where the page
 * sits, the way to a new report, and the command palette.
 */
function Shell({ route }: ScreenProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const { dispatch, me } = useApp()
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
      } else if (event.key === '/' && focusSearch()) {
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <AppShell
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      resizable
      brand={
        <Badge variant="solid" tone="accent" icon="watch">
          {collapsed ? SHELL.brand.charAt(0) : SHELL.brand}
        </Badge>
      }
      transitionKey={screenKey(route)}
      topbar={{
        leading:
          crumbs.length === 0 ? undefined : <Breadcrumbs label={SHELL.location} items={crumbs} />,
        trailing: (
          <Inline gap={2} align="center">
            <Menu
              align="end"
              trigger={
                <Button
                  variant="soft"
                  size="sm"
                  icon="add"
                  label={SHELL.newReport}
                  trailingIcon="down"
                />
              }
              items={KINDS.map((kind) => ({
                label: KIND_LABEL[kind],
                icon: KIND_ICON[kind],
                onSelect: () => navigate(paths.newReport(kind)),
              }))}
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
    if (leaveSignIn) navigate(paths.home, { replace: true })
  }, [leaveSignIn])

  if (!signedIn) return <SignInPage />
  if (leaveSignIn) return null
  return <Shell route={route} />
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
 * Tidemark. The router is given once, to `PageTransitions`, so every member link routes through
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
