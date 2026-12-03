import type {
  Account,
  Activity,
  ActivityKind,
  Contact,
  Day,
  Deal,
  Forecast,
  LostReason,
  OpenStage,
  Person,
  Region,
  Source,
} from '../data/types'
import type { Period } from '../logic/period'

export const STATE_VERSION = 1
const STORAGE_KEY = 'plumbline:state'

export type Density = 'system' | 'compact' | 'standard' | 'comfortable'
export type LoadSpeed = 'off' | 'normal' | 'slow'
export const LOAD_MS: Record<LoadSpeed, number> = { off: 0, normal: 500, slow: 2600 }

export interface Settings {
  density: Density
  load: LoadSpeed
  /** The month the fiscal year begins, from 0, January. */
  fiscalStart: number
  /** An open deal with no activity for this many days needs attention. */
  stalledDays: number
}

export const DEFAULT_SETTINGS: Settings = {
  density: 'system',
  load: 'normal',
  fiscalStart: 0,
  stalledDays: 14,
}

export type PipelineLayout = 'board' | 'table'
export type Closing = 'any' | 'period' | 'overdue'
export type Health = 'any' | 'attention'

/** What the pipeline page shows, kept so that coming back finds it as it was left. */
export interface PipelineView {
  view: PipelineLayout
  query: string
  ownerId: string | null
  region: Region | null
  closing: Closing
  health: Health
}

export type ForecastQuarter = 'this' | 'next'

export interface AppState {
  version: number
  /** When the demo data was made. */
  seededAt: number
  /** The person signed in, or `null`. */
  accountId: string | null
  people: Person[]
  accounts: Account[]
  contacts: Contact[]
  deals: Deal[]
  activities: Activity[]
  /** Counts the records made this session, so each takes an id nothing else has. */
  serial: number
  settings: Settings
  period: Period
  pipeline: PipelineView
  forecast: ForecastQuarter
}

/** What the deal form holds. */
export interface DealDraft {
  name: string
  accountId: string
  ownerId: string
  value: number
  stage: OpenStage
  forecast: Forecast
  close: Day
  source: Source
  nextStep: string
  nextStepDay: Day | null
}

export type Action =
  | { type: 'signIn'; accountId: string }
  | { type: 'signOut' }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'period'; patch: Partial<Period> }
  | { type: 'pipeline'; patch: Partial<PipelineView> }
  | { type: 'forecastQuarter'; value: ForecastQuarter }
  | { type: 'createDeal'; draft: DealDraft; today: Day }
  | { type: 'editDeal'; id: string; draft: DealDraft; today: Day }
  | { type: 'move'; ids: readonly string[]; stage: OpenStage; today: Day }
  | { type: 'win'; id: string; value: number; day: Day }
  | {
      type: 'lose'
      id: string
      reason: LostReason
      note: string
      day: Day
      byId: string
    }
  | { type: 'delete'; ids: readonly string[] }
  | { type: 'restore'; deals: Deal[]; activities: Activity[] }
  | { type: 'forecast'; id: string; forecast: Forecast }
  | { type: 'nextStep'; id: string; text: string; day: Day | null }
  | { type: 'log'; dealId: string; kind: ActivityKind; text: string; day: Day; byId: string }
  | { type: 'quotas'; quotas: Readonly<Record<string, number>> }
  | { type: 'reset'; state: AppState }

/** The id the next deal made this session takes. */
export const nextDealId = (state: AppState): string => `d-${2001 + state.serial}`

const change = (state: AppState, id: string, edit: (deal: Deal) => Deal): AppState => ({
  ...state,
  deals: state.deals.map((deal) => (deal.id === id ? edit(deal) : deal)),
})

/** A deal in a new stage on a day. A deal already in the stage is left as it is. */
function staged(deal: Deal, stage: Deal['stage'], day: Day): Deal {
  if (deal.stage === stage) return deal
  return { ...deal, stage, history: [...deal.history, { stage, day }] }
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'signIn': {
      // A rep's pipeline opens on the rep's own deals.
      const person = state.people.find((candidate) => candidate.id === action.accountId)
      const ownerId = person?.role === 'rep' ? person.id : null
      return { ...state, accountId: action.accountId, pipeline: { ...state.pipeline, ownerId } }
    }
    case 'signOut':
      return { ...state, accountId: null }
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'period':
      return { ...state, period: { ...state.period, ...action.patch } }
    case 'pipeline':
      return { ...state, pipeline: { ...state.pipeline, ...action.patch } }
    case 'forecastQuarter':
      return { ...state, forecast: action.value }
    case 'createDeal': {
      const { draft, today } = action
      const deal: Deal = {
        ...draft,
        id: nextDealId(state),
        created: today,
        contactIds: state.contacts
          .filter((contact) => contact.accountId === draft.accountId)
          .slice(0, 1)
          .map((contact) => contact.id),
        lostReason: null,
        history: [{ stage: draft.stage, day: today }],
      }
      return { ...state, serial: state.serial + 1, deals: [deal, ...state.deals] }
    }
    case 'editDeal':
      return change(state, action.id, (deal) => {
        const { stage, ...rest } = action.draft
        const moved = deal.accountId !== rest.accountId
        return staged(
          { ...deal, ...rest, contactIds: moved ? [] : deal.contactIds },
          stage,
          action.today,
        )
      })
    case 'move': {
      const ids = new Set(action.ids)
      return {
        ...state,
        deals: state.deals.map((deal) =>
          ids.has(deal.id)
            ? { ...staged(deal, action.stage, action.today), lostReason: null }
            : deal,
        ),
      }
    }
    case 'win':
      return change(state, action.id, (deal) => ({
        ...staged(deal, 'won', action.day),
        value: action.value,
        close: action.day,
        forecast: 'commit',
        lostReason: null,
      }))
    case 'lose': {
      const next = change(state, action.id, (deal) => ({
        ...staged(deal, 'lost', action.day),
        close: action.day,
        lostReason: action.reason,
      }))
      if (action.note.trim() === '') return next
      return reducer(next, {
        type: 'log',
        dealId: action.id,
        kind: 'note',
        text: action.note.trim(),
        day: action.day,
        byId: action.byId,
      })
    }
    case 'delete': {
      const ids = new Set(action.ids)
      return {
        ...state,
        deals: state.deals.filter((deal) => !ids.has(deal.id)),
        activities: state.activities.filter((activity) => !ids.has(activity.dealId)),
      }
    }
    case 'restore':
      return { ...state, deals: action.deals, activities: action.activities }
    case 'forecast':
      return change(state, action.id, (deal) => ({ ...deal, forecast: action.forecast }))
    case 'nextStep':
      return change(state, action.id, (deal) => ({
        ...deal,
        nextStep: action.text,
        nextStepDay: action.day,
      }))
    case 'log':
      return {
        ...state,
        serial: state.serial + 1,
        activities: [
          ...state.activities,
          {
            id: `v-n${state.serial + 1}`,
            dealId: action.dealId,
            day: action.day,
            kind: action.kind,
            text: action.text,
            byId: action.byId,
          },
        ],
      }
    case 'quotas':
      return {
        ...state,
        people: state.people.map((person) =>
          person.id in action.quotas
            ? { ...person, quota: action.quotas[person.id] ?? person.quota }
            : person,
        ),
      }
    case 'reset':
      return { ...action.state, accountId: state.accountId }
  }
}

/** The state the browser kept, or `null` when there is none or it is from another version. */
export function readStored(): AppState | null {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY)
    if (text === null) return null
    const stored = JSON.parse(text) as Partial<AppState>
    if (stored.version !== STATE_VERSION || !Array.isArray(stored.deals)) return null
    return {
      ...(stored as AppState),
      settings: { ...DEFAULT_SETTINGS, ...stored.settings },
    }
  } catch {
    return null
  }
}

export function writeStored(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Nothing to do: the session still holds the state.
  }
}
