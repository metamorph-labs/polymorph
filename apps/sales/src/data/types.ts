/** What Plumbline keeps. A day is a whole number of days since 1 January 1970. */
export type Day = number

export type Region = 'na' | 'emea' | 'apac' | 'latam'
export const REGIONS: readonly Region[] = ['na', 'emea', 'apac', 'latam']

export type Role = 'lead' | 'rep' | 'ops'

export interface Person {
  id: string
  name: string
  title: string
  role: Role
  region: Region
  /** What a rep is asked to close in a quarter, in dollars. Zero for a person with no quota. */
  quota: number
}

export interface Account {
  id: string
  name: string
  industry: string
  region: Region
  city: string
  employees: number
  ownerId: string
  /** The day the account was first worked. */
  since: Day
}

export interface Contact {
  id: string
  accountId: string
  name: string
  title: string
  email: string
}

export type OpenStage = 'lead' | 'qualified' | 'proposal' | 'negotiation'
export type Stage = OpenStage | 'won' | 'lost'
export const OPEN_STAGES: readonly OpenStage[] = ['lead', 'qualified', 'proposal', 'negotiation']
export const STAGES: readonly Stage[] = [...OPEN_STAGES, 'won', 'lost']

export type Forecast = 'pipeline' | 'best' | 'commit'
export const FORECASTS: readonly Forecast[] = ['commit', 'best', 'pipeline']

export type Source = 'inbound' | 'outbound' | 'referral' | 'event' | 'partner'
export const SOURCES: readonly Source[] = ['inbound', 'outbound', 'referral', 'event', 'partner']

export type LostReason = 'price' | 'competitor' | 'timing' | 'noDecision' | 'fit'
export const LOST_REASONS: readonly LostReason[] = [
  'price',
  'competitor',
  'timing',
  'noDecision',
  'fit',
]

export interface StageChange {
  stage: Stage
  day: Day
}

export interface Deal {
  id: string
  name: string
  accountId: string
  ownerId: string
  /** In dollars. */
  value: number
  stage: Stage
  forecast: Forecast
  created: Day
  /** The day the deal is expected to close, or the day it closed. */
  close: Day
  source: Source
  nextStep: string
  nextStepDay: Day | null
  contactIds: string[]
  lostReason: LostReason | null
  /** Every stage the deal has been in, oldest first. The first is the day it was created. */
  history: StageChange[]
}

export type ActivityKind = 'call' | 'email' | 'meeting' | 'note'
export const ACTIVITY_KINDS: readonly ActivityKind[] = ['call', 'email', 'meeting', 'note']

export interface Activity {
  id: string
  dealId: string
  day: Day
  kind: ActivityKind
  text: string
  byId: string
}

export const isOpen = (deal: Deal): boolean => deal.stage !== 'won' && deal.stage !== 'lost'
