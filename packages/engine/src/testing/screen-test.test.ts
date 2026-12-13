import { afterEach, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import { measureLayout } from '../testing'

/**
 * The layout measure as a consumer's screen test calls it: imported from the testing entry and
 * run in the page the test renders into, at the window the test sets. The measure's own cases are
 * in `packages/mcp/src/measure.test.ts`, which loads the same module into pages it writes.
 */

afterEach(async () => {
  document.body.replaceChildren()
  await page.viewport(1280, 800)
})

it('measures the page a screen test renders into, at the width the test sets', async () => {
  const figure = document.createElement('p')
  figure.style.cssText = 'width: 12vw; margin: 0 16px; overflow-wrap: anywhere'
  figure.textContent = 'JP¥158,460'
  document.body.append(figure)

  await page.viewport(375, 812)
  const phone = await measureLayout()
  await page.viewport(1280, 800)
  const desktop = await measureLayout()

  expect(phone.faults.map((fault) => fault.kind)).toEqual(['broken-figure'])
  expect(phone.faults[0]?.element).toBe('p "JP¥158,460"')
  expect(desktop.faults).toEqual([])
})
