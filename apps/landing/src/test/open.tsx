import { render, type RenderResult } from '@testing-library/react'

import { App } from '../App'
import { DEMO_ID } from '../data/seed'
import type { Stored } from '../data/types'
import type { Pace } from '../state/store'
import { FAST, NOW, seed } from './fixtures'

export interface OpenOptions {
  /** Signs in as the seed's lived-in account. */
  signedIn?: boolean
  initial?: Partial<Stored>
  pace?: Pace
  loaded?: boolean
}

/**
 * The whole app at an address. A render test goes through the shell and the router, so it sees
 * the screen the way a person does. The clock stands still at the instant the seed is resolved
 * against, and every code and id comes from the same number.
 */
export function open(
  path: string,
  { signedIn = false, initial, pace = FAST, loaded = true }: OpenOptions = {},
): RenderResult {
  window.localStorage.clear()
  // Written only when it changes, because WebKit limits how often a page writes its history.
  if (window.location.pathname + window.location.search + window.location.hash !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(
    <App
      makeSeed={seed}
      initial={{ ...(signedIn ? { session: DEMO_ID } : {}), ...initial }}
      pace={pace}
      clock={() => NOW}
      random={() => 0.5}
      loaded={loaded}
    />,
  )
}
