import { act } from '@testing-library/react'

import { seedState, type AppState } from '../state/state'
import type { Clock } from '../state/store'

/** The moment every test starts at: noon UTC, when the seeded fleet is busy. */
export const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)

/** The seeded state at `NOW`, signed in as the SRE lead. */
export const seeded = (): AppState => ({ ...seedState(NOW), accountId: 'imani' })

export interface TestClock extends Clock {
  /** Moves the clock on and ticks once, as a second passing does for the app. */
  advance: (ms: number) => void
}

/** A clock that stands still until a test moves it. */
export function testClock(start = NOW): TestClock {
  let now = start
  const ticks = new Set<() => void>()
  return {
    now: () => now,
    every: (_ms, tick) => {
      ticks.add(tick)
      return () => ticks.delete(tick)
    },
    advance: (ms) => {
      now += ms
      act(() => {
        for (const tick of ticks) tick()
      })
    },
  }
}
