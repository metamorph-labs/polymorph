import { describe, expect, it } from 'vitest'

import { DEMO_ID, buildSeed } from '../data/seed'
import type { Invoice, Stored } from '../data/types'
import { newAccount } from '../logic/accounts'
import { accountByEmail, reduce, sessionOf } from './store'

const NOW = '2026-03-04T14:30:00.000Z'
const start = (): Stored => ({ ...buildSeed(NOW), session: DEMO_ID })

const unconfirmed = (id: string) =>
  newAccount({
    id,
    name: 'Ines Carvalho',
    email: 'ines@carvalho.example',
    secret: 'x',
    provider: null,
    verified: false,
    at: NOW,
    wanted: null,
  })

describe('the store', () => {
  it('keeps a dismissed announcement dismissed, once', () => {
    const once = reduce(start(), { type: 'site/dismiss', id: 'a' })
    expect(reduce(once, { type: 'site/dismiss', id: 'a' })).toBe(once)
    expect(once.site.dismissed).toEqual(['a'])
  })

  it('does not sign in an account until its address is confirmed', () => {
    const signedOut = { ...start(), session: null }
    const pending = { purpose: 'verify' as const, accountId: 'acct-1', code: '123456', sentAt: NOW }
    const made = reduce(signedOut, {
      type: 'account/create',
      account: unconfirmed('acct-1'),
      pending,
    })
    expect(made.session).toBeNull()
    expect(made.pending).toEqual(pending)
    const confirmed = reduce(made, { type: 'account/verify', accountId: 'acct-1' })
    expect(sessionOf(confirmed)?.id).toBe('acct-1')
    expect(confirmed.pending).toBeNull()
  })

  it('replaces an unconfirmed account when its address signs up again', () => {
    const signedOut = { ...start(), session: null }
    const first = reduce(signedOut, {
      type: 'account/create',
      account: unconfirmed('acct-1'),
      pending: null,
    })
    const second = reduce(first, {
      type: 'account/create',
      account: unconfirmed('acct-2'),
      pending: null,
    })
    expect(
      second.accounts.filter((account) => account.email === 'ines@carvalho.example').length,
    ).toBe(1)
    expect(accountByEmail(second, 'ines@carvalho.example')?.id).toBe('acct-2')
  })

  it('changes only the signed-in account', () => {
    const next = reduce(start(), { type: 'account/patch', patch: { role: 'Painter' } })
    expect(sessionOf(next)?.role).toBe('Painter')
    const signedOut = { ...start(), session: null }
    expect(reduce(signedOut, { type: 'account/patch', patch: { role: 'Painter' } })).toBe(signedOut)
  })

  it('saves an invoice in place, removes it and puts it back where it was', () => {
    const state = start()
    const account = sessionOf(state)!
    const invoice: Invoice = account.invoices[3]!
    const saved = reduce(state, { type: 'invoice/save', invoice: { ...invoice, note: 'Thanks' } })
    expect(sessionOf(saved)?.invoices[3]?.note).toBe('Thanks')
    const removed = reduce(saved, { type: 'invoice/remove', id: invoice.id })
    expect(sessionOf(removed)?.invoices.length).toBe(account.invoices.length - 1)
    const restored = reduce(removed, { type: 'invoice/restore', invoice, index: 3 })
    expect(sessionOf(restored)?.invoices[3]?.id).toBe(invoice.id)
  })

  it('starts a plan with its receipt, and a free plan with none', () => {
    const receipt = {
      id: 'r-9',
      at: NOW,
      plan: 'studio' as const,
      period: 'yearly' as const,
      amount: 288,
    }
    const up = reduce(start(), { type: 'plan/change', plan: 'studio', period: 'yearly', receipt })
    expect(sessionOf(up)?.plan).toBe('studio')
    expect(sessionOf(up)?.receipts.at(-1)).toEqual(receipt)
    const down = reduce(up, { type: 'plan/change', plan: 'free', period: 'yearly', receipt: null })
    expect(sessionOf(down)?.plan).toBe('free')
    expect(sessionOf(down)?.receipts.length).toBe(sessionOf(up)?.receipts.length)
  })

  it('deletes the signed-in account and signs out', () => {
    const next = reduce(start(), { type: 'account/delete' })
    expect(next.session).toBeNull()
    expect(next.accounts.some((account) => account.id === DEMO_ID)).toBe(false)
  })

  it('puts the seed back on a reset', () => {
    const seed = buildSeed(NOW)
    const changed = reduce(start(), { type: 'account/delete' })
    expect(reduce(changed, { type: 'reset', seed })).toBe(seed)
  })
})
