import { chargeFor, planOf } from '../data/plans'
import type { Account, Period, PlanId, Receipt } from '../data/types'
import { addDays, dayOf } from '../format'

/** The receipt a plan's first charge makes, or null for the free plan. */
export function receiptFor(plan: PlanId, period: Period, at: string, id: string): Receipt | null {
  const amount = chargeFor(planOf(plan), period)
  return amount === 0 ? null : { id, at, plan, period, amount }
}

/** The day the plan next renews, or null on the free plan. */
export function renewsOn(account: Account): string | null {
  if (account.plan === 'free') return null
  const last = account.receipts.at(-1)
  if (last === undefined) return null
  return addDays(dayOf(last.at), last.period === 'yearly' ? 365 : 30)
}
