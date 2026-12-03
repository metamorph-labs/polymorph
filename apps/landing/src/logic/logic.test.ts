import { describe, expect, it } from 'vitest'

import { ARTICLES, bodyOf } from '../content/help'
import { PLANS, chargeFor, isUpgrade, monthlyPrice, planOf, yearlySaving } from '../data/plans'
import { DEMO_ID, buildSeed, sampleFor } from '../data/seed'
import type { Account, Invoice } from '../data/types'
import { newAccount } from './accounts'
import { hasTrial, receiptFor, renewsOn } from './billing'
import { doneCount, tasksOf } from './checklist'
import {
  allowance,
  clientTotals,
  incomeByMonth,
  nextNumber,
  stateOf,
  summarise,
  totalOf,
} from './invoices'
import { MIN_LENGTH, digest, strengthOf } from './password'
import { excerpt, searchArticles } from './search'
import { codeFrom, isEmail, makeId, normalEmail, spaced } from './validate'

const NOW = '2026-03-04T14:30:00.000Z'
const TODAY = '2026-03-04'
const SEARCHABLE = ARTICLES.map((article) => ({ ...article, body: bodyOf(article) }))

const marta = (): Account => buildSeed(NOW).accounts.find((account) => account.id === DEMO_ID)!

const blank = (): Account =>
  newAccount({
    id: 'acct-new',
    name: 'Ines Carvalho',
    email: 'ines@carvalho.example',
    secret: null,
    provider: null,
    verified: true,
    at: NOW,
    wanted: null,
  })

const invoice = (change: Partial<Invoice>): Invoice => ({
  id: 'inv-1',
  number: '2026-001',
  clientId: 'client-1',
  issued: '2026-02-01',
  due: '2026-03-03',
  lines: [{ description: 'Work', quantity: 2, rate: 150 }],
  note: '',
  status: 'sent',
  sentAt: '2026-02-01T09:00:00.000Z',
  paidAt: null,
  events: [],
  ...change,
})

describe('password strength', () => {
  it('scores nothing typed as 0 and a short password as 1', () => {
    expect(strengthOf('').score).toBe(0)
    expect(strengthOf('a'.repeat(MIN_LENGTH - 1)).score).toBe(1)
  })
  it('scores a common word as 1 however long it is', () => {
    expect(strengthOf('Password-2026!!').score).toBe(1)
  })
  it('scores length with variety higher than length alone', () => {
    expect(strengthOf('abcdefghijkl').score).toBe(2)
    expect(strengthOf('plum-Ferry-48!').score).toBe(4)
    expect(strengthOf('plum-Ferry-48!').met).toEqual({
      length: true,
      mixed: true,
      digit: true,
      symbol: true,
    })
  })
  it('digests the same text to the same value and never to the text', () => {
    expect(digest('plum-Ferry-48!')).toBe(digest('plum-Ferry-48!'))
    expect(digest('plum-Ferry-48!')).not.toBe(digest('plum-Ferry-48?'))
    expect(digest('plum-Ferry-48!')).not.toContain('plum')
  })
})

describe('validation', () => {
  it('tells an email address from text that is not one', () => {
    expect(isEmail(' ines@carvalho.example ')).toBe(true)
    for (const text of ['ines', 'ines@', 'ines@carvalho', 'a b@c.de']) {
      expect(isEmail(text)).toBe(false)
    }
    expect(normalEmail(' Ines@Carvalho.Example ')).toBe('ines@carvalho.example')
  })
  it('makes a six-digit code from any number between 0 and 1', () => {
    expect(codeFrom(0)).toBe('100000')
    expect(codeFrom(0.999999)).toBe('999999')
    expect(spaced('482913')).toBe('482 913')
  })
  it('makes an id from its prefix, the instant and the number', () => {
    expect(makeId('inv', 0.5, NOW)).toMatch(/^inv-[a-z0-9]+$/)
    expect(makeId('inv', 0.5, NOW)).not.toBe(makeId('inv', 0.6, NOW))
  })
})

describe('invoices', () => {
  it('adds the lines up', () => {
    expect(totalOf(invoice({}))).toBe(300)
  })
  it('calls a sent invoice overdue from the day after its due day', () => {
    expect(stateOf(invoice({ due: TODAY }), TODAY)).toBe('sent')
    expect(stateOf(invoice({ due: '2026-03-03' }), TODAY)).toBe('overdue')
    expect(stateOf(invoice({ status: 'paid', due: '2026-03-03' }), TODAY)).toBe('paid')
    expect(stateOf(invoice({ status: 'draft', due: '2026-03-03' }), TODAY)).toBe('draft')
  })
  it('numbers the next invoice after the highest of the year', () => {
    expect(nextNumber([], TODAY)).toBe('2026-001')
    expect(
      nextNumber([invoice({ number: '2026-014' }), invoice({ number: '2025-090' })], TODAY),
    ).toBe('2026-015')
  })
  it('summarises what is owed, late and paid', () => {
    const summary = summarise(
      [
        invoice({}),
        invoice({ id: 'inv-2', due: '2026-03-20' }),
        invoice({ id: 'inv-3', status: 'paid', paidAt: '2026-03-02T10:00:00.000Z' }),
        invoice({ id: 'inv-4', status: 'draft', issued: TODAY }),
      ],
      NOW,
    )
    expect(summary.outstanding).toBe(600)
    expect(summary.outstandingCount).toBe(2)
    expect(summary.overdue).toBe(300)
    expect(summary.overdueCount).toBe(1)
    expect(summary.paidThisMonth).toBe(300)
    expect(summary.issuedThisMonth).toBe(1)
    expect(summary.daysToPay).toBe(29)
  })
  it('puts income in the month it was paid, for as many months as asked', () => {
    const months = incomeByMonth(
      [invoice({ status: 'paid', paidAt: '2026-02-20T10:00:00.000Z' })],
      NOW,
      3,
    )
    expect(months.map((month) => month.month)).toEqual(['2026-01', '2026-02', '2026-03'])
    expect(months.map((month) => month.paid)).toEqual([0, 300, 0])
  })
  it('limits the free plan by the month and no other plan', () => {
    const account = blank()
    expect(allowance({ ...account, invoices: [invoice({ issued: TODAY })] }, NOW)).toEqual({
      used: 1,
      limit: 5,
    })
    expect(allowance({ ...account, plan: 'solo' }, NOW)).toBeNull()
  })
  it('totals each client, leaving drafts out of what was invoiced', () => {
    const account = marta()
    const totals = clientTotals(account)
    expect(totals.length).toBe(account.clients.length)
    const sum = totals.reduce((all, each) => all + each.count, 0)
    expect(sum).toBe(account.invoices.length)
  })
})

describe('first tasks', () => {
  it('starts with none done', () => {
    expect(doneCount(tasksOf(blank()))).toBe(0)
  })
  it('ticks each task from what the account shows', () => {
    const account: Account = {
      ...blank(),
      setup: { step: 4, finished: true, pendingPlan: null },
      invites: ['a@b.example'],
      tour: 'finished',
      invoices: [invoice({ status: 'paid', paidAt: NOW })],
    }
    expect(tasksOf(account).every((task) => task.done)).toBe(true)
  })
  it('does not tick the tour for a tour that was skipped', () => {
    expect(tasksOf({ ...blank(), tour: 'skipped' }).find((task) => task.id === 'tour')?.done).toBe(
      false,
    )
  })
})

describe('plans and billing', () => {
  it('charges a year at the yearly month', () => {
    const solo = planOf('solo')
    expect(monthlyPrice(solo, 'yearly')).toBe(10)
    expect(chargeFor(solo, 'yearly')).toBe(120)
    expect(chargeFor(solo, 'monthly')).toBe(12)
    expect(yearlySaving(solo)).toBe(24)
    expect(PLANS.map((plan) => plan.id)).toEqual(['free', 'solo', 'studio'])
  })
  it('knows a step up from a step down', () => {
    expect(isUpgrade('free', 'studio')).toBe(true)
    expect(isUpgrade('studio', 'solo')).toBe(false)
  })
  it('makes no receipt for the free plan and a receipt of nothing for the first paid days', () => {
    expect(receiptFor('free', 'monthly', NOW, 'r-1', false)).toBeNull()
    expect(receiptFor('solo', 'monthly', NOW, 'r-1', true)?.amount).toBe(0)
    expect(receiptFor('studio', 'yearly', NOW, 'r-1', false)?.amount).toBe(288)
  })
  it('gives the free days once, and renews a period after the last receipt', () => {
    expect(hasTrial(blank())).toBe(true)
    expect(hasTrial(marta())).toBe(false)
    expect(renewsOn(blank())).toBeNull()
    const account: Account = {
      ...blank(),
      plan: 'solo',
      receipts: [{ id: 'r-1', at: NOW, plan: 'solo', period: 'monthly', amount: 12 }],
    }
    expect(renewsOn(account)).toBe('2026-04-03')
  })
})

describe('help search', () => {
  it('finds nothing for nothing, and nothing for a word no article has', () => {
    expect(searchArticles(SEARCHABLE, '   ').length).toBe(ARTICLES.length)
    expect(searchArticles(SEARCHABLE, 'zzz')).toEqual([])
  })
  it('puts an article with the word in its title first', () => {
    const found = searchArticles(SEARCHABLE, 'reminders')
    expect(found[0]?.title.toLowerCase()).toContain('reminder')
  })
  it('quotes a sentence without the marks of Markdown', () => {
    for (const article of ARTICLES) {
      const text = excerpt(
        { ...article, body: article.sections.map((each) => each.body).join('\n\n') },
        'invoice',
      )
      expect(text).not.toMatch(/[`*#|]/)
      expect(text).not.toMatch(/^- /)
    }
  })
})

describe('the seed', () => {
  it('follows the instant it is resolved against', () => {
    const account = marta()
    expect(account.invoices.every((each) => each.issued <= TODAY)).toBe(true)
    expect(account.invoices.some((each) => stateOf(each, TODAY) === 'overdue')).toBe(true)
    expect(account.invoices.some((each) => each.status === 'draft')).toBe(true)
    expect(new Set(account.invoices.map((each) => each.id)).size).toBe(account.invoices.length)
    expect(new Set(account.invoices.map((each) => each.number)).size).toBe(account.invoices.length)
  })
  it('names a client of the account on every invoice', () => {
    const account = marta()
    const ids = new Set(account.clients.map((client) => client.id))
    expect(account.invoices.every((each) => ids.has(each.clientId))).toBe(true)
  })
  it('makes samples that fit an account with nothing in it', () => {
    const sample = sampleFor(blank(), NOW)
    expect(sample.invoices?.length).toBeGreaterThan(3)
    const ids = new Set(sample.clients?.map((client) => client.id))
    expect(sample.invoices?.every((each) => ids.has(each.clientId))).toBe(true)
  })
})
