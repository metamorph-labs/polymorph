import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from './test/open'

describe('Plumbline', () => {
  it('asks who you are, and lands on the address that was asked for', async () => {
    open('/forecast', { initial: { accountId: null } })
    expect(await screen.findByRole('heading', { name: 'Sign in to Plumbline' })).toBeTruthy()
    expect(await audit()).toEqual([])
    await userEvent.click(screen.getByText('Tobias Lindqvist'))
    await userEvent.click(screen.getByRole('button', { name: 'Continue as Tobias' }))
    expect(await screen.findByRole('heading', { name: 'Forecast', level: 1 })).toBeTruthy()
    expect(screen.getAllByText('Tobias Lindqvist').length).toBeGreaterThan(0)
  })

  it('opens a rep’s pipeline on the rep’s own deals', async () => {
    open('/pipeline', { initial: { accountId: null } })
    await userEvent.click(await screen.findByText('Tobias Lindqvist'))
    await userEvent.click(screen.getByRole('button', { name: 'Continue as Tobias' }))
    expect(await screen.findByRole('heading', { name: 'Pipeline', level: 1 })).toBeTruthy()
    const owner = screen.getByRole('combobox', { name: 'Owner' })
    expect(owner.textContent).toContain('Tobias Lindqvist')
  })

  it('marks the current destination in the sidebar', async () => {
    open('/team')
    expect(await screen.findByRole('heading', { name: 'Team', level: 1 })).toBeTruthy()
    const here = screen
      .getAllByRole('link', { name: 'Team' })
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(here.length).toBe(1)
    await userEvent.click(screen.getAllByRole('link', { name: 'Accounts' })[0]!)
    expect(await screen.findByRole('heading', { name: 'Accounts', level: 1 })).toBeTruthy()
  })

  it('says so at an address that names nothing, inside the shell', async () => {
    open('/nowhere/at/all')
    expect(
      await screen.findByRole('heading', { name: 'There’s nothing at this address' }),
    ).toBeTruthy()
    expect(await audit()).toEqual([])
    await userEvent.click(screen.getByRole('link', { name: 'Back to the overview' }))
    expect(await screen.findByRole('heading', { name: 'Good to see you, Mara' })).toBeTruthy()
  })

  it('finds a page from the command palette with the keyboard alone', async () => {
    open('/settings')
    await screen.findByRole('heading', { name: 'Settings', level: 1 })
    await userEvent.keyboard('{Control>}k{/Control}')
    const field = await screen.findByRole('combobox', {
      name: 'Find a deal, an account or a page',
    })
    await userEvent.type(field, 'forecast')
    await vi.waitFor(() => {
      expect(screen.getAllByRole('option').length).toBeLessThan(6)
    })
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Forecast', level: 1 })).toBeTruthy()
  })

  it('lists its shortcuts when asked with a key', async () => {
    open('/accounts')
    await screen.findByRole('heading', { name: 'Accounts', level: 1 })
    await userEvent.keyboard('?')
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(within(dialog).getByText('Start a new deal')).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('starts a deal with a key, refuses an empty one, and opens the deal it made', async () => {
    open('/accounts')
    await screen.findByRole('heading', { name: 'Accounts', level: 1 })
    await userEvent.keyboard('n')
    const drawer = await screen.findByRole('dialog', { name: 'New deal' })
    await userEvent.click(within(drawer).getByRole('button', { name: 'Create deal' }))
    expect((await within(drawer).findAllByText('Give the deal a name.')).length).toBeGreaterThan(0)
    expect(within(drawer).getAllByText('Choose the account.').length).toBeGreaterThan(0)
    expect(await audit()).toEqual([])

    await userEvent.fill(
      within(drawer).getByRole('textbox', { name: /Deal name/ }),
      'Kestrel: Test',
    )
    await userEvent.click(within(drawer).getByRole('combobox', { name: /Account/ }))
    await userEvent.keyboard('Kestrel')
    await userEvent.click(await screen.findByRole('option', { name: /Kestrel Haulage/ }))
    await userEvent.click(within(drawer).getByRole('textbox', { name: /Value/ }))
    await userEvent.keyboard('42000')
    await userEvent.tab()
    await userEvent.click(within(drawer).getByRole('button', { name: 'Create deal' }))
    expect(await screen.findByRole('heading', { name: 'Kestrel: Test', level: 1 })).toBeTruthy()
    expect((await screen.findAllByText('Kestrel: Test created')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('$42,000').length).toBeGreaterThan(0)
  })

  it('draws the product name’s first letter as the brand while the rail is collapsed', async () => {
    open('/team')
    const hide = await screen.findByRole('button', { name: 'Collapse sidebar' })
    const rail = hide.closest('nav')!
    // The brand is the first solid Badge in the rail.
    const brand = () => rail.querySelector('[data-variant="solid"]')!
    expect(brand().textContent).toBe('Plumbline')
    await userEvent.click(hide)
    expect(brand().textContent).toBe('P')
    // The rail narrows over a transition, so the measure waits for it.
    await vi.waitFor(() => {
      const [mark, edge] = [brand().getBoundingClientRect(), rail.getBoundingClientRect()]
      expect(edge.width).toBeLessThan(100)
      expect(mark.left).toBeGreaterThanOrEqual(edge.left)
      expect(mark.right).toBeLessThanOrEqual(edge.right)
    })
    await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(brand().textContent).toBe('Plumbline')
  })
})
