import {
  secretFor,
  seedAudit,
  seedDeploys,
  seedIncidents,
  seedReleases,
  seedRules,
  seedTokens,
} from '../data/seed'
import type {
  AlertRule,
  AuditEvent,
  AuditSource,
  Deploy,
  EnvId,
  Incident,
  IncidentStatus,
  Release,
  Settings,
  Severity,
  Strategy,
  Token,
} from '../data/types'
import type { RuleDraft } from '../logic/alerts'
import { readDeploy } from '../logic/deploys'

/**
 * Everything a person changes, and the reducer that changes it. The state starts from the seeded
 * history and is kept in the browser, so what a person does is still there after a reload. Metrics
 * and log lines are not in it: they are computed from it and the clock.
 */

export const STATE_VERSION = 1

export interface AppState {
  version: number
  /** The moment the seeded history was written against. */
  seededAt: number
  /** The person signed in, or null. */
  accountId: string | null
  env: EnvId
  /** Whether the clock runs. Paused, every page shows the moment it stopped at. */
  live: boolean
  deploys: Deploy[]
  incidents: Incident[]
  rules: AlertRule[]
  tokens: Token[]
  audit: AuditEvent[]
  /** When each instance was last restarted by a person, by its slot. */
  restarts: Record<string, number>
  settings: Settings
  /** The last number an id was made from. */
  serial: number
}

export const DEFAULT_SETTINGS: Settings = {
  names: {},
  clock: 'local',
  window: '1h',
  density: 'system',
  notifyDeploys: true,
  notifyIncidents: true,
  wrapLogs: true,
}

export function seedState(now: number): AppState {
  const releases = seedReleases(now)
  const deploys = seedDeploys(now, releases)
  const incidents = seedIncidents(now)
  return {
    version: STATE_VERSION,
    seededAt: now,
    accountId: null,
    env: 'production',
    live: true,
    deploys,
    incidents,
    rules: seedRules(),
    tokens: seedTokens(now),
    audit: seedAudit(now, deploys, incidents),
    restarts: {},
    settings: DEFAULT_SETTINGS,
    serial: 1001 + deploys.length,
  }
}

/** The releases are a function of the seeded moment, so they are computed and never stored. */
export const releasesOf = (state: Pick<AppState, 'seededAt'>): Release[] =>
  seedReleases(state.seededAt)

export interface DeployDraft {
  serviceId: string
  env: EnvId
  version: string
  strategy: Exclude<Strategy, 'rollback'>
  bakeSeconds: number
  note: string
}

export interface IncidentDraft {
  title: string
  severity: Severity
  env: EnvId
  serviceIds: readonly string[]
  summary: string
}

export type Action =
  | { type: 'signIn'; accountId: string; at: number }
  | { type: 'signOut'; at: number }
  | { type: 'env'; env: EnvId }
  | { type: 'live'; on: boolean }
  | {
      type: 'startDeploy'
      id: string
      draft: DeployDraft
      previousVersion: string | null
      at: number
    }
  | { type: 'pauseDeploy'; id: string; at: number }
  | { type: 'resumeDeploy'; id: string; at: number }
  | { type: 'rollBack'; id: string; rollbackId: string; at: number }
  | { type: 'settle'; ids: readonly string[]; at: number }
  | { type: 'restart'; slot: string; instanceId: string; serviceId: string; at: number }
  | { type: 'declare'; id: string; draft: IncidentDraft; at: number }
  | { type: 'updateIncident'; id: string; status: IncidentStatus; text: string; at: number }
  | { type: 'reopenIncident'; id: string; at: number }
  | { type: 'saveRule'; id: string; draft: RuleDraft; env: EnvId; at: number }
  | { type: 'toggleRule'; id: string; on: boolean; at: number }
  | { type: 'muteRule'; id: string; until: number | null; at: number }
  | { type: 'deleteRule'; id: string; at: number }
  | { type: 'restoreRule'; rule: AlertRule; index: number; at: number }
  | {
      type: 'createToken'
      id: string
      name: string
      scopes: readonly string[]
      expiresAt: number | null
      at: number
    }
  | { type: 'rotateToken'; id: string; at: number }
  | { type: 'revokeToken'; id: string; at: number }
  | { type: 'restoreToken'; token: Token; index: number; at: number }
  | { type: 'rename'; name: string }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'reset'; at: number }

type Detail = AuditEvent['detail']

/** The state with one more event at the head of its trail, by the person signed in. */
function logged(
  state: AppState,
  at: number,
  action: string,
  target: string,
  href: string | null,
  detail: Detail = {},
  source: AuditSource = 'console',
): AppState {
  const event: AuditEvent = {
    id: `e-${5000 + state.audit.length + 1}`,
    at,
    actorId: state.accountId ?? 'ci',
    action,
    target,
    href,
    source,
    ip: '10.24.8.117',
    detail,
  }
  return { ...state, audit: [event, ...state.audit] }
}

const deployTarget = (deploy: Pick<Deploy, 'serviceId' | 'version' | 'env'>, names: Names) =>
  `${names[deploy.serviceId] ?? deploy.serviceId} ${deploy.version} to ${deploy.env}`

type Names = Readonly<Record<string, string>>

/**
 * The reducer. `names` maps a service's id to its name, which the audit trail writes.
 */
export function reducer(names: Names) {
  return function reduce(state: AppState, action: Action): AppState {
    switch (action.type) {
      case 'signIn':
        return logged(
          { ...state, accountId: action.accountId },
          action.at,
          'session.started',
          'Nightjar console',
          null,
        )
      case 'signOut':
        return {
          ...logged(state, action.at, 'session.ended', 'Nightjar console', null),
          accountId: null,
        }
      case 'env':
        return { ...state, env: action.env }
      case 'live':
        return { ...state, live: action.on }

      case 'startDeploy': {
        const deploy: Deploy = {
          id: action.id,
          serviceId: action.draft.serviceId,
          env: action.draft.env,
          version: action.draft.version,
          previousVersion: action.previousVersion,
          strategy: action.draft.strategy,
          bakeSeconds: action.draft.strategy === 'canary' ? action.draft.bakeSeconds : 0,
          byId: state.accountId ?? 'ci',
          note: action.draft.note.trim(),
          startedAt: action.at,
          pausedAt: null,
          pausedMs: 0,
          failsAt: null,
          cancelledAt: null,
          rollbackOf: null,
          rolledBackBy: null,
          regression: null,
          settled: false,
        }
        return logged(
          { ...state, deploys: [...state.deploys, deploy], serial: state.serial + 1 },
          action.at,
          'deploy.started',
          deployTarget(deploy, names),
          `/deploys/${deploy.id}`,
          {
            deploy: deploy.id,
            service: deploy.serviceId,
            environment: deploy.env,
            version: deploy.version,
            strategy: deploy.strategy,
          },
        )
      }
      case 'pauseDeploy':
      case 'resumeDeploy': {
        const deploy = state.deploys.find((held) => held.id === action.id)
        if (deploy === undefined) return state
        const pausing = action.type === 'pauseDeploy'
        if (pausing === (deploy.pausedAt !== null)) return state
        const next: Deploy = pausing
          ? { ...deploy, pausedAt: action.at }
          : {
              ...deploy,
              pausedAt: null,
              pausedMs: deploy.pausedMs + (action.at - (deploy.pausedAt ?? action.at)),
            }
        return logged(
          { ...state, deploys: state.deploys.map((held) => (held.id === action.id ? next : held)) },
          action.at,
          pausing ? 'deploy.paused' : 'deploy.resumed',
          deployTarget(deploy, names),
          `/deploys/${deploy.id}`,
          { deploy: deploy.id },
        )
      }
      case 'rollBack': {
        const deploy = state.deploys.find((held) => held.id === action.id)
        if (
          deploy === undefined ||
          deploy.rolledBackBy !== null ||
          deploy.previousVersion === null
        ) {
          return state
        }
        const reading = readDeploy(deploy, action.at)
        const rollback: Deploy = {
          id: action.rollbackId,
          serviceId: deploy.serviceId,
          env: deploy.env,
          version: deploy.previousVersion,
          previousVersion: deploy.version,
          strategy: 'rollback',
          bakeSeconds: 0,
          byId: state.accountId ?? 'ci',
          note: `Rollback of ${deploy.version}`,
          startedAt: action.at,
          pausedAt: null,
          pausedMs: 0,
          failsAt: null,
          cancelledAt: null,
          rollbackOf: deploy.id,
          rolledBackBy: null,
          regression: null,
          settled: false,
        }
        const stopped: Deploy = {
          ...deploy,
          rolledBackBy: rollback.id,
          // A deploy that is still running stops where it is.
          cancelledAt: reading.endedAt === null ? action.at : null,
          settled: true,
        }
        return logged(
          {
            ...state,
            deploys: [
              ...state.deploys.map((held) => (held.id === deploy.id ? stopped : held)),
              rollback,
            ],
            serial: state.serial + 1,
          },
          action.at,
          'deploy.rolled_back',
          deployTarget(deploy, names),
          `/deploys/${rollback.id}`,
          { deploy: deploy.id, rollback: rollback.id, from: deploy.version, to: rollback.version },
        )
      }
      case 'settle': {
        let next = {
          ...state,
          deploys: state.deploys.map((deploy) =>
            action.ids.includes(deploy.id) ? { ...deploy, settled: true } : deploy,
          ),
        }
        for (const id of action.ids) {
          const deploy = state.deploys.find((held) => held.id === id)
          if (deploy === undefined || deploy.settled) continue
          const reading = readDeploy(deploy, action.at)
          next = {
            ...logged(
              next,
              reading.endedAt ?? action.at,
              reading.status === 'failed' ? 'deploy.failed' : 'deploy.finished',
              deployTarget(deploy, names),
              `/deploys/${deploy.id}`,
              { deploy: deploy.id, seconds: Math.round(reading.elapsedMs / 1000) },
              'api',
            ),
          }
          const head = next.audit[0]
          if (head !== undefined) next.audit = [{ ...head, actorId: 'ci' }, ...next.audit.slice(1)]
        }
        return next
      }
      case 'restart':
        return logged(
          { ...state, restarts: { ...state.restarts, [action.slot]: action.at } },
          action.at,
          'instance.restarted',
          action.instanceId,
          `/services/${action.serviceId}`,
          { instance: action.instanceId, service: action.serviceId },
        )

      case 'declare': {
        const incident: Incident = {
          id: action.id,
          title: action.draft.title.trim(),
          severity: action.draft.severity,
          env: action.draft.env,
          serviceIds: action.draft.serviceIds,
          commanderId: state.accountId ?? 'imani',
          startedAt: action.at,
          resolvedAt: null,
          status: 'investigating',
          updates: [
            {
              id: `${action.id}-u1`,
              at: action.at,
              byId: state.accountId ?? 'imani',
              status: 'investigating',
              text: action.draft.summary.trim(),
            },
          ],
          review: null,
          impact: null,
        }
        return logged(
          { ...state, incidents: [incident, ...state.incidents] },
          action.at,
          'incident.declared',
          `${incident.id} ${incident.title}`,
          `/incidents/${incident.id}`,
          {
            incident: incident.id,
            severity: incident.severity,
            services: incident.serviceIds.join(', '),
          },
        )
      }
      case 'updateIncident': {
        const incident = state.incidents.find((held) => held.id === action.id)
        if (incident === undefined || incident.status === 'resolved') return state
        const resolved = action.status === 'resolved'
        const next: Incident = {
          ...incident,
          status: action.status,
          resolvedAt: resolved ? action.at : null,
          updates: [
            ...incident.updates,
            {
              id: `${incident.id}-u${incident.updates.length + 1}`,
              at: action.at,
              byId: state.accountId ?? 'imani',
              status: action.status,
              text: action.text.trim(),
            },
          ],
        }
        return logged(
          {
            ...state,
            incidents: state.incidents.map((held) => (held.id === action.id ? next : held)),
          },
          action.at,
          resolved ? 'incident.resolved' : 'incident.updated',
          `${incident.id} ${incident.title}`,
          `/incidents/${incident.id}`,
          { incident: incident.id, status: action.status },
        )
      }

      case 'reopenIncident': {
        const incident = state.incidents.find((held) => held.id === action.id)
        if (incident === undefined || incident.status !== 'resolved') return state
        // Reopening takes back the update that resolved it, so the incident reads as it did before.
        const updates = incident.updates.slice(0, -1)
        const next: Incident = {
          ...incident,
          status: updates[updates.length - 1]?.status ?? 'investigating',
          resolvedAt: null,
          updates,
        }
        return logged(
          {
            ...state,
            incidents: state.incidents.map((held) => (held.id === action.id ? next : held)),
          },
          action.at,
          'incident.reopened',
          `${incident.id} ${incident.title}`,
          `/incidents/${incident.id}`,
          { incident: incident.id, status: next.status },
        )
      }

      case 'saveRule': {
        const existing = state.rules.find((rule) => rule.id === action.id)
        const { draft } = action
        const rule: AlertRule = {
          id: action.id,
          name: draft.name.trim(),
          serviceId: draft.serviceId ?? '',
          env: existing?.env ?? action.env,
          metric: draft.metric,
          comparison: draft.comparison,
          threshold: draft.threshold ?? 0,
          forSeconds: draft.forSeconds ?? 0,
          severity: draft.severity,
          channels: draft.channels,
          description: draft.description.trim(),
          enabled: existing?.enabled ?? true,
          mutedUntil: existing?.mutedUntil ?? null,
        }
        return logged(
          {
            ...state,
            rules:
              existing === undefined
                ? [...state.rules, rule]
                : state.rules.map((held) => (held.id === rule.id ? rule : held)),
            serial: existing === undefined ? state.serial + 1 : state.serial,
          },
          action.at,
          existing === undefined ? 'rule.created' : 'rule.updated',
          rule.name,
          `/alerts/${rule.id}`,
          {
            rule: rule.id,
            metric: rule.metric,
            comparison: rule.comparison,
            threshold: rule.threshold,
            forSeconds: rule.forSeconds,
          },
        )
      }
      case 'toggleRule':
      case 'muteRule': {
        const rule = state.rules.find((held) => held.id === action.id)
        if (rule === undefined) return state
        const next: AlertRule =
          action.type === 'toggleRule'
            ? { ...rule, enabled: action.on }
            : { ...rule, mutedUntil: action.until }
        const name =
          action.type === 'toggleRule'
            ? action.on
              ? 'rule.enabled'
              : 'rule.disabled'
            : action.until === null
              ? 'rule.unmuted'
              : 'rule.muted'
        return logged(
          { ...state, rules: state.rules.map((held) => (held.id === rule.id ? next : held)) },
          action.at,
          name,
          rule.name,
          `/alerts/${rule.id}`,
          { rule: rule.id },
        )
      }
      case 'deleteRule': {
        const rule = state.rules.find((held) => held.id === action.id)
        if (rule === undefined) return state
        return logged(
          { ...state, rules: state.rules.filter((held) => held.id !== action.id) },
          action.at,
          'rule.deleted',
          rule.name,
          null,
          { rule: rule.id },
        )
      }
      case 'restoreRule': {
        if (state.rules.some((held) => held.id === action.rule.id)) return state
        const rules = [...state.rules]
        rules.splice(Math.min(action.index, rules.length), 0, action.rule)
        return logged(
          { ...state, rules },
          action.at,
          'rule.restored',
          action.rule.name,
          `/alerts/${action.rule.id}`,
          { rule: action.rule.id },
        )
      }

      case 'createToken': {
        const token: Token = {
          id: action.id,
          name: action.name.trim(),
          ...secretFor(`${action.id}:${action.at}`),
          scopes: action.scopes,
          createdById: state.accountId ?? 'imani',
          createdAt: action.at,
          lastUsedAt: null,
          expiresAt: action.expiresAt,
        }
        return logged(
          { ...state, tokens: [...state.tokens, token], serial: state.serial + 1 },
          action.at,
          'token.created',
          token.name,
          '/access',
          { token: token.id, prefix: token.prefix, scopes: token.scopes.join(', ') },
        )
      }
      case 'rotateToken': {
        const token = state.tokens.find((held) => held.id === action.id)
        if (token === undefined) return state
        const next: Token = { ...token, ...secretFor(`${token.id}:${action.at}`), lastUsedAt: null }
        return logged(
          { ...state, tokens: state.tokens.map((held) => (held.id === token.id ? next : held)) },
          action.at,
          'token.rotated',
          token.name,
          '/access',
          { token: token.id, oldPrefix: token.prefix, newPrefix: next.prefix },
        )
      }
      case 'revokeToken': {
        const token = state.tokens.find((held) => held.id === action.id)
        if (token === undefined) return state
        return logged(
          { ...state, tokens: state.tokens.filter((held) => held.id !== action.id) },
          action.at,
          'token.revoked',
          token.name,
          '/access',
          { token: token.id, prefix: token.prefix },
        )
      }
      case 'restoreToken': {
        if (state.tokens.some((held) => held.id === action.token.id)) return state
        const tokens = [...state.tokens]
        tokens.splice(Math.min(action.index, tokens.length), 0, action.token)
        return logged(
          { ...state, tokens },
          action.at,
          'token.restored',
          action.token.name,
          '/access',
          { token: action.token.id },
        )
      }

      case 'rename':
        if (state.accountId === null) return state
        return {
          ...state,
          settings: {
            ...state.settings,
            names: { ...state.settings.names, [state.accountId]: action.name.trim() },
          },
        }
      case 'settings':
        return { ...state, settings: { ...state.settings, ...action.patch } }
      case 'reset':
        return { ...seedState(action.at), accountId: state.accountId }
    }
  }
}

const STORAGE_KEY = 'nightjar:state'

/** The stored state, or null when there is none, it is from another version or it cannot be read. */
export function readStored(): AppState | null {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY)
    if (text === null) return null
    const stored = JSON.parse(text) as Partial<AppState>
    if (stored.version !== STATE_VERSION || !Array.isArray(stored.deploys)) return null
    return { ...(stored as AppState), settings: { ...DEFAULT_SETTINGS, ...stored.settings } }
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

/** The incidents that are not resolved, the most severe first. */
export function openIncidents(incidents: readonly Incident[]): Incident[] {
  return incidents
    .filter((incident) => incident.status !== 'resolved')
    .sort(
      (one, other) => one.severity.localeCompare(other.severity) || other.startedAt - one.startedAt,
    )
}
