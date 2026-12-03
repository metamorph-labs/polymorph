import { render, type RenderResult } from '@testing-library/react'
import axeCore from 'axe-core'
import { vi } from 'vitest'

import { App } from '../App'
import { seedState } from '../state/seed'
import type { AppState } from '../state/state'
import { NOW } from './data'

/** The seeded state at `NOW`, signed in as the head of growth. */
export const seeded = (): AppState => ({ ...seedState(NOW), accountId: 'noor' })

export interface OpenOptions {
  /** Over the seeded state. Pass `{ accountId: null }` for a signed-out visit. */
  initial?: Partial<AppState>
}

/**
 * The whole app at an address, signed in unless the test says otherwise, on a clock that stands
 * still. A render test goes through the shell and the router, so it sees the screen the way a
 * person does. Nothing pretends to load and nothing is kept in the browser.
 */
export function open(path: string, { initial }: OpenOptions = {}): RenderResult {
  window.localStorage.clear()
  // Written only when it changes, because WebKit limits how often a page writes its history.
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(
    <App
      clock={{ now: () => NOW }}
      initial={{ ...seeded(), ...initial }}
      loadMs={0}
      persist={false}
    />,
  )
}

/**
 * What axe finds wrong with the page, once any select or menu that is closing has gone. Three
 * rules are off. Contrast is the theme laws' subject, and the tests wear a stand-in pairing. A
 * dialog, a drawer and a toast are drawn outside the shell's landmarks by the members that own
 * them, which `region` reports. While a dialog is open the page behind it is hidden and still
 * holds buttons, which `aria-hidden-focus` reports and the dialog's focus trap makes safe.
 */
export async function audit(): Promise<string[]> {
  await vi.waitFor(() => {
    if (document.querySelector('[data-radix-popper-content-wrapper]') !== null) {
      throw new Error('a popup is still open')
    }
  })
  const results = await axeCore.run(document.body, {
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: false },
      'aria-hidden-focus': { enabled: false },
    },
  })
  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.target.join(' ')).join('; ')})`,
  )
}
