import { DEFAULT_PREFERENCES, type Preferences } from '../format'
import type { Segment } from '../logic/query'
import type { Annotation, Drill, ReportDef } from '../logic/reports'
import type { Preset } from '../logic/time'
import { seedState } from './seed'

/** What the workspace keeps, and every way it changes. */

export const STATE_VERSION = 3
const STORAGE_KEY = 'tidemark:state'

export interface Folder {
  id: string
  name: string
  parentId: string | null
}

export interface SavedReport {
  id: string
  name: string
  description: string
  folderId: string | null
  tags: string[]
  def: ReportDef
  ownerId: string
  createdAt: number
  updatedAt: number
}

export interface Pin {
  reportId: string
  /** Whether the pin takes the dashboard's full width. */
  wide: boolean
}

export type Density = 'system' | 'compact' | 'standard' | 'comfortable'
/** How long a page waits on its first visit: not at all, a moment, or long enough to watch. */
export type LoadSpeed = 'off' | 'normal' | 'slow'

export interface Settings {
  preferences: Preferences
  density: Density
  load: LoadSpeed
}

export const DEFAULT_SETTINGS: Settings = {
  preferences: DEFAULT_PREFERENCES,
  density: 'system',
  load: 'normal',
}

export const LOAD_MS: Record<LoadSpeed, number> = { off: 0, normal: 550, slow: 2600 }

export interface AppState {
  version: number
  /** When the demo data was made. The event stream ends the day before. */
  seededAt: number
  accountId: string | null
  reports: SavedReport[]
  folders: Folder[]
  pins: Pin[]
  segments: Segment[]
  annotations: Annotation[]
  /** Definitions being edited and not yet saved, by report id, or `new:<kind>`. */
  drafts: Record<string, ReportDef>
  /** The accounts the Accounts page is narrowed to, from a mark someone clicked. */
  drill: Drill | null
  home: { range: Preset; segmentId: string | null }
  goals: { signups: number; activationRate: number }
  settings: Settings
  /** The number the next id is made from. */
  serial: number
}

export interface ReportDetails {
  name: string
  description: string
  folderId: string | null
  tags: string[]
}

export type Action =
  | { type: 'signIn'; accountId: string }
  | { type: 'signOut' }
  | { type: 'draft'; key: string; def: ReportDef | null }
  | {
      type: 'createReport'
      id: string
      details: ReportDetails
      def: ReportDef
      from: string
      at: number
    }
  | { type: 'updateReport'; id: string; def: ReportDef; at: number }
  | { type: 'describeReport'; id: string; details: Partial<ReportDetails>; at: number }
  | { type: 'duplicateReport'; id: string; newId: string; name: string; at: number }
  | { type: 'deleteReports'; ids: readonly string[] }
  | { type: 'pin'; reportId: string }
  | { type: 'unpin'; reportId: string }
  | { type: 'movePin'; reportId: string; by: 1 | -1 }
  | { type: 'widenPin'; reportId: string; wide: boolean }
  | { type: 'addFolder'; id: string; name: string; parentId: string | null }
  | { type: 'saveSegment'; segment: Segment }
  | { type: 'deleteSegment'; id: string }
  | { type: 'saveAnnotation'; annotation: Annotation }
  | { type: 'deleteAnnotation'; id: string }
  | { type: 'drill'; drill: Drill | null }
  | { type: 'home'; patch: Partial<AppState['home']> }
  | { type: 'goals'; patch: Partial<AppState['goals']> }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'preferences'; patch: Partial<Preferences> }
  /** Puts slices back as they were: what Undo does after a delete. */
  | { type: 'restore'; patch: Partial<AppState> }
  | { type: 'reset'; at: number }

export function reducer(state: AppState, action: Action): AppState {
  const bump = { serial: state.serial + 1 }
  switch (action.type) {
    case 'signIn':
      return { ...state, accountId: action.accountId }
    case 'signOut':
      return { ...state, accountId: null }
    case 'draft': {
      const drafts = { ...state.drafts }
      if (action.def === null) delete drafts[action.key]
      else drafts[action.key] = action.def
      return { ...state, drafts }
    }
    case 'createReport': {
      const drafts = { ...state.drafts }
      delete drafts[action.from]
      const report: SavedReport = {
        id: action.id,
        ...action.details,
        def: action.def,
        ownerId: state.accountId ?? 'noor',
        createdAt: action.at,
        updatedAt: action.at,
      }
      return { ...state, ...bump, drafts, reports: [report, ...state.reports] }
    }
    case 'updateReport': {
      const drafts = { ...state.drafts }
      delete drafts[action.id]
      return {
        ...state,
        drafts,
        reports: state.reports.map((report) =>
          report.id === action.id ? { ...report, def: action.def, updatedAt: action.at } : report,
        ),
      }
    }
    case 'describeReport':
      return {
        ...state,
        reports: state.reports.map((report) =>
          report.id === action.id ? { ...report, ...action.details, updatedAt: action.at } : report,
        ),
      }
    case 'duplicateReport': {
      const source = state.reports.find((report) => report.id === action.id)
      if (source === undefined) return state
      const copy: SavedReport = {
        ...source,
        id: action.newId,
        name: action.name,
        def: state.drafts[action.id] ?? source.def,
        ownerId: state.accountId ?? source.ownerId,
        createdAt: action.at,
        updatedAt: action.at,
      }
      return { ...state, ...bump, reports: [copy, ...state.reports] }
    }
    case 'deleteReports': {
      const gone = new Set(action.ids)
      const drafts = { ...state.drafts }
      for (const id of gone) delete drafts[id]
      return {
        ...state,
        drafts,
        reports: state.reports.filter((report) => !gone.has(report.id)),
        pins: state.pins.filter((pin) => !gone.has(pin.reportId)),
      }
    }
    case 'pin':
      return state.pins.some((pin) => pin.reportId === action.reportId)
        ? state
        : { ...state, pins: [...state.pins, { reportId: action.reportId, wide: false }] }
    case 'unpin':
      return { ...state, pins: state.pins.filter((pin) => pin.reportId !== action.reportId) }
    case 'movePin': {
      const from = state.pins.findIndex((pin) => pin.reportId === action.reportId)
      const to = from + action.by
      if (from < 0 || to < 0 || to >= state.pins.length) return state
      const pins = [...state.pins]
      const [moved] = pins.splice(from, 1)
      if (moved !== undefined) pins.splice(to, 0, moved)
      return { ...state, pins }
    }
    case 'widenPin':
      return {
        ...state,
        pins: state.pins.map((pin) =>
          pin.reportId === action.reportId ? { ...pin, wide: action.wide } : pin,
        ),
      }
    case 'addFolder':
      return {
        ...state,
        ...bump,
        folders: [
          ...state.folders,
          { id: action.id, name: action.name, parentId: action.parentId },
        ],
      }
    case 'saveSegment': {
      const exists = state.segments.some((segment) => segment.id === action.segment.id)
      return {
        ...state,
        ...bump,
        segments: exists
          ? state.segments.map((segment) =>
              segment.id === action.segment.id ? action.segment : segment,
            )
          : [...state.segments, action.segment],
      }
    }
    case 'deleteSegment':
      return { ...state, segments: state.segments.filter((segment) => segment.id !== action.id) }
    case 'saveAnnotation': {
      const exists = state.annotations.some((annotation) => annotation.id === action.annotation.id)
      return {
        ...state,
        ...bump,
        annotations: exists
          ? state.annotations.map((annotation) =>
              annotation.id === action.annotation.id ? action.annotation : annotation,
            )
          : [...state.annotations, action.annotation],
      }
    }
    case 'deleteAnnotation':
      return {
        ...state,
        annotations: state.annotations.filter((annotation) => annotation.id !== action.id),
      }
    case 'drill':
      return { ...state, drill: action.drill }
    case 'home':
      return { ...state, home: { ...state.home, ...action.patch } }
    case 'goals':
      return { ...state, goals: { ...state.goals, ...action.patch } }
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'preferences':
      return {
        ...state,
        settings: {
          ...state.settings,
          preferences: { ...state.settings.preferences, ...action.patch },
        },
      }
    case 'restore':
      return { ...state, ...action.patch }
    case 'reset':
      return { ...seedState(action.at), accountId: state.accountId, settings: state.settings }
  }
}

/** The state the browser holds, or `null` when it holds none this version can read. */
export function readStored(): AppState | null {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY)
    if (text === null) return null
    const stored = JSON.parse(text) as Partial<AppState>
    if (stored.version !== STATE_VERSION || !Array.isArray(stored.reports)) return null
    return {
      ...(stored as AppState),
      settings: {
        ...DEFAULT_SETTINGS,
        ...stored.settings,
        preferences: { ...DEFAULT_PREFERENCES, ...stored.settings?.preferences },
      },
    }
  } catch {
    return null
  }
}

/** Storage that is absent, full or refused (a private window) stores nothing. */
export function writeStored(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Nothing to do: the session still holds the state.
  }
}

/** The folders under a folder, itself included. */
export function folderWithin(folders: readonly Folder[], id: string): Set<string> {
  const within = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const folder of folders) {
      if (folder.parentId !== null && within.has(folder.parentId) && !within.has(folder.id)) {
        within.add(folder.id)
        grew = true
      }
    }
  }
  return within
}

/** A folder's path in words: `Growth / Acquisition`. */
export function folderPath(folders: readonly Folder[], id: string | null): string {
  const names: string[] = []
  let at = folders.find((folder) => folder.id === id)
  while (at !== undefined) {
    names.unshift(at.name)
    const parent = at.parentId
    at = folders.find((folder) => folder.id === parent)
  }
  return names.join(' / ')
}
