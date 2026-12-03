import { render, type RenderResult } from '@testing-library/react'

import { App } from '../App'
import type { Scheduler } from '../logic/engine/runner'
import type { AppState, Pace } from '../state/store'
import { NOW, seed } from './fixtures'

/** Waits short enough that a test does not sit through them. A reply is written in one turn. */
export const FAST: Pace = { loadMs: 0, reply: 0, storeMs: 0 }

export interface OpenOptions {
  initial?: Partial<AppState>
  pace?: Pace
  scheduler?: Scheduler
}

/**
 * The whole app at an address, signed in as Imani with the workspace loaded, unless the test says
 * otherwise. A render test goes through the shell and the router, so it sees the screen the way a
 * person does. The clock stands still at the instant the seed is resolved against.
 */
export function open(
  path: string,
  { initial, pace = FAST, scheduler }: OpenOptions = {},
): RenderResult {
  window.localStorage.clear()
  // Written only when it changes, because WebKit limits how often a page writes its history.
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(
    <App
      makeSeed={seed}
      initial={{ me: 'imani', loaded: true, ...initial }}
      pace={pace}
      clock={() => NOW}
      {...(scheduler === undefined ? {} : { scheduler })}
    />,
  )
}
