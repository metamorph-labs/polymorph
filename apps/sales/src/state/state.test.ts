import { describe, expect, it } from 'vitest'

import { isOpen } from '../data/types'
import { NOW, TODAY } from '../test/data'
import { FAILING_DEAL_ID, seedState, SHOWCASE_DEAL_ID } from './seed'
import { nextDealId, reducer, type AppState, type DealDraft } from './state'

const start = (): AppState => seedState(NOW)
const find = (state: AppState, id: string) => state.deals.find((deal) => deal.id === id)

const draft: DealDraft = {
  name: 'Halvorsen Freight: Route planner',
  accountId: 'a-1',
  ownerId: 'tobias',
  value: 42_000,
  stage: 'qualified',
  forecast: 'best',
  close: TODAY + 30,
  source: 'referral',
  nextStep: 'Send the proposal',
  nextStepDay: TODAY + 3,
}

describe('the seed', () => {
  it('is the same every time for the same moment', () => {
    expect(seedState(NOW)).toEqual(seedState(NOW))
  })

  it('holds the people, the accounts and deals in every stage', () => {
    const state = start()
    expect(state.people.filter((person) => person.role === 'rep').length).toBe(8)
    expect(state.accounts.length).toBe(44)
    for (const stage of ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const)
      expect(state.deals.some((deal) => deal.stage === stage)).toBe(true)
    expect(new Set(state.deals.map((deal) => deal.id)).size).toBe(state.deals.length)
    expect(new Set(state.deals.map((deal) => deal.name)).size).toBe(state.deals.length)
  })

  it('keeps every deal whole: a known account and owner, and a history that ends in its stage', () => {
    const state = start()
    const accounts = new Set(state.accounts.map((account) => account.id))
    const people = new Set(state.people.map((person) => person.id))
    for (const deal of state.deals) {
      expect(accounts.has(deal.accountId)).toBe(true)
      expect(people.has(deal.ownerId)).toBe(true)
      expect(deal.history.at(-1)?.stage).toBe(deal.stage)
      expect(deal.history[0]?.day).toBe(deal.created)
      expect(deal.value).toBeGreaterThan(0)
      if (!isOpen(deal)) expect(deal.close).toBeLessThanOrEqual(TODAY)
    }
    for (const activity of state.activities) expect(activity.day).toBeLessThanOrEqual(TODAY)
  })

  it('has the two deals the walkthrough names', () => {
    const state = start()
    expect(find(state, SHOWCASE_DEAL_ID)).toMatchObject({
      name: 'Fjordline Cargo: Network rollout',
      value: 184_000,
      stage: 'negotiation',
      close: TODAY,
    })
    expect(find(state, FAILING_DEAL_ID)?.name).toBe('Ostrander Mills: Fleet rollout')
  })
})

describe('the reducer', () => {
  it('opens a rep’s pipeline on the rep’s own deals, and a lead’s on every deal', () => {
    expect(reducer(start(), { type: 'signIn', accountId: 'tobias' }).pipeline.ownerId).toBe(
      'tobias',
    )
    const lead = reducer(start(), { type: 'signIn', accountId: 'mara' })
    expect(lead.accountId).toBe('mara')
    expect(lead.pipeline.ownerId).toBeNull()
    expect(reducer(lead, { type: 'signOut' }).accountId).toBeNull()
  })

  it('creates a deal with an id of its own and a history that starts today', () => {
    const state = start()
    const id = nextDealId(state)
    const next = reducer(state, { type: 'createDeal', draft, today: TODAY })
    expect(next.deals.length).toBe(state.deals.length + 1)
    expect(find(next, id)).toMatchObject({
      name: draft.name,
      created: TODAY,
      history: [{ stage: 'qualified', day: TODAY }],
    })
    expect(nextDealId(next)).not.toBe(id)
  })

  it('edits a deal and records a change of stage', () => {
    const state = reducer(start(), { type: 'createDeal', draft, today: TODAY })
    const id = state.deals[0]!.id
    const next = reducer(state, {
      type: 'editDeal',
      id,
      draft: { ...draft, value: 50_000, stage: 'proposal' },
      today: TODAY + 1,
    })
    expect(find(next, id)).toMatchObject({ value: 50_000, stage: 'proposal' })
    expect(find(next, id)?.history).toEqual([
      { stage: 'qualified', day: TODAY },
      { stage: 'proposal', day: TODAY + 1 },
    ])
  })

  it('moves several deals, and leaves one already in the stage as it is', () => {
    const state = start()
    const showcase = find(state, SHOWCASE_DEAL_ID)!
    const next = reducer(state, {
      type: 'move',
      ids: [SHOWCASE_DEAL_ID, FAILING_DEAL_ID],
      stage: 'negotiation',
      today: TODAY,
    })
    expect(find(next, SHOWCASE_DEAL_ID)?.history).toEqual(showcase.history)
    expect(find(next, FAILING_DEAL_ID)?.stage).toBe('negotiation')
    expect(find(next, FAILING_DEAL_ID)?.history.at(-1)).toEqual({
      stage: 'negotiation',
      day: TODAY,
    })
  })

  it('wins a deal at its final value on the day given', () => {
    const next = reducer(start(), {
      type: 'win',
      id: SHOWCASE_DEAL_ID,
      value: 190_000,
      day: TODAY - 1,
    })
    expect(find(next, SHOWCASE_DEAL_ID)).toMatchObject({
      stage: 'won',
      value: 190_000,
      close: TODAY - 1,
      forecast: 'commit',
    })
  })

  it('loses a deal with its reason, and keeps the note as activity', () => {
    const state = start()
    const next = reducer(state, {
      type: 'lose',
      id: SHOWCASE_DEAL_ID,
      reason: 'price',
      note: '  Went with a cheaper bid.  ',
      day: TODAY,
      byId: 'mara',
    })
    expect(find(next, SHOWCASE_DEAL_ID)).toMatchObject({ stage: 'lost', lostReason: 'price' })
    expect(next.activities.at(-1)).toMatchObject({
      dealId: SHOWCASE_DEAL_ID,
      kind: 'note',
      text: 'Went with a cheaper bid.',
      byId: 'mara',
    })
    const silent = reducer(state, {
      type: 'lose',
      id: SHOWCASE_DEAL_ID,
      reason: 'price',
      note: ' ',
      day: TODAY,
      byId: 'mara',
    })
    expect(silent.activities.length).toBe(state.activities.length)
  })

  it('reopens a closed deal by moving it, without its lost reason', () => {
    const lost = reducer(start(), {
      type: 'lose',
      id: SHOWCASE_DEAL_ID,
      reason: 'price',
      note: '',
      day: TODAY,
      byId: 'mara',
    })
    const next = reducer(lost, {
      type: 'move',
      ids: [SHOWCASE_DEAL_ID],
      stage: 'negotiation',
      today: TODAY,
    })
    expect(find(next, SHOWCASE_DEAL_ID)).toMatchObject({ stage: 'negotiation', lostReason: null })
  })

  it('deletes deals with their activity, and restores what was there', () => {
    const state = start()
    const next = reducer(state, { type: 'delete', ids: [SHOWCASE_DEAL_ID] })
    expect(find(next, SHOWCASE_DEAL_ID)).toBeUndefined()
    expect(next.activities.some((activity) => activity.dealId === SHOWCASE_DEAL_ID)).toBe(false)
    const back = reducer(next, {
      type: 'restore',
      deals: state.deals,
      activities: state.activities,
    })
    expect(back.deals).toEqual(state.deals)
    expect(back.activities).toEqual(state.activities)
  })

  it('changes a category, a next step and the quotas', () => {
    let state = start()
    state = reducer(state, { type: 'forecast', id: SHOWCASE_DEAL_ID, forecast: 'best' })
    state = reducer(state, { type: 'nextStep', id: SHOWCASE_DEAL_ID, text: 'Call', day: null })
    state = reducer(state, { type: 'quotas', quotas: { tobias: 210_000 } })
    expect(find(state, SHOWCASE_DEAL_ID)).toMatchObject({
      forecast: 'best',
      nextStep: 'Call',
      nextStepDay: null,
    })
    expect(state.people.find((person) => person.id === 'tobias')?.quota).toBe(210_000)
    expect(state.people.find((person) => person.id === 'amara')?.quota).toBe(
      start().people.find((person) => person.id === 'amara')?.quota,
    )
  })

  it('logs an activity with an id of its own', () => {
    const state = start()
    const once = reducer(state, {
      type: 'log',
      dealId: SHOWCASE_DEAL_ID,
      kind: 'call',
      text: 'Spoke to Freya.',
      day: TODAY,
      byId: 'mara',
    })
    const twice = reducer(once, {
      type: 'log',
      dealId: SHOWCASE_DEAL_ID,
      kind: 'email',
      text: 'Sent the terms.',
      day: TODAY,
      byId: 'mara',
    })
    expect(twice.activities.length).toBe(state.activities.length + 2)
    expect(twice.activities.at(-1)?.id).not.toBe(twice.activities.at(-2)?.id)
  })

  it('merges settings, the period and the pipeline’s view', () => {
    let state = start()
    state = reducer(state, { type: 'settings', patch: { fiscalStart: 1 } })
    state = reducer(state, { type: 'period', patch: { preset: 'year' } })
    state = reducer(state, { type: 'pipeline', patch: { view: 'table', query: 'kestrel' } })
    state = reducer(state, { type: 'forecastQuarter', value: 'next' })
    expect(state.settings.fiscalStart).toBe(1)
    expect(state.settings.stalledDays).toBe(start().settings.stalledDays)
    expect(state.period).toMatchObject({ preset: 'year', compare: true })
    expect(state.pipeline).toMatchObject({ view: 'table', query: 'kestrel', region: null })
    expect(state.forecast).toBe('next')
  })

  it('resets the data and keeps who is signed in', () => {
    const signedIn = reducer(start(), { type: 'signIn', accountId: 'priya' })
    const changed = reducer(signedIn, { type: 'delete', ids: [SHOWCASE_DEAL_ID] })
    const next = reducer(changed, { type: 'reset', state: start() })
    expect(next.accountId).toBe('priya')
    expect(find(next, SHOWCASE_DEAL_ID)).toBeDefined()
  })
})
