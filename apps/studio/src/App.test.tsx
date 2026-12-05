import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from './test/axe'
import { open } from './test/open'

describe('the way in', () => {
  it('asks who to be, and opens the studio as that person', async () => {
    const { container } = open('/', { initial: { me: null } })
    expect(screen.getByRole('heading', { level: 1, name: 'Open the studio' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByText('Tessa Lindqvist'))
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Hello, Tessa' })).toBeTruthy()
  })

  it('keeps the address a signed-out person asked for', async () => {
    open('/episodes', { initial: { me: null } })
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Episodes' })).toBeTruthy()
  })

  it('signs out from the account menu', async () => {
    open('/')
    await userEvent.click(screen.getByRole('button', { name: 'Account: Mara Okafor' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Open the studio' })).toBeTruthy()
  })
})

describe('the frame', () => {
  it('lists the areas, with the open one marked', () => {
    open('/albums')
    const nav = screen.getByRole('group', { name: 'Studio' })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Home', 'Library2', 'Albums'])
    expect(within(nav).getByRole('link', { name: 'Albums' }).getAttribute('aria-current')).toBe(
      'page',
    )
  })

  it('opens the palette on the key and goes to the episode picked', async () => {
    open('/')
    await userEvent.keyboard('{Control>}k{/Control}')
    const field = await screen.findByRole('combobox', {
      name: 'Find a picture, an album, an episode or a command',
    })
    await userEvent.type(field, 'fog sig')
    await userEvent.click(await screen.findByRole('option', { name: /Fog signal/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Fog signal' })).toBeTruthy()
  })

  it('goes to the library on G then L, and to adding pictures on U', async () => {
    open('/')
    await userEvent.keyboard('gl')
    expect(await screen.findByRole('heading', { level: 1, name: 'Library' })).toBeTruthy()
    await userEvent.keyboard('u')
    expect(await screen.findByRole('heading', { level: 1, name: 'Add pictures' })).toBeTruthy()
  })

  it('lists its keys on the question mark', async () => {
    open('/')
    await userEvent.keyboard('?')
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(within(dialog).getByText('Go to the episodes')).toBeTruthy()
    expect(await faults(dialog)).toEqual([])
    await userEvent.keyboard('{Escape}')
  })

  it('says so when an address names nothing', async () => {
    const { container } = open('/nowhere')
    expect(
      screen.getByRole('heading', { level: 1, name: 'There is nothing at this address' }),
    ).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('link', { name: 'Open the library' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Library' })).toBeTruthy()
  })

  it('draws the product name’s first letter as the brand while the rail is collapsed', async () => {
    open('/albums')
    const hide = await screen.findByRole('button', { name: 'Collapse sidebar' })
    const rail = hide.closest('nav')!
    // The brand is the first solid Badge in the rail.
    const brand = () => rail.querySelector('[data-variant="solid"]')!
    expect(brand().textContent).toBe('Fernlight')
    await userEvent.click(hide)
    expect(brand().textContent).toBe('F')
    // The rail narrows over a transition, so the measure waits for it.
    await vi.waitFor(() => {
      const [mark, edge] = [brand().getBoundingClientRect(), rail.getBoundingClientRect()]
      expect(edge.width).toBeLessThan(100)
      expect(mark.left).toBeGreaterThanOrEqual(edge.left)
      expect(mark.right).toBeLessThanOrEqual(edge.right)
    })
    await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(brand().textContent).toBe('Fernlight')
  })
})
