import { chargeFor, planOf } from '../data/plans'
import type { Account, Period, PlanId, Receipt } from '../data/types'
import { addDays, dayOf } from '../format'

/**
 * The receipt starting a plan makes, or null for the free plan. A first paid plan starts with 30
 * days at no charge, so its receipt is for nothing.
 */
export function receiptFor(
  plan: PlanId,
  period: Period,
  at: string,
  id: string,
  trial: boolean,
): Receipt | null {
  if (plan === 'free') return null
  return { id, at, plan, period, amount: trial ? 0 : chargeFor(planOf(plan), period) }
}

/** Whether the account has never paid for a plan, so its first one starts with the free days. */
export const hasTrial = (account: Account): boolean => account.receipts.length === 0

/** The day the plan next renews, or null on the free plan. */
export function renewsOn(account: Account): string | null {
  if (account.plan === 'free') return null
  const last = account.receipts.at(-1)
  if (last === undefined) return null
  return addDays(dayOf(last.at), last.period === 'yearly' ? 365 : 30)
}
