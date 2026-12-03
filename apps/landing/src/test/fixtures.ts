import { buildSeed, DEMO_ID } from '../data/seed'
import type { Account, Stored } from '../data/types'
import { newAccount } from '../logic/accounts'
import { digest } from '../logic/password'
import type { Pace } from '../state/store'

/** The instant every test resolves the seed against: a Wednesday afternoon, UTC. */
export const NOW = '2026-03-04T14:30:00.000Z'

/** The seed at `NOW`, built fresh, because a test may change what it holds. */
export function seed(): Stored {
  return buildSeed(NOW)
}

/** Waits a test does not sit through. */
export const FAST: Pace = { loadMs: 0, workMs: 20 }

/** The lived-in account of the seed. */
export function marta(): Account {
  return seed().accounts.find((account) => account.id === DEMO_ID)!
}

export const NEW_EMAIL = 'ines@carvalho.example'
export const NEW_PASSWORD = 'plum-Ferry-48!'

/** An account that has confirmed its address and done nothing else. */
export function fresh(change: Partial<Account> = {}): Account {
  return {
    ...newAccount({
      id: 'acct-ines',
      name: 'Ines Carvalho',
      email: NEW_EMAIL,
      secret: digest(NEW_PASSWORD),
      provider: null,
      verified: true,
      at: NOW,
      wanted: null,
    }),
    ...change,
  }
}

/** The seed with this account in it, in place of one with the same id, and signed in. */
export function withAccount(account: Account): Partial<Stored> {
  const others = seed().accounts.filter((each) => each.id !== account.id)
  return { accounts: [...others, account], session: account.id }
}
