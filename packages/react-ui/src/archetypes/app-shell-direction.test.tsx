import { cleanup, render, screen } from '@testing-library/react'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { AppShell } from './AppShell'

/**
 * AppShell's phone drawer in either reading direction. Below the drawer's
 * breakpoint the rail is pinned to the inline start, so a closed rail lies
 * past that edge and an open one slides in from it: from the left in a page
 * read left to right, from the right in one read right to left.
 */

beforeAll(installTestTheme)

afterEach(async () => {
  cleanup()
  for (const section of document.querySelectorAll('section[dir]')) section.remove()
  await page.viewport(1280, 800)
})

function shellIn(dir: 'ltr' | 'rtl') {
  const section = document.createElement('section')
  section.setAttribute('dir', dir)
  document.body.append(section)
  render(
    <AppShell contentLayout="page" sidebar={<AppShell.NavItem label="Orders" href="/orders" />}>
      <p>Orders</p>
    </AppShell>,
    { container: section },
  )
  // The rail is the primary navigation landmark. Closed, it is hidden from the
  // accessibility tree, so it is found by its element.
  const rail = section.querySelector('nav')
  if (!(rail instanceof HTMLElement)) throw new Error('no rail')
  return rail
}

describe('the phone drawer follows the reading direction', () => {
  it('hides past the left edge and opens there, left to right', async () => {
    await page.viewport(375, 740)
    const rail = shellIn('ltr')
    await vi.waitFor(() => expect(rail.getBoundingClientRect().right).toBeLessThanOrEqual(0))
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    await vi.waitFor(() => expect(rail.getBoundingClientRect().left).toBe(0))
  })

  it('hides past the right edge and opens there, right to left', async () => {
    await page.viewport(375, 740)
    const rail = shellIn('rtl')
    await vi.waitFor(() =>
      expect(rail.getBoundingClientRect().left).toBeGreaterThanOrEqual(window.innerWidth),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    await vi.waitFor(() => expect(rail.getBoundingClientRect().right).toBe(window.innerWidth))
  })
})
