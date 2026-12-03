import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { STORIES } from '../content/stories'
import { CUSTOMERS } from '../words/pages'

describe('Customers', () => {
  it('lists the stories, with no fault', async () => {
    const { container } = open('/customers')
    expect(screen.getByRole('heading', { level: 1, name: CUSTOMERS.title })).toBeTruthy()
    for (const story of STORIES) {
      expect(screen.getByRole('link', { name: CUSTOMERS.read(story.business) })).toBeTruthy()
    }
    expect(await faults(container)).toEqual([])
  })

  it('opens a story and goes on to the next', async () => {
    open('/customers')
    const first = STORIES[0]!
    await userEvent.click(screen.getByRole('link', { name: CUSTOMERS.read(first.business) }))
    expect(await screen.findByRole('heading', { level: 1, name: first.title })).toBeTruthy()
    expect(screen.getByRole('button', { name: CUSTOMERS.story.back })).toBeTruthy()
  })

  it('draws a story with no fault, and says so when the address names none', async () => {
    const { container, unmount } = open(`/customers/${STORIES[1]!.slug}`)
    expect(screen.getByRole('heading', { level: 1, name: STORIES[1]!.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    unmount()
    open('/customers/nobody')
    expect(
      screen.getAllByRole('heading', { name: CUSTOMERS.story.missing.title }).length,
    ).toBeGreaterThan(0)
  })
})
