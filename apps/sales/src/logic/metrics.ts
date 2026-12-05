import {
  isOpen,
  OPEN_STAGES,
  REGIONS,
  type Account,
  type Activity,
  type Day,
  type Deal,
  type Forecast,
  type OpenStage,
  type Person,
  type Region,
  type Stage,
} from '../data/types'
import { addMonths, isoOf, startOfMonth, startOfWeek } from './days'
import { daysIn, type Range } from './period'

const within = (day: Day, range: Range): boolean => day >= range.start && day <= range.end

const sum = (deals: readonly Deal[]): number => deals.reduce((total, deal) => total + deal.value, 0)

/** The deals won in a range, by the day they closed. */
export const wonIn = (deals: readonly Deal[], range: Range): Deal[] =>
  deals.filter((deal) => deal.stage === 'won' && within(deal.close, range))

export const lostIn = (deals: readonly Deal[], range: Range): Deal[] =>
  deals.filter((deal) => deal.stage === 'lost' && within(deal.close, range))

/** The stage a deal was in on a day, or `null` before it was created. */
export function stageAt(deal: Deal, day: Day): Stage | null {
  let stage: Stage | null = null
  for (const entry of deal.history) {
    if (entry.day > day) break
    stage = entry.stage
  }
  return stage
}

/** The deals that were open at the end of a day. */
export function openAt(deals: readonly Deal[], day: Day): Deal[] {
  return deals.filter((deal) => {
    const stage = stageAt(deal, day)
    return stage !== null && stage !== 'won' && stage !== 'lost'
  })
}

export interface Headline {
  revenue: number
  pipeline: number
  /** Won over won and lost, from 0 to 1, or `null` when nothing closed. */
  winRate: number | null
  /** The mean value of a won deal, or `null` when none was won. */
  averageDeal: number | null
  won: number
  lost: number
}

/** The four figures the overview opens with, for the days of a range that have happened. */
export function headline(deals: readonly Deal[], range: Range): Headline {
  const won = wonIn(deals, range)
  const lost = lostIn(deals, range)
  const closed = won.length + lost.length
  return {
    revenue: sum(won),
    pipeline: sum(openAt(deals, range.end)),
    winRate: closed === 0 ? null : won.length / closed,
    averageDeal: won.length === 0 ? null : sum(won) / won.length,
    won: won.length,
    lost: lost.length,
  }
}

/** A change as a share of what was before, or `null` when there is nothing to set it against. */
export function changeOf(now: number | null, before: number | null): number | null {
  if (now === null || before === null || before === 0) return null
  return (now - before) / Math.abs(before)
}

export type Grain = 'day' | 'week' | 'month'

export const grainOf = (range: Range): Grain =>
  daysIn(range) <= 45 ? 'day' : daysIn(range) <= 190 ? 'week' : 'month'

/** The first day of each bucket of a range. The first bucket starts where the range does. */
export function buckets(range: Range, grain: Grain): Day[] {
  const starts: Day[] = [range.start]
  let next =
    grain === 'day'
      ? range.start + 1
      : grain === 'week'
        ? startOfWeek(range.start) + 7
        : addMonths(range.start, 1)
  while (next <= range.end) {
    starts.push(next)
    next = grain === 'day' ? next + 1 : grain === 'week' ? next + 7 : addMonths(next, 1)
  }
  return starts
}

export type TrendPoint = {
  /** The bucket's first day, as an ISO date. */
  date: string
  /** Revenue won from the start of the range to the end of the bucket. `null` for days ahead. */
  revenue: number | null
  /** The same for the period before, at the same distance from its start. */
  before: number | null
}

/**
 * Revenue as it adds up over a range, bucket by bucket, with the period before laid over it by
 * its distance from its own start.
 */
export function revenueTrend(
  deals: readonly Deal[],
  range: Range,
  before: Range | null,
  today: Day,
): TrendPoint[] {
  const starts = buckets(range, grainOf(range))
  const won = wonIn(deals, range)
  const wonBefore = before === null ? [] : wonIn(deals, before)
  return starts.map((start, index) => {
    const end = (starts[index + 1] ?? range.end + 1) - 1
    const offset = end - range.start
    return {
      date: isoOf(start),
      revenue: start > today ? null : sum(won.filter((deal) => deal.close <= end)),
      before:
        before === null
          ? null
          : sum(wonBefore.filter((deal) => deal.close - before.start <= offset)),
    }
  })
}

export interface StageValue {
  stage: OpenStage
  value: number
  count: number
}

/** The open deals of a list, by the stage each is in now. */
export function byStage(deals: readonly Deal[]): StageValue[] {
  return OPEN_STAGES.map((stage) => {
    const here = deals.filter((deal) => deal.stage === stage)
    return { stage, value: sum(here), count: here.length }
  })
}

/** How far along a deal has been: 0 for a lead, 3 for negotiation, 4 for won. */
function reached(deal: Deal): number {
  let most = 0
  for (const entry of deal.history) {
    if (entry.stage === 'won') most = 4
    else if (entry.stage !== 'lost') most = Math.max(most, OPEN_STAGES.indexOf(entry.stage))
  }
  return most
}

/** Of the deals closed in a range, won or lost, how many reached each stage, then how many were won. */
export function conversion(deals: readonly Deal[], range: Range): number[] {
  const closed = [...wonIn(deals, range), ...lostIn(deals, range)]
  return [0, 1, 2, 3, 4].map((step) => closed.filter((deal) => reached(deal) >= step).length)
}

export interface RepRow {
  person: Person
  revenue: number
  won: number
  lost: number
  winRate: number | null
  averageDeal: number | null
  /** The mean days from created to won, or `null`. */
  cycle: number | null
  pipeline: number
  open: number
}

export interface RepCell {
  /** The bucket's label, as the period's grain names it. */
  when: string
  rep: string
  revenue: number
}

/**
 * Won revenue for each rep in each week of the range, or each month of a range longer than half
 * a year: one cell per rep and bucket, a zero where the rep won nothing. `label` names a bucket by
 * its first day and its grain.
 */
export function wonByRepAndTime(
  deals: readonly Deal[],
  reps: readonly Person[],
  range: Range,
  label: (start: Day, grain: Grain) => string,
): RepCell[] {
  const grain: Grain = grainOf(range) === 'month' ? 'month' : 'week'
  const starts = buckets(range, grain)
  const won = wonIn(deals, range)
  return reps.flatMap((person) =>
    starts.map((start, index) => {
      const end = (starts[index + 1] ?? range.end + 1) - 1
      return {
        when: label(start, grain),
        rep: person.name,
        revenue: sum(
          won.filter(
            (deal) => deal.ownerId === person.id && deal.close >= start && deal.close <= end,
          ),
        ),
      }
    }),
  )
}

/** Each rep's figures over a range, in the order of the people given. */
export function repRows(deals: readonly Deal[], reps: readonly Person[], range: Range): RepRow[] {
  return reps.map((person) => {
    const mine = deals.filter((deal) => deal.ownerId === person.id)
    const won = wonIn(mine, range)
    const lost = lostIn(mine, range)
    const open = mine.filter(isOpen)
    const closed = won.length + lost.length
    return {
      person,
      revenue: sum(won),
      won: won.length,
      lost: lost.length,
      winRate: closed === 0 ? null : won.length / closed,
      averageDeal: won.length === 0 ? null : sum(won) / won.length,
      cycle:
        won.length === 0
          ? null
          : won.reduce((total, deal) => total + (deal.close - deal.created), 0) / won.length,
      pipeline: sum(open),
      open: open.length,
    }
  })
}

/** A rep's won revenue in each of the last `count` months, oldest first. */
export function monthlyRevenue(
  deals: readonly Deal[],
  ownerId: string,
  today: Day,
  count: number,
): number[] {
  const first = addMonths(startOfMonth(today), -(count - 1))
  return Array.from({ length: count }, (_, index) => {
    const start = addMonths(first, index)
    const range = { start, end: addMonths(start, 1) - 1 }
    return sum(wonIn(deals, range).filter((deal) => deal.ownerId === ownerId))
  })
}

/** Won revenue in a range by the region of each deal's account. */
export function byRegion(
  deals: readonly Deal[],
  accounts: readonly Account[],
  range: Range,
): { region: Region; revenue: number }[] {
  const regionOf = new Map(accounts.map((account) => [account.id, account.region]))
  const won = wonIn(deals, range)
  return REGIONS.map((region) => ({
    region,
    revenue: sum(won.filter((deal) => regionOf.get(deal.accountId) === region)),
  }))
}

/** The day of the newest activity on each deal. A deal with none has the day it was created. */
export function lastTouch(
  deals: readonly Deal[],
  activities: readonly Activity[],
): Map<string, Day> {
  const last = new Map<string, Day>()
  for (const deal of deals) last.set(deal.id, deal.history.at(-1)?.day ?? deal.created)
  for (const activity of activities) {
    const known = last.get(activity.dealId)
    if (known !== undefined && activity.day > known) last.set(activity.dealId, activity.day)
  }
  return last
}

export type AttentionReason = 'overdue' | 'nextStep' | 'stalled'

export interface Attention {
  deal: Deal
  reason: AttentionReason
  /** How many days: past the close date, past the next step's day, or without activity. */
  days: number
}

/**
 * The open deals that need someone today: past their close date, with a next step due, or with
 * no activity for the stalled span. A deal is listed once, for the first of the three that holds,
 * and the list is in the order of value.
 */
export function attention(
  deals: readonly Deal[],
  activities: readonly Activity[],
  today: Day,
  stalledDays: number,
): Attention[] {
  const last = lastTouch(deals, activities)
  const found: Attention[] = []
  for (const deal of deals) {
    if (!isOpen(deal)) continue
    const quiet = today - (last.get(deal.id) ?? deal.created)
    if (deal.close < today) found.push({ deal, reason: 'overdue', days: today - deal.close })
    else if (deal.nextStepDay !== null && deal.nextStepDay <= today)
      found.push({ deal, reason: 'nextStep', days: today - deal.nextStepDay })
    else if (quiet >= stalledDays) found.push({ deal, reason: 'stalled', days: quiet })
  }
  return found.sort((one, other) => other.deal.value - one.deal.value)
}

export type ForecastTotals = {
  closed: number
  commit: number
  best: number
  pipeline: number
}

const EMPTY_TOTALS: ForecastTotals = { closed: 0, commit: 0, best: 0, pipeline: 0 }

/** Where a deal counts in a quarter's forecast, or `null` when it does not close in it. */
export function forecastKey(deal: Deal, quarter: Range): keyof ForecastTotals | null {
  if (!within(deal.close, quarter)) return null
  if (deal.stage === 'won') return 'closed'
  if (deal.stage === 'lost') return null
  return deal.forecast
}

/** A quarter's forecast: what is closed, and the open value in each category. */
export function forecastTotals(deals: readonly Deal[], quarter: Range): ForecastTotals {
  const totals = { ...EMPTY_TOTALS }
  for (const deal of deals) {
    const key = forecastKey(deal, quarter)
    if (key !== null) totals[key] += deal.value
  }
  return totals
}

/** The forecast of each month of a quarter. */
export function forecastByMonth(
  deals: readonly Deal[],
  quarter: Range,
): ({ month: string } & ForecastTotals)[] {
  return [0, 1, 2].map((index) => {
    const start = addMonths(quarter.start, index)
    const range = { start, end: addMonths(start, 1) - 1 }
    return { month: isoOf(start), ...forecastTotals(deals, range) }
  })
}

/** The open deals closing in a quarter, largest first. */
export function forecastDeals(deals: readonly Deal[], quarter: Range): Deal[] {
  return deals
    .filter((deal) => isOpen(deal) && within(deal.close, quarter))
    .sort((one, other) => other.value - one.value)
}

export const FORECAST_ORDER: Record<Forecast, number> = { commit: 0, best: 1, pipeline: 2 }

/** The value open in each stage at the end of each of the last `weeks` weeks, oldest first. */
export function pipelineHistory(
  deals: readonly Deal[],
  today: Day,
  weeks: number,
): ({ date: string } & Record<OpenStage, number>)[] {
  return Array.from({ length: weeks }, (_, index) => {
    const day = today - (weeks - 1 - index) * 7
    const row = { date: isoOf(day), lead: 0, qualified: 0, proposal: 0, negotiation: 0 }
    for (const deal of deals) {
      const stage = stageAt(deal, day)
      if (stage !== null && stage !== 'won' && stage !== 'lost') row[stage] += deal.value
    }
    return row
  })
}

export interface AccountRow {
  account: Account
  open: number
  pipeline: number
  won: number
  deals: number
  /** The newest activity or stage change on any of its deals, or `null` with no deal. */
  last: Day | null
}

export function accountRows(
  accounts: readonly Account[],
  deals: readonly Deal[],
  activities: readonly Activity[],
): AccountRow[] {
  const last = lastTouch(deals, activities)
  return accounts.map((account) => {
    const mine = deals.filter((deal) => deal.accountId === account.id)
    const open = mine.filter(isOpen)
    const touched = mine.map((deal) => last.get(deal.id) ?? deal.created)
    return {
      account,
      open: open.length,
      pipeline: sum(open),
      won: sum(mine.filter((deal) => deal.stage === 'won')),
      deals: mine.length,
      last: touched.length === 0 ? null : Math.max(...touched),
    }
  })
}

/** An account's won revenue in each of the last `count` quarters, oldest first. */
export function quarterlyRevenue(
  deals: readonly Deal[],
  quarter: Range,
  count: number,
): { start: Day; revenue: number }[] {
  return Array.from({ length: count }, (_, index) => {
    const start = addMonths(quarter.start, -3 * (count - 1 - index))
    return { start, revenue: sum(wonIn(deals, { start, end: addMonths(start, 3) - 1 })) }
  })
}

/** The closed deals of a range as points: days from created to closed against value. */
export function cyclePoints(
  deals: readonly Deal[],
  range: Range,
): { days: number; won: number | null; lost: number | null; name: string }[] {
  return [...wonIn(deals, range), ...lostIn(deals, range)].map((deal) => ({
    days: deal.close - deal.created,
    won: deal.stage === 'won' ? deal.value : null,
    lost: deal.stage === 'lost' ? deal.value : null,
    name: deal.name,
  }))
}
