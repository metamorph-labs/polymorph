import { useEffect, useMemo, useState } from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import {
  AppShell,
  Badge,
  Banner,
  Breadcrumbs,
  Button,
  Command,
  Inline,
  Link,
  Menu,
  PageTransitions,
  Select,
  Toaster,
  TooltipProvider,
  type BreadcrumbItem,
  type CommandItem,
  type IconRole,
} from '@polymorph/react-ui'

import { PRODUCT, SERVICES } from './data/catalog'
import { ENVIRONMENTS, type EnvId } from './data/types'
import { span } from './format'
import { readRule } from './logic/alerts'
import { matchRoute, navigate, paths, usePathname, type Route } from './router'
import { AccessPage } from './screens/AccessPage'
import { AlertsPage } from './screens/AlertsPage'
import { AuditPage } from './screens/AuditPage'
import { IncidentPage } from './screens/IncidentPage'
import { IncidentsPage } from './screens/IncidentsPage'
import { NewIncidentPage } from './screens/NewIncidentPage'
import { RulePage } from './screens/RulePage'
import { SettingsPage } from './screens/SettingsPage'
import { DeployPage } from './screens/DeployPage'
import { DeploysPage } from './screens/DeploysPage'
import { NewDeployPage } from './screens/NewDeployPage'
import { LogsPage } from './screens/LogsPage'
import { NotFound } from './screens/NotFound'
import { OverviewPage } from './screens/OverviewPage'
import { useClockText } from './screens/parts'
import { ServicePage } from './screens/ServicePage'
import { ServicesPage } from './screens/ServicesPage'
import { SignInPage } from './screens/SignInPage'
import { openIncidents, type AppState } from './state/state'
import { AppProvider, useApp, useLive, type Clock } from './state/store'
import { ThemeSwitch } from './ThemeSwitch'
import { ENV_LABEL, SEVERITY_LABEL, SHELL } from './words'

interface Destination {
  href: string
  icon: IconRole
  label: string
  holds: readonly Route['name'][]
}

const GROUPS: readonly { label: string; items: readonly Destination[] }[] = [
  {
    label: SHELL.groups.watch,
    items: [
      { href: paths.overview, icon: 'home', label: SHELL.nav.overview, holds: ['overview'] },
      {
        href: paths.services,
        icon: 'network',
        label: SHELL.nav.services,
        holds: ['services', 'service'],
      },
      { href: paths.stream('all'), icon: 'terminal', label: SHELL.nav.logs, holds: ['logs'] },
    ],
  },
  {
    label: SHELL.groups.change,
    items: [
      {
        href: paths.deploys,
        icon: 'delivery',
        label: SHELL.nav.deploys,
        holds: ['deploys', 'deploy', 'newDeploy'],
      },
      {
        href: paths.incidents,
        icon: 'warning',
        label: SHELL.nav.incidents,
        holds: ['incidents', 'incident', 'newIncident'],
      },
      {
        href: paths.alerts,
        icon: 'notification',
        label: SHELL.nav.alerts,
        holds: ['alerts', 'rule'],
      },
    ],
  },
  {
    label: SHELL.groups.admin,
    items: [
      { href: paths.access, icon: 'key', label: SHELL.nav.access, holds: ['access'] },
      { href: paths.audit, icon: 'ledger', label: SHELL.nav.audit, holds: ['audit'] },
      { href: paths.settings, icon: 'settings', label: SHELL.nav.settings, holds: ['settings'] },
    ],
  },
]

interface ScreenProps {
  route: Route
}

function Screen({ route }: ScreenProps) {
  switch (route.name) {
    case 'overview':
      return <OverviewPage />
    case 'services':
      return <ServicesPage />
    case 'service':
      return <ServicePage serviceId={route.serviceId} tab={route.tab} />
    case 'logs':
      return <LogsPage stream={route.stream} />
    case 'deploys':
      return <DeploysPage />
    case 'newDeploy':
      return <NewDeployPage />
    case 'deploy':
      return <DeployPage key={route.deployId} deployId={route.deployId} />
    case 'incidents':
      return <IncidentsPage />
    case 'newIncident':
      return <NewIncidentPage />
    case 'incident':
      return <IncidentPage key={route.incidentId} incidentId={route.incidentId} />
    case 'alerts':
      return <AlertsPage />
    case 'rule':
      return <RulePage ruleId={route.ruleId} />
    case 'access':
      return <AccessPage />
    case 'audit':
      return <AuditPage />
    case 'settings':
      return <SettingsPage />
    default:
      return <NotFound />
  }
}

/** What the shell's transition is keyed on: the page, not the tab or the stream open inside it. */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'service':
      return `service:${route.serviceId}`
    case 'deploy':
      return `deploy:${route.deployId}`
    case 'incident':
      return `incident:${route.incidentId}`
    case 'rule':
      return `rule:${route.ruleId ?? 'new'}`
    default:
      return route.name
  }
}

/** Where the screen sits: its destination, then what is open inside it. The last crumb is the page. */
function useCrumbs(route: Route): BreadcrumbItem[] {
  const { state, service } = useApp()
  switch (route.name) {
    case 'service':
      return [
        { label: SHELL.nav.services, href: paths.services },
        { label: service(route.serviceId)?.name ?? route.serviceId },
      ]
    case 'newDeploy':
      return [
        { label: SHELL.nav.deploys, href: paths.deploys },
        { label: SHELL.command.startDeploy },
      ]
    case 'deploy':
      return [{ label: SHELL.nav.deploys, href: paths.deploys }, { label: route.deployId }]
    case 'newIncident':
      return [
        { label: SHELL.nav.incidents, href: paths.incidents },
        { label: SHELL.command.declare },
      ]
    case 'incident':
      return [{ label: SHELL.nav.incidents, href: paths.incidents }, { label: route.incidentId }]
    case 'rule':
      return [
        { label: SHELL.nav.alerts, href: paths.alerts },
        {
          label:
            state.rules.find((rule) => rule.id === route.ruleId)?.name ?? SHELL.command.newRule,
        },
      ]
    default:
      return []
  }
}

/** The frame's notice: the most severe open incident, or that the clock is stopped. */
function FrameBanner() {
  const { state, dispatch } = useApp()
  const { now } = useLive()
  const clock = useClockText()
  const open = openIncidents(state.incidents)
  const worst = open[0]
  if (worst !== undefined) {
    return (
      <Banner
        tone={worst.severity === 'sev1' ? 'danger' : 'warning'}
        action={<Link href={paths.incident(worst.id)}>{SHELL.openIncident}</Link>}
      >
        {SHELL.incidentBanner(
          worst.id,
          SEVERITY_LABEL[worst.severity],
          worst.title,
          span(now - worst.startedAt),
        )}
        {open.length > 1 ? SHELL.moreIncidents(open.length - 1) : ''}
      </Banner>
    )
  }
  if (!state.live) {
    return (
      <Banner
        tone="info"
        action={
          <Button
            variant="ghost"
            size="sm"
            icon="run"
            label={SHELL.resume}
            onClick={() => dispatch({ type: 'live', on: true })}
          />
        }
      >
        {SHELL.pausedBanner(clock.log(now).slice(0, 8))}
      </Banner>
    )
  }
  return null
}

function useCommands(open: (on: boolean) => void): CommandItem[] {
  const { state, dispatch } = useApp()
  return useMemo(() => {
    const go = (href: string) => () => {
      open(false)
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
      ...SERVICES.map((service) => ({
        id: `service:${service.id}`,
        label: service.name,
        icon: 'network' as const,
        hint: service.team,
        group: SHELL.command.services,
        keywords: [service.team, service.language, service.summary],
        onSelect: go(paths.service(service.id)),
      })),
      {
        id: 'do:deploy',
        label: SHELL.command.startDeploy,
        icon: 'delivery',
        group: SHELL.command.commands,
        keywords: ['release', 'ship', 'rollout'],
        onSelect: go(paths.newDeploy()),
      },
      {
        id: 'do:declare',
        label: SHELL.command.declare,
        icon: 'warning',
        group: SHELL.command.commands,
        keywords: ['outage', 'page'],
        onSelect: go(paths.newIncident),
      },
      {
        id: 'do:rule',
        label: SHELL.command.newRule,
        icon: 'notification',
        group: SHELL.command.commands,
        onSelect: go(paths.newRule),
      },
      {
        id: 'do:live',
        label: state.live ? SHELL.pause : SHELL.resume,
        icon: state.live ? 'pause' : 'run',
        group: SHELL.command.commands,
        onSelect: () => {
          open(false)
          dispatch({ type: 'live', on: !state.live })
        },
      },
      ...ENVIRONMENTS.filter((env) => env !== state.env).map((env) => ({
        id: `env:${env}`,
        label: SHELL.command.environment(ENV_LABEL[env]),
        icon: 'cloud' as const,
        group: SHELL.command.commands,
        onSelect: () => {
          open(false)
          dispatch({ type: 'env', env })
        },
      })),
    ]
  }, [state.live, state.env, dispatch, open])
}

/**
 * The signed-in app: the shell around the screen the address names. The rail holds the nine
 * destinations in three groups, with the account at its foot. The topbar holds the environment
 * every page reads, the live switch and the command palette.
 */
function Shell({ route }: ScreenProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const { state, dispatch, me, clock } = useApp()
  const { now, effects } = useLive()
  const crumbs = useCrumbs(route)
  const [commandOpen, setCommandOpen] = useState(false)
  const commands = useCommands(setCommandOpen)
  const beat = Math.floor(now / 5000) * 5000

  // The palette opens on Ctrl+K or ⌘K from anywhere, as the control's tooltip says.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((on) => !on)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openCount = openIncidents(state.incidents).length
  const firingCount = useMemo(
    () =>
      state.rules.filter((rule) => {
        const service = SERVICES.find((candidate) => candidate.id === rule.serviceId)
        return service !== undefined && readRule(rule, service, beat, effects).state === 'firing'
      }).length,
    [state.rules, beat, effects],
  )
  const end = (item: Destination) => {
    if (item.href === paths.incidents && openCount > 0) {
      return <Badge tone="danger" count={openCount} />
    }
    if (item.href === paths.alerts && firingCount > 0) {
      return <Badge tone="warning" count={firingCount} />
    }
    return undefined
  }

  return (
    <AppShell
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      resizable
      brand={
        <Badge variant="solid" tone="accent" icon="watch">
          {collapsed ? PRODUCT.name.charAt(0) : PRODUCT.name}
        </Badge>
      }
      transitionKey={screenKey(route)}
      banner={<FrameBanner />}
      topbar={{
        leading:
          crumbs.length === 0 ? undefined : <Breadcrumbs label={SHELL.location} items={crumbs} />,
        trailing: (
          <Inline gap={2} align="center">
            <Select
              size="sm"
              aria-label={SHELL.environment}
              options={ENVIRONMENTS.map((env) => ({ value: env, label: ENV_LABEL[env] }))}
              value={state.env}
              onChange={(env) => {
                if (env !== null) dispatch({ type: 'env', env: env as EnvId })
              }}
            />
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon={state.live ? 'pause' : 'run'}
              label={state.live ? SHELL.pause : SHELL.resume}
              onClick={() => dispatch({ type: 'live', on: !state.live })}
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
                  end={end(item)}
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
                { kind: 'separator' },
                {
                  label: SHELL.signOut,
                  icon: 'signout',
                  onSelect: () => {
                    dispatch({ type: 'signOut', at: clock.now() })
                    navigate(paths.signIn)
                  },
                },
              ]}
            />
          }
        />
      }
    >
      <Screen route={route} />
      <Command
        open={commandOpen}
        onOpenChange={setCommandOpen}
        items={commands}
        label={SHELL.command.label}
        placeholder={SHELL.command.placeholder}
        emptyMessage={SHELL.command.empty}
        escapeHint={SHELL.command.escape}
      />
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
 * Nightjar. The router is given once, to `PageTransitions`, so every member link routes through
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
