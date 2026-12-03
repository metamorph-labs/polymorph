import type { Deal, Stage } from '../data/types'
import { dayOfMs } from '../logic/days'

/** The moment every test starts at: noon UTC on 4 December 2026. */
export const NOW = Date.UTC(2026, 11, 4, 12, 0, 0)
export const TODAY = dayOfMs(NOW)

let serial = 0

/** A deal for a logic test: created a month before it closes, in one stage change. */
export function deal(over: Partial<Deal> & { stage: Stage; close: number; value: number }): Deal {
  serial += 1
  const created = over.created ?? over.close - 30
  const closed = over.stage === 'won' || over.stage === 'lost'
  return {
    id: `t-${serial}`,
    name: `Test deal ${serial}`,
    accountId: 'a-1',
    ownerId: 'tobias',
    forecast: 'pipeline',
    created,
    source: 'inbound',
    nextStep: '',
    nextStepDay: null,
    contactIds: [],
    lostReason: null,
    history: closed
      ? [
          { stage: 'lead', day: created },
          { stage: over.stage, day: over.close },
        ]
      : [{ stage: over.stage, day: created }],
    ...over,
  }
}
