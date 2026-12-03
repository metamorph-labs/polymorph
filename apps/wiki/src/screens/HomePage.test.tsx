import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('Home', () => {
  it('greets the person and shows what changed, what they follow and what they star', async () => {
    const { container } = open('/')
    expect(
      screen.getByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening), Priya$/ }),
    ).toBeTruthy()
    for (const name of ['Your drafts', 'Recently changed', 'Following', 'Starred', 'Spaces']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy()
    }
    const changed = screen.getByRole('list', { name: 'Pages that changed recently' })
    expect(within(changed).getAllByRole('link').length).toBe(8)
    expect(await faults(container)).toEqual([])
  })

  it('opens a page from the list of changes', async () => {
    open('/')
    const starred = screen.getByRole('list', { name: 'Pages you starred' })
    await userEvent.click(within(starred).getByRole('link', { name: /Incident response/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Incident response' })).toBeTruthy()
  })

  it('holds its shape while the wiki loads, then shows the lists', async () => {
    open('/', { initial: { loaded: false }, pace: { loadMs: 150, draftMs: 20 } })
    expect(screen.queryByRole('list', { name: 'Pages that changed recently' })).toBeNull()
    expect(await screen.findByRole('list', { name: 'Pages that changed recently' })).toBeTruthy()
  })

  it('tells someone who follows nothing where to start', () => {
    open('/', { initial: { me: 'ines' } })
    expect(screen.getByRole('heading', { name: 'New here? Start with these' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'You follow nothing yet' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'No starred pages' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Your drafts' })).toBeNull()
  })

  it('checks for changes and says the list is current', async () => {
    open('/')
    await userEvent.click(screen.getByRole('button', { name: 'Check for changes' }))
    expect(await screen.findByText('You are up to date', undefined, { timeout: 3000 })).toBeTruthy()
  })
})
