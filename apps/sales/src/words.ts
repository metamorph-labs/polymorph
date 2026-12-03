import type { ActivityKind, Forecast, LostReason, Region, Source, Stage } from './data/types'
import type { AttentionReason } from './logic/metrics'
import type { Preset } from './logic/period'

/** Every word a person reads in Plumbline, in one place. */

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`

export const STAGE_LABEL: Record<Stage, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export const FORECAST_LABEL: Record<Forecast, string> = {
  commit: 'Commit',
  best: 'Best case',
  pipeline: 'Pipeline',
}

export const REGION_LABEL: Record<Region, string> = {
  na: 'North America',
  emea: 'EMEA',
  apac: 'APAC',
  latam: 'Latin America',
}

export const SOURCE_LABEL: Record<Source, string> = {
  inbound: 'Inbound',
  outbound: 'Outbound',
  referral: 'Referral',
  event: 'Event',
  partner: 'Partner',
}

export const REASON_LABEL: Record<LostReason, string> = {
  price: 'Price',
  competitor: 'Chose a competitor',
  timing: 'Timing',
  noDecision: 'No decision',
  fit: 'Not a fit',
}

export const KIND_LABEL: Record<ActivityKind, string> = {
  call: 'Call',
  email: 'Email',
  meeting: 'Meeting',
  note: 'Note',
}

export const MONTHS: readonly string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export const COMMON = {
  undo: 'Undo',
  cancel: 'Cancel',
  close: 'Close',
  save: 'Save',
  none: 'None',
  loading: 'Loading',
  refresh: 'Refresh',
  today: 'today',
  /** A day set against today: `today`, `in 3 days`, `2 days ago`. */
  fromToday: (days: number): string =>
    days === 0
      ? 'today'
      : days === 1
        ? 'tomorrow'
        : days === -1
          ? 'yesterday'
          : days > 0
            ? `in ${days} days`
            : `${-days} days ago`,
  quarter: (quarter: number, year: number, fiscal: boolean): string =>
    fiscal ? `Q${quarter} FY${String(year).slice(2)}` : `Q${quarter} ${year}`,
  dealId: (id: string): string => id.toUpperCase(),
}

export const PERIOD = {
  label: 'Period',
  presets: {
    month: 'Month',
    quarter: 'Quarter',
    year: 'Year',
    custom: 'Custom',
  } satisfies Record<Preset, string>,
  /** What the period is called in a sentence. */
  named: {
    month: 'this month',
    quarter: 'this quarter',
    year: 'this year',
    custom: 'the chosen dates',
  } satisfies Record<Preset, string>,
  before: {
    month: 'last month',
    quarter: 'last quarter',
    year: 'last year',
    custom: 'the days before',
  } satisfies Record<Preset, string>,
  range: 'Dates',
  rangeStart: 'From',
  rangeEnd: 'To',
  compare: 'Compare',
  compareOn: 'Comparing with the period before',
}

export const SHELL = {
  brand: 'Plumbline',
  company: 'Corvane',
  nav: {
    overview: 'Overview',
    pipeline: 'Pipeline',
    forecast: 'Forecast',
    accounts: 'Accounts',
    team: 'Team',
    settings: 'Settings',
  },
  groups: { sell: 'Selling', people: 'Book of business', workspace: 'Workspace' },
  location: 'Where you are',
  newDeal: 'New deal',
  search: 'Search',
  shortcuts: 'Keyboard shortcuts',
  account: 'Account menu',
  signOut: 'Sign out',
  signedOut: 'Signed out',
  look: {
    label: 'Appearance',
    system: 'Design system',
    palette: 'Palette',
    mode: 'Mode',
    modes: { light: 'Light', dark: 'Dark', system: 'System' },
  },
  command: {
    label: 'Search Plumbline',
    placeholder: 'Find a deal, an account or a page',
    empty: 'Nothing matches that.',
    escape: 'Esc to close',
    pages: 'Pages',
    actions: 'Actions',
    deals: 'Open deals',
    accounts: 'Accounts',
  },
  keys: {
    title: 'Keyboard shortcuts',
    description: 'They work anywhere outside a field.',
    close: 'Close',
    palette: 'Search deals, accounts and pages',
    search: 'Jump to the page’s search field',
    newDeal: 'Start a new deal',
    help: 'Show this list',
    chart: 'Read a chart point by point, once it has focus',
    or: 'or',
  },
  notFound: {
    title: 'There’s nothing at this address',
    body: 'The link may be old, or the deal may have been deleted.',
    action: 'Back to the overview',
  },
}

export const SIGN_IN = {
  title: 'Sign in to Plumbline',
  description: 'Pick one of Corvane’s sales team. Nothing leaves this browser.',
  accounts: 'Who are you today?',
  submit: (first: string) => `Continue as ${first}`,
  footer: 'A demo with made-up people, companies and numbers.',
  art: 'A rising line of revenue against a dashed target, drawn over a grid',
}

export const OVERVIEW = {
  title: (first: string) => `Good to see you, ${first}`,
  description: (range: string) => `Corvane sales, ${range}`,
  stats: {
    revenue: 'Revenue',
    revenueOf: (share: string, target: string) => `${share} of the ${target} target`,
    pipeline: 'Open pipeline',
    pipelineOf: (deals: number) => plural(deals, 'open deal', 'open deals'),
    winRate: 'Win rate',
    winRateOf: (won: number, lost: number) => `${won} won, ${lost} lost`,
    average: 'Average deal',
    averageOf: (won: number) => `Across ${plural(won, 'won deal', 'won deals')}`,
    against: (value: string, direction: 'up' | 'down', before: string) =>
      `${direction === 'up' ? 'Up' : 'Down'} ${value} on ${before}`,
    loading: 'Loading the figure',
    noCompare: 'Nothing to compare with',
    compared: (before: string) => `Against ${before}`,
  },
  trend: {
    title: 'Revenue against target',
    label: 'Won revenue adding up over the period',
    series: 'This period',
    before: 'Period before',
    target: 'Target',
    measure: 'Revenue',
    x: 'Date',
    note: (revenue: string, target: string, gap: string, ahead: boolean) =>
      ahead
        ? `${revenue} closed. That is ${gap} past the ${target} target.`
        : `${revenue} closed, with ${gap} to go to the ${target} target.`,
  },
  stages: {
    title: 'Open pipeline by stage',
    label: 'The value of open deals in each stage',
    measure: 'Open value',
    x: 'Stage',
    series: 'Open value',
    open: 'Open the pipeline',
    empty: 'No open deals',
  },
  funnel: {
    title: 'Stage conversion',
    label: 'How far the deals closed in the period came',
    note: (range: string) =>
      `Deals closed ${range}, won or lost, by the furthest stage each reached.`,
  },
  reps: {
    title: 'Revenue by rep',
    label: 'Won revenue for each rep against quota',
    series: 'Won',
    quota: 'Quota',
    measure: 'Revenue',
    x: 'Rep',
    all: 'See the leaderboard',
  },
  regions: {
    title: 'Revenue by region',
    label: 'Won revenue by the region of the account',
    center: 'Won',
    empty: 'Nothing was won in these dates.',
  },
  attention: {
    title: 'Needs attention today',
    label: 'Deals that need attention',
    none: 'Nothing is overdue or stalled. A good morning.',
    all: (count: number) => `All ${count} in the pipeline`,
    reason: {
      overdue: (days: number) => `Close date passed ${plural(days, 'day', 'days')} ago`,
      nextStep: (days: number) =>
        days === 0 ? 'Next step is due today' : `Next step ${plural(days, 'day', 'days')} late`,
      stalled: (days: number) => `No activity for ${days} days`,
    } satisfies Record<AttentionReason, (days: number) => string>,
    badge: {
      overdue: 'Overdue',
      nextStep: 'Next step',
      stalled: 'Stalled',
    } satisfies Record<AttentionReason, string>,
  },
  quota: {
    title: 'Team quota',
    label: 'Team quota attainment',
    of: (revenue: string, quota: string) => `${revenue} of ${quota}`,
    pace: (share: string) => `${share} of the period has passed.`,
  },
  wins: {
    title: 'Latest wins',
    label: 'The latest won deals',
    none: 'No wins in these dates yet.',
    by: (owner: string, value: string) => `${value} · ${owner}`,
  },
  emptyPeriod: {
    title: 'Nothing happened in these dates',
    body: 'No deal was created or closed in the period. Pick other dates to see the figures.',
    action: 'Show this quarter',
  },
}

export const PIPELINE = {
  title: 'Pipeline',
  description: (count: number, value: string) =>
    `${plural(count, 'open deal', 'open deals')} worth ${value}`,
  view: 'Layout',
  views: { board: 'Board', table: 'Table' },
  search: 'Search deals',
  searchPlaceholder: 'Deal or account',
  owner: 'Owner',
  anyOwner: 'Every owner',
  region: 'Region',
  anyRegion: 'Every region',
  closing: 'Closing',
  closings: {
    any: 'Closing any time',
    period: 'Closing in the period',
    overdue: 'Past close date',
  },
  health: 'Health',
  healths: { any: 'Every deal', attention: 'Needs attention' },
  filters: 'Filters',
  clear: 'Clear filters',
  results: (shown: number, total: number) => `${shown} of ${plural(total, 'deal', 'deals')}`,
  empty: {
    title: 'No deal matches these filters',
    body: 'Try another owner or region, or clear the filters to see every open deal.',
  },
  none: {
    title: 'The pipeline is empty',
    body: 'Every deal is closed. Start a new one to fill the board.',
  },
  column: (stage: string, count: number, value: string) =>
    `${stage}, ${plural(count, 'deal', 'deals')}, ${value}`,
  columnEmpty: 'No deals here.',
  more: (count: number) => `${count} more in the table`,
  addTo: (stage: string) => `New deal in ${stage}`,
  actionsFor: (name: string) => `Actions for ${name}`,
  moveTo: (stage: string) => `Move to ${stage}`,
  move: 'Move to stage',
  open: 'Open deal',
  edit: 'Edit',
  win: 'Mark won',
  lose: 'Mark lost',
  delete: 'Delete',
  closes: (when: string) => `Closes ${when}`,
  overdue: (days: number) => `${plural(days, 'day', 'days')} overdue`,
  table: 'Open deals',
  columns: {
    deal: 'Deal',
    account: 'Account',
    stage: 'Stage',
    owner: 'Owner',
    value: 'Value',
    close: 'Close date',
    forecast: 'Forecast',
    touched: 'Last activity',
    actions: 'Actions',
  },
  selectRow: (name: string) => `Select ${name}`,
  selected: (count: number) => `${count} selected`,
  selectAll: 'Select all deals',
  pages: 'Pages of deals',
  loading: 'Loading the pipeline',
}

export const DEAL = {
  back: 'Pipeline',
  notFound: {
    title: 'This deal isn’t here',
    body: 'It may have been deleted. Deleted deals can be brought back with Undo right after.',
    action: 'Back to the pipeline',
  },
  win: 'Mark won',
  lose: 'Mark lost',
  reopen: 'Reopen',
  edit: 'Edit',
  more: 'More actions',
  delete: 'Delete deal',
  copyLink: 'Copy link',
  copied: 'Link copied',
  progress: 'Stage',
  stageSpoken: (stage: string, index: number, count: number) =>
    `${stage}, step ${index} of ${count}`,
  closedStep: 'Closed',
  moveTo: 'Stage',
  nextStep: {
    title: 'Next step',
    label: 'Next step',
    placeholder: 'What happens next?',
    due: (when: string) => `Due ${when}`,
    dueLabel: 'Due date',
    none: 'No date',
    closed: 'The deal is closed, so nothing is next.',
  },
  activity: {
    title: 'Activity',
    label: (name: string) => `Activity on ${name}`,
    kind: 'Kind of activity',
    text: 'What happened',
    placeholder: 'Called Astrid about the rollout dates…',
    add: 'Log activity',
    added: 'Activity logged',
    required: 'Write what happened first.',
    by: (kind: string, who: string) => `${kind} · ${who}`,
    created: 'Deal created',
    moved: (stage: string) => `Moved to ${stage}`,
    won: 'Deal won',
    lost: (reason: string) => `Deal lost: ${reason}`,
    older: (count: number) => `Show ${count} older`,
    failed: {
      title: 'The activity didn’t load',
      body: 'The connection dropped while fetching this deal’s history.',
      retry: 'Try again',
    },
  },
  contacts: {
    title: 'Contacts',
    label: 'Contacts on this deal',
    none: 'No contact is linked to this deal yet.',
  },
  facts: {
    title: 'Details',
    account: 'Account',
    owner: 'Owner',
    value: 'Value',
    weighted: 'Forecast category',
    close: 'Close date',
    closedOn: 'Closed on',
    created: 'Created',
    source: 'Source',
    reason: 'Lost because',
    id: 'Deal ID',
  },
  age: {
    title: 'Time in stage',
    label: 'Days in the current stage',
    text: (days: number, stage: string) => `${plural(days, 'day', 'days')} in ${stage}`,
    high: 'Longer than usual',
    over: 'Stalled',
    cycle: (days: number) => `${plural(days, 'day', 'days')} from created to closed`,
  },
  said: {
    moved: (name: string, stage: string) => `${name} moved to ${stage}`,
    movedMany: (count: number, stage: string) => `${count} deals moved to ${stage}`,
    won: (name: string, value: string) => `${name} won for ${value}`,
    lost: (name: string) => `${name} marked lost`,
    reopened: (name: string) => `${name} reopened`,
    deleted: (name: string) => `${name} deleted`,
    deletedMany: (count: number) => `${count} deals deleted`,
    created: (name: string) => `${name} created`,
    saved: (name: string) => `${name} saved`,
    forecast: (name: string, category: string) => `${name} is now ${category}`,
    nextStep: 'Next step saved',
  },
}

export const FORM = {
  createTitle: 'New deal',
  editTitle: 'Edit deal',
  description: 'A deal belongs to one account and one owner.',
  name: 'Deal name',
  namePlaceholder: 'Halvorsen Freight: Route planner',
  account: 'Account',
  accountPlaceholder: 'Search accounts',
  accountEmpty: 'No account matches.',
  owner: 'Owner',
  value: 'Value',
  stage: 'Stage',
  forecast: 'Forecast category',
  close: 'Expected close date',
  source: 'Source',
  nextStep: 'Next step',
  nextStepDay: 'Next step due',
  create: 'Create deal',
  save: 'Save changes',
  errors: {
    title: 'The deal can’t be saved yet',
    name: 'Give the deal a name.',
    account: 'Choose the account.',
    value: 'Enter a value above zero.',
    close: 'Choose the expected close date.',
  },
}

export const WIN = {
  title: (name: string) => `Mark ${name} won?`,
  description: 'Confirm the final value and the day it closed. It counts toward revenue at once.',
  value: 'Final value',
  day: 'Closed on',
  confirm: 'Mark won',
  valueError: 'Enter a value above zero.',
  dayError: 'Choose the day it closed.',
}

export const LOSE = {
  title: (name: string) => `Mark ${name} lost?`,
  description: 'The reason is kept with the deal and shows on the account’s history.',
  reason: 'Reason',
  reasonPlaceholder: 'Choose a reason',
  reasonError: 'Choose why the deal was lost.',
  note: 'Note',
  notePlaceholder: 'Anything the next person should know',
  confirm: 'Mark lost',
}

export const REMOVE = {
  title: (count: number, name: string) =>
    count === 1 ? `Delete ${name}?` : `Delete ${count} deals?`,
  body: 'The deal and its activity leave every figure. You can undo it right after.',
  confirm: 'Delete',
}

export const FORECAST = {
  title: 'Forecast',
  description: (quarter: string, range: string) => `${quarter}, ${range}`,
  quarter: 'Quarter',
  quarters: { this: 'This quarter', next: 'Next quarter' },
  stats: {
    closed: 'Closed',
    closedOf: (share: string) => `${share} of quota`,
    commit: 'Commit',
    commitHelp: 'Closed plus commit deals',
    best: 'Best case',
    bestHelp: 'Commit plus best-case deals',
    pipeline: 'Total pipeline',
    pipelineHelp: 'Everything that could close',
    loading: 'Loading the figure',
  },
  quota: {
    title: 'Against quota',
    label: 'The forecast against the team quota',
    of: (value: string, quota: string) => `${value} of ${quota}`,
    gap: (value: string) => `Commit is ${value} short of quota.`,
    over: (value: string) => `Commit is ${value} over quota.`,
    coverage: (ratio: string) => `Pipeline coverage is ${ratio} of what is left to close.`,
    covered: 'Quota is already met.',
  },
  months: {
    title: 'By month',
    label: 'The forecast for each month of the quarter',
    measure: 'Value',
    x: 'Month',
    quota: 'Monthly quota',
    note: (quota: string) => `The dashed line is a month’s share of quota, ${quota}.`,
    empty: 'Nothing closes in this quarter yet.',
  },
  history: {
    title: 'Open pipeline, last 12 weeks',
    label: 'The value open in each stage at the end of each week',
    measure: 'Open value',
    x: 'Week',
  },
  reps: {
    title: 'By rep',
    label: 'Each rep’s forecast against quota',
    rep: 'Rep',
    quota: 'Quota',
    closed: 'Closed',
    commit: 'Commit',
    best: 'Best case',
    attainment: 'To quota',
    attainmentLabel: (name: string) => `${name}, commit against quota`,
  },
  deals: {
    title: 'Deals closing in the quarter',
    label: 'Open deals closing in the quarter',
    deal: 'Deal',
    owner: 'Owner',
    stage: 'Stage',
    close: 'Close date',
    value: 'Value',
    category: 'Category',
    change: 'Change',
    categoryFor: (name: string) => `Change the forecast category of ${name}`,
    empty: {
      title: 'No open deal closes in this quarter',
      body: 'Deals appear here when their close date falls inside the quarter.',
    },
    pages: 'Pages of forecast deals',
  },
}

export const ACCOUNTS = {
  title: 'Accounts',
  description: (count: number) => `${count} carriers Corvane sells to`,
  search: 'Search accounts',
  searchPlaceholder: 'Name or city',
  region: 'Region',
  anyRegion: 'Every region',
  industry: 'Industry',
  anyIndustry: 'Every industry',
  owner: 'Owner',
  anyOwner: 'Every owner',
  filters: 'Filters',
  clear: 'Clear filters',
  results: (shown: number, total: number) => `${shown} of ${plural(total, 'account', 'accounts')}`,
  table: 'Accounts',
  columns: {
    account: 'Account',
    region: 'Region',
    owner: 'Owner',
    open: 'Open deals',
    pipeline: 'Pipeline',
    won: 'Won to date',
    last: 'Last activity',
  },
  never: 'No deals yet',
  empty: {
    title: 'No account matches',
    body: 'Check the spelling, or clear the filters to see every account.',
  },
  pages: 'Pages of accounts',
  loading: 'Loading accounts',
  detail: {
    back: 'Accounts',
    newDeal: 'New deal',
    meta: (industry: string, city: string) => `${industry} · ${city}`,
    stats: {
      won: 'Won to date',
      pipeline: 'Open pipeline',
      winRate: 'Win rate',
      deals: (won: number, lost: number, rate: string) =>
        `${won} won, ${lost} lost · ${rate} win rate`,
      open: (count: number) => plural(count, 'open deal', 'open deals'),
    },
    revenue: {
      title: 'Won revenue by quarter',
      label: 'Won revenue in each of the last eight quarters',
      measure: 'Revenue',
      x: 'Quarter',
      series: 'Won',
    },
    deals: {
      title: 'Deals',
      label: 'Every deal with this account',
      deal: 'Deal',
      stage: 'Stage',
      value: 'Value',
      close: 'Close date',
      owner: 'Owner',
      empty: {
        title: 'No deals yet',
        body: 'Start the first deal with this account.',
      },
    },
    history: {
      title: 'History',
      label: (name: string) => `History of ${name}`,
      none: 'Nothing has happened with this account yet.',
      older: (count: number) => `Show ${count} older`,
      on: (deal: string) => deal,
    },
    contacts: { title: 'Contacts', label: 'People at this account' },
    facts: {
      title: 'About',
      owner: 'Owner',
      region: 'Region',
      industry: 'Industry',
      city: 'City',
      employees: 'Employees',
      since: 'Working together since',
    },
    notFound: {
      title: 'This account isn’t here',
      body: 'The address names no account.',
      action: 'Back to accounts',
    },
  },
}

export const TEAM = {
  title: 'Team',
  description: (range: string) => `The leaderboard, ${range}`,
  editQuotas: 'Edit quotas',
  stats: {
    attainment: 'Team attainment',
    attainmentOf: (revenue: string, quota: string) => `${revenue} of ${quota}`,
    won: 'Deals won',
    wonOf: (lost: number) => `${lost} lost`,
    winRate: 'Win rate',
    winRateOf: (closed: number) => `Of ${closed} closed deals`,
    cycle: 'Sales cycle',
    cycleHelp: 'Created to won, on average',
  },
  table: 'Leaderboard',
  columns: {
    rank: 'Rank',
    rep: 'Rep',
    revenue: 'Won',
    quota: 'Quota',
    attainment: 'Attainment',
    winRate: 'Win rate',
    average: 'Average deal',
    trend: 'Six months',
  },
  attainmentLabel: (name: string) => `${name}, quota attainment`,
  trendLabel: (name: string) => `${name}, won revenue in each of the last six months`,
  detailsFor: (name: string | undefined) =>
    name === undefined ? 'Details' : `Details for ${name}`,
  detail: {
    attainment: (share: string, quota: string) => `${share} of ${quota}`,
    pipeline: 'Open pipeline',
    open: 'Open deals',
    cycle: 'Sales cycle',
    cycleDays: (days: number) => `${days} days`,
    won: 'Deals won',
    lost: 'Deals lost',
    biggest: 'Largest open deals',
    biggestLabel: (name: string) => `${name}’s largest open deals`,
    none: 'No open deals.',
    see: 'See in the pipeline',
  },
  cycle: {
    title: 'Deal size against sales cycle',
    label: 'Each closed deal: days from created to closed against its value',
    won: 'Won',
    lost: 'Lost',
    x: 'Days to close',
    y: 'Deal value',
    note: 'Every deal closed in the period. Larger deals take longer, and the lost ones end early.',
    empty: 'No deal closed in these dates.',
  },
  quotas: {
    title: 'Quarterly quotas',
    description: 'What each rep is asked to close in a quarter. Attainment follows at once.',
    field: (name: string) => name,
    error: 'Enter a quota above zero.',
    save: 'Save quotas',
    saved: 'Quotas saved',
    total: (value: string) => `Team quota: ${value} a quarter`,
  },
  loading: 'Loading the team',
}

export const SETTINGS = {
  title: 'Settings',
  description: 'Each change applies at once.',
  look: 'Appearance',
  mode: 'Mode',
  modeHelp: 'Light, dark, or whatever this device uses.',
  modes: { light: 'Light', dark: 'Dark', system: 'System' },
  system: 'Design system',
  systemHelp: 'The shape, depth and type of every page.',
  palette: 'Palette',
  paletteHelp: 'The accent and the chart colours.',
  density: 'Density',
  densityHelp: 'How much room rows and controls take.',
  densities: {
    system: 'The system’s own',
    compact: 'Compact',
    standard: 'Standard',
    comfortable: 'Comfortable',
  },
  selling: 'Selling',
  fiscal: 'Fiscal year starts',
  fiscalHelp: (quarter: string) => `Quarters and years follow it. Today is in ${quarter}.`,
  stalled: 'A deal is stalled after',
  stalledHelp: 'Days with no activity before an open deal needs attention.',
  stalledDays: (days: number) => `${days} days`,
  demo: 'Demo',
  load: 'Page loading',
  loadHelp: 'How long a page pretends to load the first time it opens.',
  loads: { off: 'Instant', normal: 'Normal', slow: 'Slow' },
  shortcuts: 'Keyboard shortcuts',
  shortcutsHelp: 'Everything the keyboard can do here.',
  reset: 'Reset the demo data',
  resetHelp: 'Brings back the seeded deals and quotas, dated from today.',
  resetAction: 'Reset',
  resetTitle: 'Reset the demo data?',
  resetBody: 'Every deal you created, moved or closed goes back to how the demo began.',
  resetConfirm: 'Reset the data',
  resetDone: 'The demo data is back to the start',
  account: 'Account',
  signedInAs: 'Signed in as',
  signOut: 'Sign out',
  signOutHelp: 'Back to the sign-in page. Your changes stay in this browser.',
}
