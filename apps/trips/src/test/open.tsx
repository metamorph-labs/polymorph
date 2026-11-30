import { render, type RenderResult } from '@testing-library/react'

import { App } from '../App'
import type { Pace } from '../logic/assistant'
import type { AppState } from '../state/store'
import { DATA, FAST } from './fixtures'

export interface OpenOptions {
  initial?: Partial<AppState>
  pace?: Pace
}

/**
 * The whole app at an address, signed in unless the test says otherwise. A render test goes
 * through the shell and the router, so it sees the screen the way a person does.
 */
export function open(path: string, { initial, pace = FAST }: OpenOptions = {}): RenderResult {
  window.localStorage.clear()
  // Written only when it changes, because WebKit limits how often a page writes its history.
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(<App data={DATA} initial={{ signedIn: true, ...initial }} pace={pace} />)
}
