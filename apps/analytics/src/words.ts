import type { Dim } from './data/types'
import type { MeasureKey, MetricKey, RuleField, RuleOp } from './logic/query'
import type { Grain, Preset } from './logic/time'

/**
 * Every word a person reads in Tidemark. The screens bind these and write none of their own, so
 * the product's voice is in one file.
 */

export const count = (n: number, one: string, many: string): string =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

export const MEASURE_LABEL: Record<MeasureKey, string> = {
  signups: 'Sign-ups',
  activations: 'Activations',
  activationRate: 'Activation rate',
  activeAccounts: 'Active accounts',
  featureUses: 'Feature uses',
  usesPerActive: 'Uses per active account',
  upgrades: 'Upgrades',
  churned: 'Churned accounts',
  netMrr: 'Net new MRR',
  mrr: 'MRR',
}

export const MEASURE_HELP: Record<MeasureKey, string> = {
  signups: 'Accounts created in the period.',
  activations: 'Accounts that finished setting up in the period.',
  activationRate: 'Activations in the period, as a share of its sign-ups.',
  activeAccounts: 'Accounts that used at least one feature in the period. An account counts once.',
  featureUses: 'Every time an account used a feature.',
  usesPerActive: 'Feature uses divided by the accounts that made them.',
  upgrades: 'Moves to a larger plan.',
  churned: 'Paying accounts that cancelled.',
  netMrr: 'Monthly revenue added by new plans and upgrades, less downgrades and cancellations.',
  mrr: 'Monthly recurring revenue at the end of the period.',
}

export const DIM_LABEL: Record<Dim, string> = {
  plan: 'Plan',
  country: 'Country',
  channel: 'Channel',
  device: 'Device',
  feature: 'Feature',
}

export const GRAIN_LABEL: Record<Grain, string> = { day: 'Day', week: 'Week', month: 'Month' }

export const PRESET_LABEL: Record<Preset, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  '180d': 'Last 6 months',
  '12m': 'Last 12 months',
  ytd: 'This year so far',
}

export const METRIC_LABEL: Record<MetricKey, string> = {
  uses: 'Feature uses',
  activeDays: 'Active days',
  features: 'Features used',
  seats: 'Seats',
  mrr: 'MRR',
  tenure: 'Days since sign-up',
  daysToActivate: 'Days to activate',
}

export const FIELD_LABEL: Record<RuleField, string> = {
  plan: 'Plan',
  country: 'Country',
  channel: 'Channel',
  device: 'Main device',
  feature: 'Feature',
  seats: 'Seats',
  mrr: 'MRR in US dollars',
  tenure: 'Days since sign-up',
  activated: 'Activated',
  churned: 'Cancelled',
}

export const OP_LABEL: Record<RuleOp, string> = {
  is: 'is',
  isNot: 'is not',
  atLeast: 'is at least',
  atMost: 'is at most',
}

/** How a feature rule reads: an account has used a feature, or has not. */
export const FEATURE_OP_LABEL: Record<'is' | 'isNot', string> = {
  is: 'has been used',
  isNot: 'has never been used',
}

export const YES_NO = { yes: 'Yes', no: 'No' } as const

export const REPORT_WORDS = {
  other: 'Other',
  all: 'All accounts',
  current: 'This period',
  previous: 'Previous period',
  weekOf: (date: string) => `Week of ${date}`,
  date: 'Date',
  total: 'Total',
  change: 'Change',
  share: 'Share',
  accounts: 'Accounts',
  account: 'Account',
  group: 'Group',
  step: 'Step',
  ofFirst: 'Of the first step',
  ofPrevious: 'Of the step before',
  medianTime: 'Median time from the step before',
  conversion: 'Conversion',
  cohort: 'Cohort',
  cohortSize: 'Accounts',
  period: (every: 'week' | 'month', nth: number) => `${every === 'week' ? 'Week' : 'Month'} ${nth}`,
  periodHeader: 'Since sign-up',
  statistic: 'Statistic',
  value: 'Value',
  stats: {
    count: 'Accounts',
    mean: 'Mean',
    min: 'Smallest',
    p10: '10th percentile',
    p25: '25th percentile',
    median: 'Median',
    p75: '75th percentile',
    p90: '90th percentile',
    max: 'Largest',
  },
  axis: 'Measure',
  paying: 'Paying',
  free: 'Free',
  minutes: (n: number) =>
    n < 90
      ? `${Math.round(n)} min`
      : n < 2880
        ? `${(n / 60).toFixed(1)} hours`
        : `${(n / 1440).toFixed(1)} days`,
  steps: {
    signup: 'Signed up',
    activate: 'Activated',
    feature: (name: string) => `Used ${name}`,
    anyFeature: 'Used any feature',
    upgrade: 'Upgraded',
  },
  axes: {
    activated: 'Activated',
    paying: 'Paying',
    multiFeature: 'Uses 3+ features',
    retained: 'Active in week 5',
    weeklyActive: 'Active last week',
    handheld: 'Mainly on mobile or tablet',
  },
  axisHelp: {
    activated: 'The share that finished setting up.',
    paying: 'The share on a paid plan today.',
    multiFeature: 'The share that has used three or more features.',
    retained:
      'Of accounts at least five weeks old, the share that used a feature in their fifth week.',
    weeklyActive: 'The share that used a feature in the last seven days of data.',
    handheld: 'The share whose main device is a phone or a tablet.',
  },
  sampled: (shown: string, total: string) =>
    `Showing ${shown} of ${total} accounts, evenly sampled.`,
  correlation: 'Correlation',
  shareActive: 'Share still active',
  shareOfAccounts: 'Share of accounts',
  errors: {
    measure: (key: string) => `This report measures "${key}", which Tidemark no longer has.`,
    steps: 'A funnel needs at least two steps.',
    axes: 'A profile needs three to six measures.',
    groups: 'Pick at least one group to profile.',
  },
} as const

export const CHART = {
  date: 'Date',
  sinceSignUp: 'Since sign-up',
  cohort: 'Cohort',
  accounts: 'Accounts',
} as const

export const KIND_LABEL = {
  trend: 'Trend',
  funnel: 'Funnel',
  retention: 'Retention',
  breakdown: 'Breakdown',
  distribution: 'Distribution',
  scatter: 'Scatter',
  profile: 'Profile',
} as const

export const KIND_HELP = {
  trend: 'A measure over time, split or against the period before.',
  funnel: 'How many accounts get from one step to the next.',
  retention: 'Which sign-up cohorts keep coming back.',
  breakdown: 'A measure by plan, country, channel, device or feature.',
  distribution: 'How one number is spread across accounts.',
  scatter: 'Two numbers an account, to see whether they move together.',
  profile: 'A few groups compared on the same measures.',
} as const

export const SHELL = {
  brand: 'Tidemark',
  workspace: 'Ferrule',
  location: 'You are here',
  nav: {
    home: 'Overview',
    reports: 'Reports',
    accounts: 'Accounts',
    segments: 'Segments',
    annotations: 'Annotations',
    settings: 'Settings',
  },
  groups: { read: 'Read', define: 'Define', workspace: 'Workspace' },
  search: 'Search and commands',
  newReport: 'New report',
  newReportOf: (kind: string) => `New ${kind.toLowerCase()}`,
  shortcuts: 'Keyboard shortcuts',
  account: 'Account',
  signOut: 'Sign out',
  signedOut: 'You are signed out.',
  command: {
    label: 'Search and commands',
    placeholder: 'Find a report, an account or a page',
    empty: 'Nothing by that name. Try a report, an account or a page.',
    escape: 'to close',
    pages: 'Pages',
    create: 'Create',
    reports: 'Reports',
    accounts: 'Accounts',
    segments: 'Segments',
    newSegment: 'New segment',
    newAnnotation: 'Annotate a date',
  },
  keys: {
    title: 'Keyboard shortcuts',
    description: 'Tidemark works without a mouse. These work from any page.',
    close: 'Close',
    palette: 'Search and commands',
    help: 'This list',
    search: 'Jump to the page’s search',
    chart: 'In a chart',
    chartHelp: 'Move along the marks',
    chartSelect: 'Open the accounts behind the mark',
    chartBrush: 'Brush a date range on a trend',
    chartCommit: 'Apply the brushed range',
    chartClear: 'Leave the chart’s reading',
    or: 'or',
    then: 'then',
  },
  notFound: {
    title: 'Nothing at this address',
    body: 'The page may have moved, or the link was mistyped. Your reports are safe.',
    action: 'Back to the overview',
  },
} as const

export const SIGN_IN = {
  title: 'Sign in to Tidemark',
  description:
    'Pick who you are today. Nothing leaves this browser, and nothing here is a real account.',
  accounts: 'Stand-in accounts',
  submit: (first: string) => `Continue as ${first}`,
  footer:
    'Tidemark is a demo built from Polymorph’s members. The product it measures, Ferrule, is made up too.',
  art: 'A tide table drawn as a chart: a line of readings over bands of water, with one reading marked.',
} as const

export const HOME = {
  title: (first: string) => `Good to see you, ${first}`,
  description: (range: string) => `${range}, against the same number of days before.`,
  range: 'Period',
  ranges: { '7d': '7 days', '30d': '30 days', '90d': '90 days', '12m': '12 months' },
  segment: 'Accounts',
  everyone: 'All accounts',
  arrange: 'Arrange',
  refresh: 'Refresh',
  refreshed: 'The numbers are up to date.',
  stats: {
    active: 'Active accounts',
    signups: 'Sign-ups',
    activation: 'Activation rate',
    mrr: 'MRR',
    spark: (label: string) => `${label}, day by day`,
    against: (value: string, direction: 'up' | 'down') =>
      `${direction === 'up' ? 'Up' : 'Down'} ${value} on the period before`,
    loading: 'Loading the number',
  },
  pins: {
    open: 'Open report',
    more: (name: string) => `More for ${name}`,
    up: 'Move up',
    down: 'Move down',
    wide: 'Full width',
    half: 'Half width',
    unpin: 'Unpin',
    unpinned: (name: string) => `Unpinned "${name}".`,
    undo: 'Undo',
    broken: 'This report cannot run as it is saved.',
    fix: 'Open it to fix it',
    emptyTitle: 'Nothing is pinned yet',
    emptyBody:
      'Pin the reports you read every morning, and they will be here with their latest numbers.',
    emptyAction: 'Browse reports',
    noData: 'No events match this report’s filters in this period.',
  },
  arrangeDrawer: {
    title: 'Arrange the overview',
    description:
      'Pinned reports are drawn in this order. A full-width report takes a row of its own.',
    list: 'Pinned reports',
    done: 'Done',
    width: (name: string) => `Width of ${name}`,
    upOf: (name: string) => `Move ${name} up`,
    downOf: (name: string) => `Move ${name} down`,
    unpinOf: (name: string) => `Unpin ${name}`,
    add: 'Pin another report',
    addPlaceholder: 'Find a report to pin',
    none: 'Every report is already pinned.',
    empty: 'Nothing is pinned. Pick a report below to start.',
  },
  goals: {
    title: 'Goals this month',
    signups: 'Sign-ups',
    signupsOf: (value: string, goal: string) => `${value} of ${goal}`,
    activation: 'Activation rate',
    activationOf: (value: string, goal: string) => `${value} against a goal of ${goal}`,
    edit: 'Change goals',
    editTitle: 'Goals for the month',
    signupsField: 'Sign-ups this month',
    activationField: 'Activation rate, percent',
    save: 'Save goals',
    cancel: 'Cancel',
    saved: 'Goals saved.',
    signupsError: 'Enter a goal of at least one sign-up.',
    activationError: 'Enter a rate from 1 to 100.',
  },
  usage: {
    title: 'Plan usage',
    events: 'Events tracked this month',
    eventsOf: (used: string, quota: string) => `${used} of ${quota}`,
    seats: 'Seats',
    seatsOf: (used: number, quota: number) => `${used} of ${quota}`,
    high: 'Nearly full',
    over: 'Over the plan',
  },
  annotations: {
    title: 'Annotated dates',
    label: 'Annotated dates, newest first',
    all: 'All annotations',
    none: 'No dates are annotated.',
  },
  recent: {
    title: 'Recently changed',
    label: 'Reports changed lately',
    by: (name: string) => `by ${name}`,
  },
} as const

export const COMMON = {
  undo: 'Undo',
  cancel: 'Cancel',
  close: 'Close',
  save: 'Save',
  delete: 'Delete',
  back: 'Back',
  refresh: 'Refresh',
  copied: 'Copied',
  none: 'None',
  loading: 'Loading',
} as const
