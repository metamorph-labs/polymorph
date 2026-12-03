import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from './test/open'

describe('Tidemark', () => {
  it('asks who you are, and lands on the address that was asked for', async () => {
    open('/segments', { initial: { accountId: null } })
    expect(await screen.findByRole('heading', { name: 'Sign in to Tidemark' })).toBeTruthy()
    expect(await audit()).toEqual([])
    await userEvent.click(screen.getByText('Tobias Lindqvist'))
    await userEvent.click(screen.getByRole('button', { name: 'Continue as Tobias' }))
    expect(await screen.findByRole('heading', { name: 'Segments', level: 1 })).toBeTruthy()
    expect(screen.getAllByText('Tobias Lindqvist').length).toBeGreaterThan(0)
  })

  it('names where the page sits and marks the current destination', async () => {
    open('/reports/r-mrr')
    expect(await screen.findByRole('heading', { name: 'MRR by plan', level: 1 })).toBeTruthy()
    const trail = screen.getByRole('navigation', { name: 'You are here' })
    expect(within(trail).getByRole('link', { name: 'Reports' })).toBeTruthy()
    const rail = screen.getAllByRole('link', { name: 'Reports' })
    expect(rail.some((link) => link.getAttribute('aria-current') === 'page')).toBe(true)
  })

  it('says so at an address that names nothing, inside the shell', async () => {
    open('/nowhere/at/all')
    expect(await screen.findByRole('heading', { name: 'Nothing at this address' })).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'Back to the overview' }))
    expect(await screen.findByRole('heading', { name: /Good to see you, Noor/ })).toBeTruthy()
  })

  it('finds a report from the command palette with the keyboard alone', async () => {
    open('/settings')
    await screen.findByRole('heading', { name: 'Settings', level: 1 })
    await userEvent.keyboard('{Control>}k{/Control}')
    const field = await screen.findByRole('combobox', {
      name: 'Find a report, an account or a page',
    })
    await userEvent.type(field, 'weekly retention')
    await vi.waitFor(() => {
      expect(screen.getAllByRole('option').length).toBeLessThan(4)
    })
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: /Weekly retention/, level: 1 })).toBeTruthy()
  })

  it('lists its shortcuts when asked with a key', async () => {
    open('/segments')
    await screen.findByRole('heading', { name: 'Segments', level: 1 })
    await userEvent.keyboard('?')
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(within(dialog).getByText('Brush a date range on a trend')).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('starts a report of any kind from the topbar', async () => {
    open('/segments')
    await userEvent.click(await screen.findByRole('button', { name: 'New report' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Funnel' }))
    expect(await screen.findByRole('heading', { name: 'New funnel', level: 1 })).toBeTruthy()
  })

  it('signs out from the account menu', async () => {
    open('/segments')
    await userEvent.click(await screen.findByRole('button', { name: /Account/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Tidemark' })).toBeTruthy()
  })
})
