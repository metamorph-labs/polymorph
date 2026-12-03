import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { CHANGES, PAGE_SIZE } from '../content/changelog'
import { CHANGELOG } from '../words/pages'

describe('Changelog', () => {
  it('draws the newest entries first, with no fault', async () => {
    const { container } = open('/changelog')
    expect(screen.getByRole('heading', { level: 1, name: CHANGELOG.title })).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBe(PAGE_SIZE)
    expect(screen.getByText(CHANGELOG.showing(1, PAGE_SIZE, CHANGES.length))).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('pages through the entries, and the address follows', async () => {
    open('/changelog')
    const pages = screen.getByRole('navigation', { name: CHANGELOG.pagination })
    await userEvent.click(within(pages).getByRole('link', { name: /2/ }))
    expect(
      await screen.findByText(CHANGELOG.showing(PAGE_SIZE + 1, PAGE_SIZE * 2, CHANGES.length)),
    ).toBeTruthy()
    expect(window.location.search).toBe('?page=2')
  })

  it('shows one kind of change', async () => {
    open('/changelog')
    await userEvent.click(screen.getByRole('radio', { name: CHANGELOG.filter.fixed }))
    const fixed = CHANGES.filter((change) => change.kinds.includes('fixed')).length
    await vi.waitFor(() =>
      expect(screen.getAllByRole('heading', { level: 2 }).length).toBe(Math.min(fixed, PAGE_SIZE)),
    )
  })
})
