import type { Account, Dataset } from '../data/types'
import { TYPE } from './events'
import { DAY_MINUTES, dayOfMinute } from './time'

/** One account read by itself: what it has done, and how much it uses the product. */

export type MomentKind = 'signup' | 'activate' | 'firstUse' | 'upgrade' | 'downgrade' | 'churn'

/** A thing an account did that is worth a line in its history. */
export interface Moment {
  kind: MomentKind
  /** The day it happened, in the workspace's time zone. */
  day: number
  /** The plan after it. */
  plan: number
  /** The plan before it, for a move between plans. */
  fromPlan: number
  /** The feature, for a first use. */
  feature: number
  /** Monthly revenue after it, in US cents, for a move between plans. */
  mrr: number
}

const KIND: Partial<Record<number, MomentKind>> = {
  [TYPE.SIGNUP]: 'signup',
  [TYPE.ACTIVATE]: 'activate',
  [TYPE.UPGRADE]: 'upgrade',
  [TYPE.DOWNGRADE]: 'downgrade',
  [TYPE.CHURN]: 'churn',
}

/**
 * An account's history, newest first. Every feature use would bury the rest, so a feature shows
 * once, the first time the account used it.
 */
export function momentsOf(data: Dataset, account: Account, offset: number): Moment[] {
  const moments: Moment[] = []
  const seen = new Set<number>()
  for (const event of data.byAccount[account.index] ?? []) {
    const day = dayOfMinute(event.t, offset)
    if (event.type === TYPE.FEATURE) {
      if (seen.has(event.feature)) continue
      seen.add(event.feature)
      moments.push({
        kind: 'firstUse',
        day,
        plan: event.plan,
        fromPlan: -1,
        feature: event.feature,
        mrr: 0,
      })
      continue
    }
    const kind = KIND[event.type]
    if (kind === undefined) continue
    moments.push({
      kind,
      day,
      plan: event.plan,
      fromPlan: event.fromPlan,
      feature: -1,
      mrr: event.prev + event.amount,
    })
  }
  return moments.reverse()
}

/** How many times an account used a feature in each of the last weeks of data, oldest first. */
export function weeklyUses(data: Dataset, account: Account, weeks: number): number[] {
  const counts = Array.from({ length: weeks }, () => 0)
  const end = (data.lastDay + 1) * DAY_MINUTES
  for (const event of data.byAccount[account.index] ?? []) {
    if (event.type !== TYPE.FEATURE) continue
    const back = Math.floor((end - 1 - event.t) / (7 * DAY_MINUTES))
    if (back >= 0 && back < weeks) counts[weeks - 1 - back] = (counts[weeks - 1 - back] ?? 0) + 1
  }
  return counts
}

/** Every feature use an account has made. */
export function usesOf(data: Dataset, account: Account): number {
  let uses = 0
  for (const event of data.byAccount[account.index] ?? [])
    if (event.type === TYPE.FEATURE) uses += 1
  return uses
}
