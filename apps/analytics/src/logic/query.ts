import { CHANNELS, COUNTRIES, DEVICES, FEATURES, PLANS } from '../data/catalog'
import type { Account, Dataset, Dim, Event } from '../data/types'
import { TYPE } from './events'
import {
  bucketOf,
  bucketsOf,
  DAY_MINUTES,
  dayOfMinute,
  type DayRange,
  type Grain,
  type WeekStart,
} from './time'

/**
 * The one place a number is computed. A page asks for a measure over a range, with filters, a
 * segment, a grain and a breakdown, and every page asks the same functions, so one filter gives
 * one answer everywhere.
 */

export const MEASURES = [
  'signups',
  'activations',
  'activationRate',
  'activeAccounts',
  'featureUses',
  'usesPerActive',
  'upgrades',
  'churned',
  'netMrr',
  'mrr',
] as const
export type MeasureKey = (typeof MEASURES)[number]

export type Unit = 'count' | 'percent' | 'decimal' | 'money'

export interface Measure {
  key: MeasureKey
  unit: Unit
  /** The dimensions it can be broken down by. Only a feature use has a feature. */
  dims: readonly Dim[]
  /** Whether a rise is bad news, so a page tones its change the other way. */
  lowerIsBetter: boolean
  /** A balance at the end of a period, not something that happened in it. */
  stock: boolean
}

const ACCOUNT_DIMS: readonly Dim[] = ['plan', 'country', 'channel', 'device']
const ALL_DIMS: readonly Dim[] = [...ACCOUNT_DIMS, 'feature']

export const MEASURE: Record<MeasureKey, Measure> = {
  signups: {
    key: 'signups',
    unit: 'count',
    dims: ACCOUNT_DIMS,
    lowerIsBetter: false,
    stock: false,
  },
  activations: {
    key: 'activations',
    unit: 'count',
    dims: ACCOUNT_DIMS,
    lowerIsBetter: false,
    stock: false,
  },
  activationRate: {
    key: 'activationRate',
    unit: 'percent',
    dims: ACCOUNT_DIMS,
    lowerIsBetter: false,
    stock: false,
  },
  activeAccounts: {
    key: 'activeAccounts',
    unit: 'count',
    dims: ALL_DIMS,
    lowerIsBetter: false,
    stock: false,
  },
  featureUses: {
    key: 'featureUses',
    unit: 'count',
    dims: ALL_DIMS,
    lowerIsBetter: false,
    stock: false,
  },
  usesPerActive: {
    key: 'usesPerActive',
    unit: 'decimal',
    dims: ALL_DIMS,
    lowerIsBetter: false,
    stock: false,
  },
  upgrades: {
    key: 'upgrades',
    unit: 'count',
    dims: ACCOUNT_DIMS,
    lowerIsBetter: false,
    stock: false,
  },
  churned: { key: 'churned', unit: 'count', dims: ACCOUNT_DIMS, lowerIsBetter: true, stock: false },
  netMrr: { key: 'netMrr', unit: 'money', dims: ACCOUNT_DIMS, lowerIsBetter: false, stock: false },
  mrr: { key: 'mrr', unit: 'money', dims: ACCOUNT_DIMS, lowerIsBetter: false, stock: true },
}

export const isMeasure = (key: string): key is MeasureKey => key in MEASURE

/** The values of a dimension, in the order the data indexes them. */
export function dimValues(dim: Dim): readonly { key: string; label: string }[] {
  switch (dim) {
    case 'plan':
      return PLANS
    case 'country':
      return COUNTRIES
    case 'channel':
      return CHANNELS
    case 'device':
      return DEVICES
    case 'feature':
      return FEATURES
  }
}

/** Keeps the events whose value of `dim` is one of `values`. */
export interface Filter {
  dim: Dim
  values: readonly string[]
}

export type RuleField =
  | 'plan'
  | 'country'
  | 'channel'
  | 'device'
  | 'feature'
  | 'seats'
  | 'mrr'
  | 'tenure'
  | 'activated'
  | 'churned'

export type RuleOp = 'is' | 'isNot' | 'atLeast' | 'atMost'

export interface Rule {
  field: RuleField
  op: RuleOp
  /** A key of the field's list, or a number written as text. */
  value: string
}

export interface Segment {
  id: string
  name: string
  description: string
  match: 'all' | 'any'
  rules: readonly Rule[]
}

export interface Workspace {
  weekStart: WeekStart
  /** Minutes the workspace's zone is ahead of UTC. */
  zoneOffset: number
}

export interface Context {
  data: Dataset
  segments: readonly Segment[]
  workspace: Workspace
}

export interface Scope {
  range: DayRange
  filters: readonly Filter[]
  segmentId: string | null
}

const indexOfKey = (dim: Dim, key: string): number =>
  dimValues(dim).findIndex((value) => value.key === key)

/** A filter's values as the indexes the data holds. A filter with no value keeps everything. */
function indexSets(filters: readonly Filter[]): Partial<Record<Dim, Set<number>>> {
  const sets: Partial<Record<Dim, Set<number>>> = {}
  for (const filter of filters) {
    if (filter.values.length === 0) continue
    const set = sets[filter.dim] ?? new Set<number>()
    for (const key of filter.values) set.add(indexOfKey(filter.dim, key))
    sets[filter.dim] = set
  }
  return sets
}

const usedCache = new WeakMap<Dataset, Set<number>[]>()

/** The accounts that have used each feature, by the feature's index. */
function usedFeature(data: Dataset): Set<number>[] {
  let used = usedCache.get(data)
  if (used === undefined) {
    used = FEATURES.map(() => new Set<number>())
    for (const event of data.events) if (event.feature >= 0) used[event.feature]?.add(event.a)
    usedCache.set(data, used)
  }
  return used
}

function ruleHolds(rule: Rule, account: Account, data: Dataset): boolean {
  const number = Number(rule.value)
  const compare = (actual: number): boolean => {
    if (rule.op === 'atLeast') return actual >= number
    if (rule.op === 'atMost') return actual <= number
    return rule.op === 'is' ? actual === number : actual !== number
  }
  const among = (dim: Dim, actual: number): boolean => {
    const same = actual === indexOfKey(dim, rule.value)
    return rule.op === 'isNot' ? !same : same
  }
  switch (rule.field) {
    case 'plan':
      return among('plan', account.plan)
    case 'country':
      return among('country', account.country)
    case 'channel':
      return among('channel', account.channel)
    case 'device':
      return among('device', account.device)
    case 'feature': {
      const used = usedFeature(data)[indexOfKey('feature', rule.value)]?.has(account.index) ?? false
      return rule.op === 'isNot' ? !used : used
    }
    case 'seats':
      return compare(account.seats)
    case 'mrr':
      return compare(account.mrr / 100)
    case 'tenure':
      return compare(data.lastDay - Math.floor(account.signupMinute / DAY_MINUTES))
    case 'activated': {
      const yes = account.activatedMinute !== null
      return (rule.value === 'yes') === (rule.op === 'isNot' ? !yes : yes)
    }
    case 'churned':
      return (rule.value === 'yes') === (rule.op === 'isNot' ? !account.churned : account.churned)
  }
}

/** The accounts a set of rules holds for, as they stand on the last day of data. */
export function accountsMatching(
  data: Dataset,
  match: 'all' | 'any',
  rules: readonly Rule[],
): Set<number> {
  const found = new Set<number>()
  for (const account of data.accounts) {
    const holds =
      rules.length === 0 ||
      (match === 'all'
        ? rules.every((rule) => ruleHolds(rule, account, data))
        : rules.some((rule) => ruleHolds(rule, account, data)))
    if (holds) found.add(account.index)
  }
  return found
}

const segmentCache = new WeakMap<Dataset, Map<string, Set<number>>>()

/** A segment's accounts, or `null` for no segment. A segment that no longer exists holds nobody. */
export function segmentAccounts(context: Context, segmentId: string | null): Set<number> | null {
  if (segmentId === null) return null
  const segment = context.segments.find((candidate) => candidate.id === segmentId)
  if (segment === undefined) return new Set()
  let cache = segmentCache.get(context.data)
  if (cache === undefined) {
    cache = new Map()
    segmentCache.set(context.data, cache)
  }
  const key = `${segment.match}:${JSON.stringify(segment.rules)}`
  let found = cache.get(key)
  if (found === undefined) {
    found = accountsMatching(context.data, segment.match, segment.rules)
    cache.set(key, found)
  }
  return found
}

/** The index of the first event at or after a minute. */
function firstAt(events: readonly Event[], minute: number): number {
  let low = 0
  let high = events.length
  while (low < high) {
    const middle = (low + high) >> 1
    if ((events[middle]?.t ?? 0) < minute) low = middle + 1
    else high = middle
  }
  return low
}

/** What one group did in one bucket: enough to state any measure. */
export interface Cell {
  /** How many events of each type. */
  counts: number[]
  /** Revenue moved, in US cents. */
  money: number
  /** The accounts that used a feature. */
  active: Set<number>
}

const emptyCell = (): Cell => ({ counts: [0, 0, 0, 0, 0, 0], money: 0, active: new Set() })

function merge(into: Cell, from: Cell): void {
  for (let index = 0; index < 6; index += 1)
    into.counts[index] = (into.counts[index] ?? 0) + (from.counts[index] ?? 0)
  into.money += from.money
  for (const account of from.active) into.active.add(account)
}

/** A measure's value for a cell. `null` where it has none: a rate over nothing. */
export function valueOf(measure: MeasureKey, cell: Cell | undefined): number | null {
  const counts = cell?.counts ?? [0, 0, 0, 0, 0, 0]
  const count = (type: number): number => counts[type] ?? 0
  switch (measure) {
    case 'signups':
      return count(TYPE.SIGNUP)
    case 'activations':
      return count(TYPE.ACTIVATE)
    case 'activationRate':
      return count(TYPE.SIGNUP) === 0 ? null : count(TYPE.ACTIVATE) / count(TYPE.SIGNUP)
    case 'activeAccounts':
      return cell?.active.size ?? 0
    case 'featureUses':
      return count(TYPE.FEATURE)
    case 'usesPerActive':
      return cell === undefined || cell.active.size === 0
        ? null
        : count(TYPE.FEATURE) / cell.active.size
    case 'upgrades':
      return count(TYPE.UPGRADE)
    case 'churned':
      return count(TYPE.CHURN)
    case 'netMrr':
    case 'mrr':
      return (cell?.money ?? 0) / 100
  }
}

interface Collected {
  /** By bucket's first day, then by group index. With no grain there is one bucket, 0. */
  cells: Map<number, Map<number, Cell>>
  /** Each group over the whole range. */
  groups: Map<number, Cell>
  /** Everything over the whole range. */
  all: Cell
  /** Revenue before the range, by group, in US cents: where a balance starts. */
  opening: Map<number, number>
  openingAll: number
}

/**
 * Reads the events once. Every event in the range that the filters and the segment keep is added
 * to its bucket and group. With `stock`, the events before the range are read too, for the
 * balance the range opens with.
 */
function collect(
  context: Context,
  scope: Scope,
  grain: Grain | null,
  dim: Dim | null,
  stock: boolean,
): Collected {
  const { data, workspace } = context
  const { events, accounts } = data
  const sets = indexSets(scope.filters)
  const segment = segmentAccounts(context, scope.segmentId)
  const plans = sets.plan
  const offset = workspace.zoneOffset
  const startMinute = scope.range.start * DAY_MINUTES - offset
  const endMinute = (scope.range.end + 1) * DAY_MINUTES - offset
  const from = stock ? 0 : firstAt(events, startMinute)
  const to = firstAt(events, endMinute)

  const collected: Collected = {
    cells: new Map(),
    groups: new Map(),
    all: emptyCell(),
    opening: new Map(),
    openingAll: 0,
  }
  const cellAt = (bucket: number, group: number): Cell => {
    let row = collected.cells.get(bucket)
    if (row === undefined) {
      row = new Map()
      collected.cells.set(bucket, row)
    }
    let cell = row.get(group)
    if (cell === undefined) {
      cell = emptyCell()
      row.set(group, cell)
    }
    return cell
  }
  const groupAt = (group: number): Cell => {
    let cell = collected.groups.get(group)
    if (cell === undefined) {
      cell = emptyCell()
      collected.groups.set(group, cell)
    }
    return cell
  }

  for (let index = from; index < to; index += 1) {
    const event = events[index] as Event
    if (segment !== null && !segment.has(event.a)) continue
    const account = accounts[event.a] as Account
    if (sets.country !== undefined && !sets.country.has(account.country)) continue
    if (sets.channel !== undefined && !sets.channel.has(account.channel)) continue
    if (sets.device !== undefined && !sets.device.has(event.device)) continue
    if (sets.feature !== undefined && !sets.feature.has(event.feature)) continue
    if (dim === 'feature' && event.feature < 0) continue

    const before = event.t < startMinute
    const day = dayOfMinute(event.t, offset)
    const bucket = grain === null ? 0 : bucketOf(day, grain, workspace.weekStart)
    const planKept = plans === undefined || plans.has(event.plan)
    const fromKept = plans === undefined || plans.has(event.fromPlan)

    // Revenue moves between plans: an upgrade takes the old amount from the old plan and gives
    // the new amount to the new one. Grouped or filtered by plan, each plan gets its own leg.
    const addMoney = (group: number, cents: number) => {
      if (cents === 0) return
      if (before) {
        collected.opening.set(group, (collected.opening.get(group) ?? 0) + cents)
        collected.openingAll += cents
        return
      }
      cellAt(bucket, group).money += cents
      groupAt(group).money += cents
      collected.all.money += cents
    }
    if (dim === 'plan' || plans !== undefined) {
      if (planKept)
        addMoney(
          dim === 'plan' ? event.plan : groupOf(dim, event, account),
          event.amount + event.prev,
        )
      if (fromKept)
        addMoney(dim === 'plan' ? event.fromPlan : groupOf(dim, event, account), -event.prev)
    } else {
      addMoney(groupOf(dim, event, account), event.amount)
    }

    if (before || !planKept) continue
    const group = groupOf(dim, event, account)
    for (const cell of [cellAt(bucket, group), groupAt(group), collected.all]) {
      cell.counts[event.type] = (cell.counts[event.type] ?? 0) + 1
      if (event.type === TYPE.FEATURE) cell.active.add(event.a)
    }
  }
  return collected
}

function groupOf(dim: Dim | null, event: Event, account: Account): number {
  switch (dim) {
    case null:
      return 0
    case 'plan':
      return event.plan
    case 'country':
      return account.country
    case 'channel':
      return account.channel
    case 'device':
      return event.device
    case 'feature':
      return event.feature
  }
}

/** A measure over a range as one number. */
export function total(context: Context, measure: MeasureKey, scope: Scope): number | null {
  const stock = MEASURE[measure].stock
  const collected = collect(context, scope, null, null, stock)
  const value = valueOf(measure, collected.all)
  return stock && value !== null ? value + collected.openingAll / 100 : value
}

export interface Group {
  /** The value's key in its dimension, `all` with no breakdown, `other` for the folded rest. */
  key: string
  label: string
  /** One value a bucket. `null` is a bucket with nothing to state, never a zero. */
  values: (number | null)[]
  /** The measure over the whole range. */
  total: number | null
}

export interface Series {
  /** Each bucket's first day. */
  buckets: number[]
  /** The groups, largest total first, with `other` last. */
  groups: Group[]
  total: number | null
}

export interface SeriesQuery extends Scope {
  measure: MeasureKey
  grain: Grain
  dim: Dim | null
  /** How many groups to keep before the rest fold into one. */
  keep?: number
}

export const OTHER = 'other'
export const ALL = 'all'

/** A measure over time: one value a bucket for each group of the breakdown. */
export function series(context: Context, query: SeriesQuery, otherLabel = 'Other'): Series {
  const measure = MEASURE[query.measure]
  const dim = query.dim !== null && measure.dims.includes(query.dim) ? query.dim : null
  const collected = collect(context, query, query.grain, dim, measure.stock)
  const buckets = bucketsOf(query.range, query.grain, context.workspace.weekStart)

  const state = (cells: (Cell | undefined)[], opening: number): Group['values'] => {
    if (!measure.stock) return cells.map((cell) => valueOf(query.measure, cell))
    let balance = opening / 100
    return cells.map((cell) => {
      balance += (cell?.money ?? 0) / 100
      return balance
    })
  }
  const totalOf = (whole: Cell | undefined, opening: number): number | null => {
    const value = valueOf(query.measure, whole)
    return measure.stock && value !== null ? value + opening / 100 : value
  }

  const names = dim === null ? [{ key: ALL, label: '' }] : dimValues(dim)
  const present = new Set([...collected.groups.keys(), ...collected.opening.keys()])
  let groups = [...present]
    .filter((index) => index >= 0)
    .map((index) => {
      const whole = collected.groups.get(index)
      const opening = collected.opening.get(index) ?? 0
      return {
        index,
        whole: whole ?? emptyCell(),
        opening,
        total: totalOf(whole, opening),
      }
    })
    .sort((one, other) => (other.total ?? -Infinity) - (one.total ?? -Infinity))

  const keep = query.keep ?? 6
  const result: Group[] = []
  const kept = groups.length > keep + 1 ? groups.slice(0, keep) : groups
  const folded = groups.length > keep + 1 ? groups.slice(keep) : []
  groups = kept
  for (const group of groups) {
    const cells = buckets.map((bucket) => collected.cells.get(bucket)?.get(group.index))
    result.push({
      key: names[group.index]?.key ?? String(group.index),
      label: names[group.index]?.label ?? '',
      values: state(cells, group.opening),
      total: group.total,
    })
  }
  if (folded.length > 0) {
    const whole = emptyCell()
    let opening = 0
    for (const group of folded) {
      merge(whole, group.whole)
      opening += group.opening
    }
    const cells = buckets.map((bucket) => {
      const cell = emptyCell()
      for (const group of folded) {
        const part = collected.cells.get(bucket)?.get(group.index)
        if (part !== undefined) merge(cell, part)
      }
      return cell
    })
    result.push({
      key: OTHER,
      label: otherLabel,
      values: state(cells, opening),
      total: totalOf(whole, opening),
    })
  }
  if (dim === null && result.length === 0) {
    result.push({
      key: ALL,
      label: '',
      values: state(
        buckets.map(() => undefined),
        collected.openingAll,
      ),
      total: totalOf(undefined, collected.openingAll),
    })
  }
  return { buckets, groups: result, total: totalOf(collected.all, collected.openingAll) }
}

export interface Part {
  key: string
  label: string
  value: number | null
  /** The parts of this part, by the second dimension. */
  parts?: Part[]
}

/**
 * A measure over a range, split by one dimension, largest first. With `then`, each part is split
 * again by the second, which reads the events once more for each part.
 */
export function breakdown(
  context: Context,
  measure: MeasureKey,
  dim: Dim,
  scope: Scope,
  then: Dim | null = null,
): Part[] {
  const stock = MEASURE[measure].stock
  const collected = collect(context, scope, null, dim, stock)
  const names = dimValues(dim)
  const present = new Set([...collected.groups.keys(), ...collected.opening.keys()])
  const parts: Part[] = [...present]
    .filter((index) => index >= 0)
    .map((index) => {
      const value = valueOf(measure, collected.groups.get(index))
      const opening = (collected.opening.get(index) ?? 0) / 100
      return {
        key: names[index]?.key ?? String(index),
        label: names[index]?.label ?? '',
        value: stock && value !== null ? value + opening : value,
      }
    })
    .sort((one, other) => (other.value ?? -Infinity) - (one.value ?? -Infinity))
  if (then === null || then === dim) return parts
  return parts.map((part) => ({
    ...part,
    parts: breakdown(
      context,
      measure,
      then,
      {
        ...scope,
        filters: [
          ...scope.filters.filter((filter) => filter.dim !== dim),
          { dim, values: [part.key] },
        ],
      },
      null,
    ),
  }))
}

/** Which events count towards a measure, by type. */
const COUNTED: Record<MeasureKey, readonly number[]> = {
  signups: [TYPE.SIGNUP],
  activations: [TYPE.ACTIVATE],
  activationRate: [TYPE.SIGNUP],
  activeAccounts: [TYPE.FEATURE],
  featureUses: [TYPE.FEATURE],
  usesPerActive: [TYPE.FEATURE],
  upgrades: [TYPE.UPGRADE],
  churned: [TYPE.CHURN],
  netMrr: [TYPE.SIGNUP, TYPE.UPGRADE, TYPE.DOWNGRADE, TYPE.CHURN],
  mrr: [TYPE.SIGNUP, TYPE.UPGRADE, TYPE.DOWNGRADE, TYPE.CHURN],
}

/**
 * The accounts behind a number: every account with an event in the scope that the measure
 * counts. For a revenue measure that is an event that moved revenue.
 */
export function accountsBehind(context: Context, measure: MeasureKey, scope: Scope): number[] {
  const { data, workspace } = context
  const sets = indexSets(scope.filters)
  const segment = segmentAccounts(context, scope.segmentId)
  const counted = COUNTED[measure]
  const money = MEASURE[measure].unit === 'money'
  const startMinute = scope.range.start * DAY_MINUTES - workspace.zoneOffset
  const endMinute = (scope.range.end + 1) * DAY_MINUTES - workspace.zoneOffset
  const found = new Set<number>()
  for (
    let index = firstAt(data.events, startMinute);
    index < firstAt(data.events, endMinute);
    index += 1
  ) {
    const event = data.events[index] as Event
    if (!counted.includes(event.type)) continue
    if (money && event.amount === 0) continue
    if (segment !== null && !segment.has(event.a)) continue
    const account = data.accounts[event.a] as Account
    if (sets.country !== undefined && !sets.country.has(account.country)) continue
    if (sets.channel !== undefined && !sets.channel.has(account.channel)) continue
    if (sets.device !== undefined && !sets.device.has(event.device)) continue
    if (sets.feature !== undefined && !sets.feature.has(event.feature)) continue
    if (
      sets.plan !== undefined &&
      !sets.plan.has(event.plan) &&
      !(money && sets.plan.has(event.fromPlan))
    )
      continue
    found.add(event.a)
  }
  return [...found]
}

/**
 * The accounts a scope's filters and segment keep, read as accounts and not as events: an account
 * is kept by its plan and device as they stand, and by a feature filter when it has used one of
 * the features. Only accounts that had signed up by the end of the range are kept.
 */
export function accountsIn(context: Context, scope: Scope): Account[] {
  const { data, workspace } = context
  const sets = indexSets(scope.filters)
  const segment = segmentAccounts(context, scope.segmentId)
  const used = usedFeature(data)
  const endMinute = (scope.range.end + 1) * DAY_MINUTES - workspace.zoneOffset
  return data.accounts.filter((account) => {
    if (account.signupMinute >= endMinute) return false
    if (segment !== null && !segment.has(account.index)) return false
    if (sets.plan !== undefined && !sets.plan.has(account.plan)) return false
    if (sets.country !== undefined && !sets.country.has(account.country)) return false
    if (sets.channel !== undefined && !sets.channel.has(account.channel)) return false
    if (sets.device !== undefined && !sets.device.has(account.device)) return false
    if (sets.feature !== undefined) {
      let any = false
      for (const feature of sets.feature) if (used[feature]?.has(account.index) === true) any = true
      if (!any) return false
    }
    return true
  })
}

export const METRICS = [
  'uses',
  'activeDays',
  'features',
  'seats',
  'mrr',
  'tenure',
  'daysToActivate',
] as const
export type MetricKey = (typeof METRICS)[number]

export const METRIC_UNIT: Record<MetricKey, Unit> = {
  uses: 'count',
  activeDays: 'count',
  features: 'count',
  seats: 'count',
  mrr: 'money',
  tenure: 'count',
  daysToActivate: 'count',
}

/**
 * One number about one account over a range. `null` where the account has none: an account that
 * never finished setting up has no days to activate, and one that used nothing in the range has
 * no uses, active days or features.
 */
export function metricOf(
  context: Context,
  metric: MetricKey,
  account: Account,
  range: DayRange,
): number | null {
  const { data, workspace } = context
  const offset = workspace.zoneOffset
  switch (metric) {
    case 'seats':
      return account.seats
    case 'mrr':
      return account.mrr / 100
    case 'tenure':
      return Math.max(0, range.end - dayOfMinute(account.signupMinute, offset))
    case 'daysToActivate':
      return account.activatedMinute === null
        ? null
        : dayOfMinute(account.activatedMinute, offset) - dayOfMinute(account.signupMinute, offset)
    default: {
      let uses = 0
      const days = new Set<number>()
      const features = new Set<number>()
      for (const event of data.byAccount[account.index] ?? []) {
        if (event.type !== TYPE.FEATURE) continue
        const day = dayOfMinute(event.t, offset)
        if (day < range.start || day > range.end) continue
        uses += 1
        days.add(day)
        features.add(event.feature)
      }
      // An account that did nothing in the range has no value: it is not a reading of zero use,
      // and most accounts are quiet in any one range, so counting them would bury the rest.
      if (uses === 0) return null
      if (metric === 'uses') return uses
      return metric === 'activeDays' ? days.size : features.size
    }
  }
}
