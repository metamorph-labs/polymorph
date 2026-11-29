import { describe, expect, it } from 'vitest'

import { scriptFrames } from '../logic/assistant'
import { bookTrip, newDraft } from '../logic/booking'
import { DATA, FAST, TODAY } from '../test/fixtures'
import { initialState, reduce, type Action, type AppState } from './store'

const start = initialState(DATA, true)
const run = (state: AppState, ...actions: Action[]) => actions.reduce(reduce, state)

/** The state after a prompt's whole turn has streamed. */
function asked(prompt: string, turnId: string): AppState {
  const turn = DATA.assistant.turns[turnId] ?? DATA.assistant.fallback
  return scriptFrames(turn, FAST).reduce<AppState>(
    (state, frame) => reduce(state, { type: 'frame', frame }),
    reduce(start, { type: 'ask', prompt, turnId }),
  )
}

describe('the starting state', () => {
  it('is the person and the trips of the data file', () => {
    expect(start).toMatchObject({ signedIn: true, name: 'Mira Okafor', currency: 'GBP' })
    expect(start.trips).toBe(DATA.trips)
    expect(start.thread).toEqual([])
  })
})

describe('booking', () => {
  const stay = DATA.stays[1]
  if (stay === undefined) throw new Error('the data file has a second stay')
  const draft = {
    ...newDraft(stay, DATA.person, {
      dates: { start: '2026-05-01', end: '2026-05-04' },
      guests: 2,
    }),
  }

  it('adds the trip and drops the draft it came from', () => {
    const trip = bookTrip(stay, draft, DATA.extras, TODAY, 'trip-new')
    const after = run(
      start,
      { type: 'draft', stayId: stay.id, draft },
      { type: 'book', stayId: stay.id, trip },
    )
    expect(after.trips.at(-1)).toBe(trip)
    expect(after.trips).toHaveLength(DATA.trips.length + 1)
    expect(after.drafts).toEqual({})
  })

  it('keeps a draft for each stay', () => {
    const after = run(
      start,
      { type: 'draft', stayId: 'a', draft },
      { type: 'draft', stayId: 'b', draft },
    )
    expect(Object.keys(after.drafts)).toEqual(['a', 'b'])
  })
})

describe('cancelling a booking', () => {
  it('changes only the trip that holds it', () => {
    const after = reduce(start, { type: 'cancelBooking', tripId: 'trip-lisbon', itemId: 'li-1' })
    expect(after.trips[0]?.items.map((item) => item.id)).not.toContain('li-1')
    expect(after.trips[0]?.status).toBe('confirmed')
    expect(after.trips[1]).toBe(start.trips[1])
  })
})

describe('the conversation', () => {
  it('adds the prompt and an empty streaming reply', () => {
    const after = reduce(start, { type: 'ask', prompt: 'Hello', turnId: 'fallback' })
    expect(after.thread.map((message) => message.role)).toEqual(['user', 'assistant'])
    const reply = after.thread[1]
    expect(reply?.role === 'assistant' && reply.reply.status).toBe('streaming')
  })

  it('applies each frame to the last reply', () => {
    const reply = asked('Hello', 'fallback').thread[1]
    expect(reply?.role === 'assistant' && reply.reply).toMatchObject({
      status: 'complete',
      text: DATA.assistant.fallback.text,
    })
  })

  it('stops the reply that is streaming', () => {
    const after = run(start, { type: 'ask', prompt: 'Hello', turnId: 'fallback' }, { type: 'stop' })
    const reply = after.thread[1]
    expect(reply?.role === 'assistant' && reply.reply.status).toBe('stopped')
  })

  it('adds the booking to the trip when the approval is given, once', () => {
    const state = asked('Plan a day trip to Sintra', 'sintra')
    const decide: Action = { type: 'decide', messageId: 'm-1', decision: 'approved', data: DATA }
    const after = reduce(state, decide)
    const lisbon = after.trips.find((trip) => trip.id === 'trip-lisbon')
    expect(lisbon?.items.map((item) => item.id)).toContain('li-7')
    expect(lisbon?.spending.at(-1)?.what).toBe('Pena Palace tickets')
    expect(reduce(after, decide)).toBe(after)
  })

  it('adds nothing when the approval is denied', () => {
    const state = asked('Plan a day trip to Sintra', 'sintra')
    const after = reduce(state, {
      type: 'decide',
      messageId: 'm-1',
      decision: 'denied',
      data: DATA,
    })
    expect(after.trips).toBe(state.trips)
    const reply = after.thread[1]
    expect(reply?.role === 'assistant' && reply.reply.decision).toBe('denied')
  })
})

describe('settings', () => {
  it('renames, changes the currency, switches a notification and signs out', () => {
    const after = run(
      start,
      { type: 'rename', name: 'Mira O.' },
      { type: 'currency', code: 'JPY' },
      { type: 'notify', key: 'offers', on: true },
      { type: 'signOut' },
    )
    expect(after).toMatchObject({ name: 'Mira O.', currency: 'JPY', signedIn: false })
    expect(after.notifications).toEqual({ delays: true, reminders: true, offers: true })
  })
})
