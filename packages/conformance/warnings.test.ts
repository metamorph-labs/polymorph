import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { expectLibraryWarnings, expectWarnings } from './src/warnings'

/**
 * The development warnings a test declares (`src/warnings.ts`). A declared warning is kept off the
 * console, a warning no test declared still reaches it, and a test whose declared warning never
 * comes fails.
 */

describe('a development warning a test expects', () => {
  const reached = vi.fn()
  let before: typeof console.warn
  beforeEach(() => {
    before = console.warn
    console.warn = reached
    reached.mockClear()
  })
  afterEach(() => {
    console.warn = before
  })

  it('is kept off the console', () => {
    expectWarnings(['Treemap draws two levels'])
    console.warn('polymorph: Treemap draws two levels. The items under "Platform" are summed.')
    expect(reached).not.toHaveBeenCalled()
  })

  it('leaves every other warning on the console, one with the same words and no prefix included', () => {
    expectWarnings(['Treemap draws two levels'])
    console.warn('polymorph: Treemap draws two levels.')
    console.warn('Treemap draws two levels.')
    console.warn('polymorph: QRCode: `value` is empty. Nothing was rendered.')
    expect(reached.mock.calls).toEqual([
      ['Treemap draws two levels.'],
      ['polymorph: QRCode: `value` is empty. Nothing was rendered.'],
    ])
  })

  it('is named by the start of its whole message when a library says it', () => {
    expectLibraryWarnings(['If you do not provide a visible label'])
    console.warn('If you do not provide a visible label, you must specify an aria-label')
    console.warn('polymorph: If you do not provide a visible label')
    expect(reached.mock.calls).toEqual([['polymorph: If you do not provide a visible label']])
  })

  it('is declared by nothing when the list is empty or missing', () => {
    expectWarnings([])
    expectWarnings(undefined)
    console.warn('polymorph: Treemap draws two levels.')
    expect(reached).toHaveBeenCalledTimes(1)
  })

  // The test fails when it finishes, so `fails` turns that failure into a pass.
  it.fails('fails the test when it does not come', () => {
    expectWarnings(['Treemap draws two levels'])
  })

  it.fails('fails the test when only one of two comes', () => {
    expectWarnings(['Treemap draws two levels', 'A part of a whole cannot be negative'])
    console.warn('polymorph: Treemap draws two levels.')
  })
})
