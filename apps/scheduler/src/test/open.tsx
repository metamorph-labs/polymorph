import { render, screen, within, type RenderResult } from '@testing-library/react'

import { App } from '../App'
import { DEFAULT_PREFS, type AppState, type Prefs } from '../state/reduce'
import type { Pace } from '../state/store'
import { clock, DATA, FAST } from './fixtures'

export interface OpenOptions {
  /** `null` opens the app signed out. The default is Priya, at the front desk. */
  account?: string | null
  initial?: Partial<AppState>
  prefs?: Partial<Prefs>
  /** Whether the first-run tour is still to come. A test that is not about it has taken it. */
  tour?: boolean
  pace?: Pace
}

/**
 * The whole app at an address, signed in unless the test says otherwise. A render test goes
 * through the shell and the router, so it sees the screen the way a person does.
 */
export function open(
  path: string,
  { account = 'priya', initial, prefs, tour = false, pace = FAST }: OpenOptions = {},
): RenderResult {
  window.localStorage.clear()
  // Written only when it changes, because WebKit limits how often a page writes its history.
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(
    <App
      data={DATA}
      clock={clock}
      initial={{
        accountId: account,
        prefs: { ...DEFAULT_PREFS, toured: tour ? [] : ['priya', 'tomas', 'helen'], ...prefs },
        ...initial,
      }}
      pace={pace}
    />,
  )
}

/**
 * The Undo button of the toast that says `said`. Toasts outlive the test that raised them, so a
 * page can hold more than one Undo.
 */
export function undoOf(said: string | RegExp): HTMLElement {
  let node: HTMLElement | null = screen.getByText(said)
  while (node !== null) {
    const found = within(node).queryByRole('button', { name: 'Undo' })
    if (found !== null) return found
    node = node.parentElement
  }
  throw new Error('no Undo beside that message')
}
