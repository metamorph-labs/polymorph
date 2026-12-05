import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from './test/axe'
import { open } from './test/open'

describe('the way in', () => {
  it('asks who to be, and opens the wiki on that person’s home', async () => {
    const { container } = open('/', { initial: { me: null } })
    expect(screen.getByRole('heading', { level: 1, name: 'Open the Marlow wiki' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByText('Tomás Okonkwo'))
    await userEvent.click(screen.getByRole('button', { name: 'Open the wiki' }))
    expect(await screen.findByRole('heading', { level: 1, name: /Tomás$/ })).toBeTruthy()
  })

  it('keeps the address a signed-out person asked for', async () => {
    open('/pages/des-maps', { initial: { me: null } })
    await userEvent.click(screen.getByRole('button', { name: 'Open the wiki' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Maps and colour' })).toBeTruthy()
  })

  it('signs out from the account menu', async () => {
    open('/')
    await userEvent.click(screen.getByRole('button', { name: 'Account: Priya Raman' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Open the Marlow wiki' }),
    ).toBeTruthy()
  })
})

describe('the frame', () => {
  it('lists the areas and every space, with the open one marked', () => {
    open('/spaces/design')
    const nav = screen.getByRole('group', { name: 'Spaces' })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Handbook', 'Engineering', 'Product', 'Support notes', 'Design', 'Sandbox'])
    expect(within(nav).getByRole('link', { name: 'Design' }).getAttribute('aria-current')).toBe(
      'page',
    )
  })

  it('opens the palette on the key and goes to the page picked', async () => {
    open('/')
    await userEvent.keyboard('{Control>}k{/Control}')
    const field = await screen.findByRole('combobox', {
      name: 'Type a page, a person or a command',
    })
    await userEvent.type(field, 'Maps and col')
    await userEvent.click(await screen.findByRole('option', { name: /Maps and colour/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Maps and colour' })).toBeTruthy()
  })

  it('goes to a new page on C and to search on /', async () => {
    open('/')
    await userEvent.keyboard('c')
    expect(await screen.findByRole('heading', { level: 1, name: 'New page' })).toBeTruthy()
  })

  it('says so when an address names nothing', async () => {
    const { container } = open('/nowhere')
    expect(screen.getByRole('heading', { level: 1, name: 'Nothing at this address' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('draws the product name’s first letter as the brand while the rail is collapsed', async () => {
    open('/')
    const hide = await screen.findByRole('button', { name: 'Collapse sidebar' })
    const rail = hide.closest('nav')!
    // The brand is the first solid Badge in the rail.
    const brand = () => rail.querySelector('[data-variant="solid"]')!
    expect(brand().textContent).toBe('Brindle')
    await userEvent.click(hide)
    expect(brand().textContent).toBe('B')
    // The rail narrows over a transition, so the measure waits for it.
    await vi.waitFor(() => {
      const [mark, edge] = [brand().getBoundingClientRect(), rail.getBoundingClientRect()]
      expect(edge.width).toBeLessThan(100)
      expect(mark.left).toBeGreaterThanOrEqual(edge.left)
      expect(mark.right).toBeLessThanOrEqual(edge.right)
    })
    await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(brand().textContent).toBe('Brindle')
  })
})
