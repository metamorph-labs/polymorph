/** The shapes of the seeded data. Indexes point into the lists of `catalog.ts`. */

export const EVENT_TYPES = [
  'signup',
  'activate',
  'feature',
  'upgrade',
  'downgrade',
  'churn',
] as const
export type EventType = (typeof EVENT_TYPES)[number]

/** One thing an account did. */
export interface Event {
  /** The minute it happened, in UTC, since 1 January 1970. */
  t: number
  /** The account's index. */
  a: number
  /** An index into `EVENT_TYPES`. */
  type: number
  /** The account's plan once the event has happened. */
  plan: number
  device: number
  /** The feature used, or -1 when the event is not a feature use. */
  feature: number
  /** What the event did to the account's monthly revenue, in US cents. */
  amount: number
  /** The plan before the event, for an event that moves revenue from one plan to another. */
  fromPlan: number
  /** The account's monthly revenue before the event, in US cents. */
  prev: number
}

/** One of Ferrule's customers, as it stands on the last day of data. */
export interface Account {
  index: number
  /** The id an address names, `a-1042`. */
  id: string
  name: string
  country: number
  channel: number
  /** The device most of its use comes from. */
  device: number
  seats: number
  signupMinute: number
  /** The minute it first finished setting up, or `null` when it never has. */
  activatedMinute: number | null
  plan: number
  /** Monthly revenue, in US cents. */
  mrr: number
  churned: boolean
}

export interface Dataset {
  accounts: readonly Account[]
  /** Every event, oldest first. */
  events: readonly Event[]
  /** Each account's events, oldest first, by the account's index. */
  byAccount: readonly (readonly Event[])[]
  /** The first and the last day that have data, in UTC. */
  firstDay: number
  lastDay: number
  /** The first day of the launch and of the bad week. */
  launchDay: number
  outageDay: number
}

export const DIMS = ['plan', 'country', 'channel', 'device', 'feature'] as const
export type Dim = (typeof DIMS)[number]
