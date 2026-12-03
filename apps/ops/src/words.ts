import type { EnvId, IncidentStatus, RuleMetric, Severity, Tier, WindowId } from './data/types'
import type { RuleState } from './logic/alerts'
import type { DeployStatus, StepKind } from './logic/deploys'
import type { Health } from './logic/metrics'

/**
 * Every word a person reads in Nightjar, in one place. A sentence with a number or a name in it is
 * a function of them.
 */

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

export const ENV_LABEL: Record<EnvId, string> = {
  production: 'Production',
  staging: 'Staging',
  development: 'Development',
}

export const HEALTH_LABEL: Record<Health, string> = {
  healthy: 'Healthy',
  degraded: 'Degraded',
  down: 'Down',
}

export const TIER_LABEL: Record<Tier, string> = {
  critical: 'Critical',
  standard: 'Standard',
  internal: 'Internal',
}

export const WINDOW_LABEL: Record<WindowId, string> = {
  '15m': '15 min',
  '1h': '1 hour',
  '6h': '6 hours',
  '24h': '24 hours',
}

export const WINDOW_SENTENCE: Record<WindowId, string> = {
  '15m': 'the last 15 minutes',
  '1h': 'the last hour',
  '6h': 'the last 6 hours',
  '24h': 'the last 24 hours',
}

export const DEPLOY_STATUS: Record<DeployStatus, string> = {
  running: 'Running',
  paused: 'Paused',
  succeeded: 'Succeeded',
  failed: 'Failed',
  'rolled-back': 'Rolled back',
}

export const STEP_LABEL: Record<StepKind, (traffic: number) => string> = {
  build: () => 'Pull image',
  migrate: () => 'Migrate',
  canary: () => 'Canary 5%',
  bake: () => 'Bake',
  shift: () => 'Shift traffic',
  rollout: (traffic) => `Roll out ${traffic}%`,
  verify: () => 'Verify',
}

export const SEVERITY_LABEL: Record<Severity, string> = { sev1: 'SEV 1', sev2: 'SEV 2', sev3: 'SEV 3' }

export const SEVERITY_HELP: Record<Severity, string> = {
  sev1: 'Customers cannot use a core feature. Everyone on call is paged.',
  sev2: 'A feature is degraded or slow for many customers.',
  sev3: 'A minor fault with a workaround, or a risk to watch.',
}

export const INCIDENT_STATUS: Record<IncidentStatus, string> = {
  investigating: 'Investigating',
  identified: 'Identified',
  monitoring: 'Monitoring',
  resolved: 'Resolved',
}

export const RULE_STATE: Record<RuleState, string> = {
  firing: 'Firing',
  pending: 'Pending',
  ok: 'OK',
  muted: 'Muted',
  off: 'Off',
}

export const METRIC_LABEL: Record<RuleMetric, string> = {
  errorRate: 'Error rate',
  p95: 'p95 latency',
  rps: 'Requests',
  cpu: 'CPU',
}

export const WORDS = {
  plural,
  common: {
    refresh: 'Refresh',
    cancel: 'Cancel',
    close: 'Close',
    copied: 'Copied',
    loading: 'Loading',
    never: 'Never',
    none: 'None',
    allServices: 'All services',
    service: 'Service',
    environment: 'Environment',
    retry: 'Try again',
    undo: 'Undo',
  },
  toasts: {
    deployDone: (name: string, version: string, env: EnvId) =>
      `${name} ${version} is live in ${env}`,
    deployFailed: (name: string, version: string) =>
      `${name} ${version} failed and was not rolled out`,
    rollbackDone: (name: string, version: string, env: EnvId) =>
      `${name} is back on ${version} in ${env}`,
  },
} as const

export const SHELL = {
  location: 'Where you are',
  groups: { watch: 'Watch', change: 'Change', admin: 'Admin' },
  nav: {
    overview: 'Overview',
    services: 'Services',
    logs: 'Logs',
    deploys: 'Deploys',
    incidents: 'Incidents',
    alerts: 'Alerts',
    access: 'Access',
    audit: 'Audit trail',
    settings: 'Settings',
  },
  environment: 'Environment',
  pause: 'Pause live data',
  resume: 'Resume live data',
  live: 'Live',
  paused: 'Paused',
  search: 'Search and commands',
  account: 'Account',
  signOut: 'Sign out',
  openIncidents: (count: number) => plural(count, 'open incident'),
  firing: (count: number) => `${count} firing`,
  incidentBanner: (id: string, severity: string, title: string, age: string) =>
    `${severity} · ${id} · ${title}. Open for ${age}.`,
  moreIncidents: (count: number) => ` ${plural(count, 'more incident')} open.`,
  openIncident: 'Open incident',
  pausedBanner: (time: string) =>
    `Live data is paused. Every page shows ${time}, and nothing arrives until you resume.`,
  notFoundTitle: 'There is nothing at this address',
  notFoundBody: 'The link may be old, or the record may have been deleted.',
  notFoundAction: 'Go to the overview',
  command: {
    label: 'Search and commands',
    placeholder: 'Go to a page or a service, or run a command',
    empty: 'Nothing matches. Try a service name, a page or “deploy”.',
    pages: 'Pages',
    services: 'Services',
    commands: 'Commands',
    startDeploy: 'Start a deploy',
    declare: 'Declare an incident',
    newRule: 'New alert rule',
    environment: (name: string) => `Switch to ${name}`,
    escape: 'to close',
  },
} as const

export const SIGN_IN = {
  title: 'Sign in to Nightjar',
  description:
    'This is a demo with stand-in accounts. Pick one: nothing is sent anywhere, and what you do is kept in this browser.',
  accounts: 'Account',
  submit: (name: string) => `Continue as ${name}`,
  footer: 'Parcelwise platform team · internal',
  art: 'A night sky over a row of servers, with a small bird on a wire and a steady signal line',
} as const

export const OVERVIEW = {
  title: 'Overview',
  description: (env: string, window: string) => `${env}, ${window}.`,
  window: 'Time window',
  loading: 'Loading the fleet',
  stats: {
    healthy: 'Healthy services',
    healthyValue: (healthy: number, total: number) => `${healthy} of ${total}`,
    allHealthy: 'Every service is inside its limits',
    degraded: (names: string) => `Not healthy: ${names}`,
    requests: 'Requests',
    requestsNote: 'Across every service',
    errors: 'Error rate',
    errorsNote: 'Share of requests that fail',
    latency: 'Slowest critical p95',
    latencyNote: (name: string) => `Set by ${name}`,
    deltaHour: 'vs an hour ago',
  },
  traffic: {
    title: 'Traffic by team',
    label: (window: string) => `Requests a second by team over ${window}`,
    measure: 'Requests a second',
    time: 'Time',
  },
  services: {
    title: 'Services',
    all: 'All services',
    name: 'Service',
    health: 'Health',
    requests: 'Requests',
    errors: 'Errors',
    p95: 'p95',
    trend: 'Requests, last 12 min',
    trendLabel: (name: string, direction: string) => `${name} requests, ${direction}`,
    rising: 'rising',
    falling: 'falling',
    steady: 'steady',
  },
  errors: {
    title: 'Errors by service and hour',
    label: 'Error rate of each service in each of the last twelve hours',
    hint: 'Pick a cell to open its service.',
    service: 'Service',
    hour: 'Hour',
  },
  rollouts: {
    title: 'Rolling out',
    none: 'Nothing is rolling out.',
    all: 'All deploys',
    progress: (name: string, version: string) => `${name} ${version} rollout`,
    step: (step: string, left: string) => `${step} · about ${left} left`,
    paused: (step: string) => `Paused at ${step}`,
  },
  incidents: {
    title: 'Open incidents',
    none: (age: string) => `No open incidents. The last one was resolved ${age}.`,
    noneEver: 'No open incidents.',
    all: 'All incidents',
    label: 'Open incidents',
    meta: (status: string, age: string) => `${status} · ${age}`,
  },
  alerts: {
    title: 'Firing alerts',
    none: 'No rule is firing.',
    all: 'All alert rules',
    label: 'Firing alerts',
  },
  activity: {
    title: 'Latest activity',
    label: 'Latest activity',
    all: 'Audit trail',
  },
} as const

/** What each audit action reads as after the person's name. */
export const AUDIT_ACTION: Record<string, string> = {
  'session.started': 'signed in',
  'session.ended': 'signed out',
  'deploy.started': 'started a deploy',
  'deploy.finished': 'finished a deploy',
  'deploy.failed': 'stopped a failed deploy',
  'deploy.paused': 'paused a deploy',
  'deploy.resumed': 'resumed a deploy',
  'deploy.rolled_back': 'rolled back a deploy',
  'instance.restarted': 'restarted an instance',
  'incident.declared': 'declared an incident',
  'incident.updated': 'updated an incident',
  'incident.resolved': 'resolved an incident',
  'rule.created': 'created an alert rule',
  'rule.updated': 'changed an alert rule',
  'rule.enabled': 'switched on an alert rule',
  'rule.disabled': 'switched off an alert rule',
  'rule.muted': 'muted an alert rule',
  'rule.unmuted': 'unmuted an alert rule',
  'rule.deleted': 'deleted an alert rule',
  'rule.restored': 'restored an alert rule',
  'token.created': 'created a token',
  'token.rotated': 'rotated a token',
  'token.revoked': 'revoked a token',
  'token.restored': 'restored a token',
  'token.used': 'used a token',
  'config.viewed': 'read a configuration',
}

export const auditSentence = (name: string, action: string) =>
  `${name} ${AUDIT_ACTION[action] ?? action}`

export const LOGS = {
  title: 'Logs',
  description: (env: string, lines: string) => `Live tail of ${env}. ${lines} lines held.`,
  streams: 'Streams',
  back: 'All streams',
  search: 'Filter lines',
  searchPlaceholder: 'Text in a line',
  level: 'Level',
  levels: { all: 'All', warning: 'Warnings', error: 'Errors' },
  all: 'All services',
  allDescription: 'Every service, interleaved',
  lines: (count: string) => `${count} lines`,
  errors: (count: number) => plural(count, 'error'),
  pause: 'Pause tail',
  resume: 'Resume tail',
  view: 'View options',
  wrap: 'Wrap long lines',
  times: 'Show times',
  logLabel: (name: string) => `${name} log`,
  jump: 'Jump to latest',
  emptyTitle: 'Pick a stream',
  emptyBody: 'Choose every service or one of them to follow its log here.',
  noneTitle: 'No lines match',
  noneBody: (stream: string) =>
    `Nothing in the lines held for ${stream} matches the filter. New lines that match will appear here.`,
  clear: 'Clear the filter',
  pausedNote: (time: string) => `Tail paused at ${time}. Lines written since are held back until you resume.`,
  hint: { search: 'filters lines', end: 'jumps to the newest line', keys: 'scroll the log' },
  unknownTitle: 'No such stream',
  unknownBody: 'There is no service with that name to tail.',
} as const

export const SERVICES_PAGE = {
  title: 'Services',
  description: (count: number, env: string) => `${plural(count, 'service')} in ${env}.`,
  deploy: 'Start a deploy',
  search: 'Search services',
  searchPlaceholder: 'Name, team or language',
  team: 'Team',
  anyTeam: 'Any team',
  health: 'Health',
  anyHealth: 'Any health',
  tier: 'Tier',
  anyTier: 'Any tier',
  results: (shown: number, total: number) => `${shown} of ${plural(total, 'service')}`,
  clear: 'Clear filters',
  columns: {
    name: 'Service',
    health: 'Health',
    version: 'Version',
    requests: 'Requests',
    errors: 'Errors',
    p95: 'p95',
    team: 'Team',
  },
  emptyTitle: 'No services match',
  emptyBody: 'No service has that name, team or health in this environment.',
  loading: 'Loading services',
} as const

export const SERVICE = {
  back: 'Services',
  missingTitle: 'No such service',
  missingBody: 'No service has that name. It may have been renamed or retired.',
  missingAction: 'All services',
  tabs: { overview: 'Overview', instances: 'Instances', config: 'Configuration', releases: 'Releases' },
  deploy: 'Deploy',
  more: 'More actions',
  viewLogs: 'View logs',
  newRule: 'New alert rule',
  declare: 'Declare an incident',
  running: (version: string, age: string) => `Running ${version}, deployed ${age}`,
  neverDeployed: 'Not deployed here yet',
  window: 'Time window',
  loading: 'Loading metrics',
  latency: {
    title: 'Latency',
    label: (name: string, window: string) => `${name} latency over ${window}`,
    measure: 'Latency in milliseconds',
    p50: 'p50',
    p95: 'p95',
    p99: 'p99',
  },
  errors: {
    title: 'Error rate',
    label: (name: string, window: string) => `${name} error rate over ${window}`,
    measure: 'Share of requests that fail',
    series: 'Error rate',
    alertAt: (name: string) => `Alert: ${name}`,
  },
  traffic: {
    title: 'Traffic by response',
    label: (name: string, window: string) => `${name} requests a second by response class over ${window}`,
    measure: 'Requests a second',
    ok: '2xx and 3xx',
    client: '4xx',
    server: '5xx',
  },
  distribution: {
    title: 'Latency distribution',
    label: (name: string) => `Latency of the last 400 requests to ${name}`,
    note: 'A sample of the last 400 requests, drawn again every ten seconds.',
    latency: 'Latency (ms)',
    requests: 'Requests',
  },
  time: 'Time',
  aside: {
    about: 'About',
    team: 'Team',
    tier: 'Tier',
    language: 'Language',
    repository: 'Repository',
    instances: 'Instances',
    budgetTitle: 'This month',
    budget: 'Error budget used',
    budgetText: (used: number) => `${used}% of the month’s budget`,
    budgetHigh: 'High',
    budgetCritical: 'Nearly spent',
    rules: 'Alert rules',
    noRules: 'No alert rule watches this service here.',
    rulesLabel: (name: string) => `Alert rules for ${name}`,
  },
  instances: {
    label: (name: string) => `Instances of ${name}`,
    id: 'Instance',
    zone: 'Zone',
    status: 'Status',
    cpu: 'CPU',
    memory: 'Memory',
    uptime: 'Up for',
    actions: 'Actions',
    healthy: 'Healthy',
    restarting: 'Restarting',
    cpuLabel: (id: string) => `CPU of ${id}`,
    memoryLabel: (id: string) => `Memory of ${id}`,
    high: 'High',
    critical: 'Critical',
    menu: (id: string) => `Actions for ${id}`,
    details: 'Details',
    restart: 'Restart',
    restartTitle: (id: string) => `Restart ${id}?`,
    restartBody:
      'The instance stops taking requests, restarts and rejoins in about twenty seconds. The others carry its traffic.',
    restartConfirm: 'Restart instance',
    restarted: (id: string) => `Restarting ${id}`,
    drawerDescription: (name: string, env: string) => `An instance of ${name} in ${env}`,
    version: 'Version',
    started: 'Started',
    image: 'Image',
    shell: 'Open a shell in it',
    copyShell: 'Copy the shell command',
  },
  config: {
    heading: (version: string, env: string) => `Configuration of ${version} in ${env}`,
    note: 'Secrets are listed by name only. Their values live in the vault.',
    tree: (name: string) => `${name} configuration`,
    raw: 'Show as JSON',
    rawLabel: 'Configuration as JSON',
    copy: 'Copy the JSON',
    cli: 'Read it from the command line',
    copyCli: 'Copy the command',
  },
  releases: {
    compare: 'Compare two releases',
    from: 'From',
    to: 'To',
    what: 'What to compare',
    configuration: 'Configuration',
    code: 'Code',
    same: 'Pick two different releases to see what changed between them.',
    noConfig: 'These releases have the same configuration apart from the version.',
    diffConfig: (from: string, to: string) => `Configuration from ${from} to ${to}`,
    diffCode: (from: string, to: string) => `Code from ${from} to ${to}`,
    between: (count: number) => `${plural(count, 'release')} between them`,
    betweenLabel: 'Releases between the two',
    by: (name: string, when: string) => `${name} · ${when}`,
    running: 'running',
    deploys: 'Recent deploys here',
    deploysLabel: (name: string, env: string) => `Recent deploys of ${name} to ${env}`,
    noDeploys: 'Nothing has been deployed here yet.',
    version: 'Version',
    status: 'Status',
    who: 'By',
    when: 'Started',
    allDeploys: 'All deploys of this service',
  },
} as const
