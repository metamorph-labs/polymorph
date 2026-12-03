import { DEFAULT_PREFERENCES } from '../data/seed'
import type { Account, PlanId } from '../data/types'

export interface NewAccount {
  id: string
  name: string
  email: string
  secret: string | null
  provider: 'google' | null
  verified: boolean
  at: string
  /** The plan the visitor pressed on the pricing page, started in the last setup step. */
  wanted: PlanId | null
}

/** A new account: on the free plan, with nothing set up and nothing in it. */
export function newAccount({
  id,
  name,
  email,
  secret,
  provider,
  verified,
  at,
  wanted,
}: NewAccount): Account {
  return {
    id,
    name,
    email,
    role: '',
    secret,
    provider,
    verified,
    createdAt: at,
    business: { name: '', kind: 'freelancer', country: 'PT', currency: 'EUR', terms: 30 },
    setup: { step: 0, finished: false, pendingPlan: wanted === 'free' ? null : wanted },
    plan: 'free',
    period: 'monthly',
    receipts: [],
    invites: [],
    tour: 'new',
    preferences: DEFAULT_PREFERENCES,
    clients: [],
    invoices: [],
  }
}
