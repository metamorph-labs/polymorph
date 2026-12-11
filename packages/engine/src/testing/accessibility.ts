'use client'

import type { runAxe } from './axe-run'

/**
 * An accessibility check with axe, for a test in a browser.
 *
 * `axe-core` is an optional peer of the engine. A project that calls the check installs it. The
 * check imports it, through `axe-run.ts`, only when it runs, so a project that never calls it
 * loads the rest of the testing entry without it.
 */

export interface AccessibilityOptions {
  /**
   * The axe rules to leave out, by id, beside the ones the check always leaves out
   * (`ACCESSIBILITY_SKIPPED`). A test of one member rather than a page leaves out `region` and
   * `page-has-heading-one`, which ask what a whole page has.
   */
  skip?: readonly string[]
}

/**
 * The axe rules the check leaves out, each for a reason that holds on every page the members
 * draw.
 *
 * - `color-contrast`: the theme laws measure every text and edge pair in every pairing and both
 *   modes, from the colours the theme writes. A test draws one pairing in one mode, and axe
 *   reports a disabled member's text, which WCAG exempts.
 * - `aria-hidden-focus`: an open Dialog, Drawer or Sheet hides the page behind it with
 *   `aria-hidden` and keeps focus inside itself. The hidden page still holds buttons, and axe
 *   cannot see the focus trap that keeps them out of reach.
 */
export const ACCESSIBILITY_SKIPPED: readonly string[] = ['color-contrast', 'aria-hidden-focus']

/** The longest piece of an element's HTML a fault quotes. */
const QUOTE = 160

/**
 * Runs axe over `target`, the whole page by default, and returns its faults, one line each: the
 * rule, what it asks, how many elements break it and the first of them. An empty list is a pass,
 * so a test reads `expect(await accessibilityFaults()).toEqual([])` and a failure prints every
 * fault.
 *
 * Throws when `axe-core` is not installed, with the command that installs it.
 */
export async function accessibilityFaults(
  target: Element = document.body,
  options: AccessibilityOptions = {},
): Promise<string[]> {
  let run: typeof runAxe
  try {
    ;({ runAxe: run } = await import('./axe-run'))
  } catch (cause) {
    throw new Error(
      'accessibilityFaults needs axe-core, which the engine loads only when the check runs. ' +
        'Install it beside the tests: npm install --save-dev axe-core',
      { cause },
    )
  }
  const rules = Object.fromEntries(
    [...ACCESSIBILITY_SKIPPED, ...(options.skip ?? [])].map((id) => [id, { enabled: false }]),
  )
  const answer = await run(target, rules)
  return answer.violations.map((violation) => {
    const count = violation.nodes.length
    const first = violation.nodes[0]?.html ?? ''
    const quoted = first.length > QUOTE ? `${first.slice(0, QUOTE - 1)}…` : first
    return `${violation.id}: ${violation.help} (${String(count)} element${count === 1 ? '' : 's'}): ${quoted}`
  })
}
