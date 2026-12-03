import { render, type RenderResult } from '@testing-library/react'

import { App } from '../App'
import type { MailState, Pace } from '../state/store'
import { FAST, NOW, seedFor } from './fixtures'

export interface OpenOptions {
  initial?: Partial<MailState>
  pace?: Pace
}

/**
 * The whole app at an address, signed in as Maya with the mailbox loaded, unless the test says
 * otherwise. A render test goes through the shell and the router, so it sees the screen the way a
 * person does. The clock stands still at the instant the seed is resolved against.
 */
export function open(path: string, { initial, pace = FAST }: OpenOptions = {}): RenderResult {
  window.localStorage.clear()
  // Written only when it changes, because WebKit limits how often a page writes its history.
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(
    <App
      makeSeed={seedFor}
      initial={{ signedIn: true, loaded: true, ...initial }}
      pace={pace}
      clock={() => NOW}
    />,
  )
}
