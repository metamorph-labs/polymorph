import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { open } from './test/open'

describe('the shell', () => {
  it('holds the four destinations in the order the data file names them', () => {
    open('/explore')
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Explore', '/explore'],
      ['Trips', '/trips'],
      ['Assistant', '/assistant'],
      ['Settings', '/settings'],
    ])
  })

  it('marks the destination the screen belongs to', () => {
    open('/trips/trip-lisbon/budget')
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    expect(within(nav).getByRole('link', { name: 'Trips' }).getAttribute('aria-current')).toBe(
      'page',
    )
    expect(
      within(nav).getByRole('link', { name: 'Explore' }).getAttribute('aria-current'),
    ).toBeNull()
  })

  it('routes a press on a destination without loading the page again', async () => {
    open('/explore')
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    await userEvent.click(within(nav).getByRole('link', { name: 'Settings' }))
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy()
    expect(window.location.pathname).toBe('/settings')
  })

  it('says where the screen is, with the way up', () => {
    open('/stays/lisbon-tile-house/book/room')
    const crumbs = screen.getByRole('navigation', { name: 'Where you are' })
    expect(within(crumbs).getByRole('link', { name: 'Explore' }).getAttribute('href')).toBe(
      '/explore',
    )
    expect(within(crumbs).getByRole('link', { name: 'The Tile House' }).getAttribute('href')).toBe(
      '/stays/lisbon-tile-house',
    )
    expect(crumbs.textContent).toContain('Book')
  })

  it('opens the first screen at the root address', () => {
    open('/')
    expect(screen.getByRole('heading', { name: 'Explore' })).toBeTruthy()
  })

  it('goes to Explore from the sign-in address once signed in', async () => {
    open('/sign-in')
    expect(await screen.findByRole('heading', { name: 'Explore' })).toBeTruthy()
    expect(window.location.pathname).toBe('/explore')
  })

  it('says so at an address the app does not have', () => {
    open('/nowhere')
    expect(screen.getByText('Nothing at this address')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Go to Explore' }).getAttribute('href')).toBe(
      '/explore',
    )
  })

  it('keeps the delay notice to the delayed trip', () => {
    open('/explore')
    expect(screen.queryByText(/Flight OB 214 leaves 55 minutes late/)).toBeNull()
  })

  it('says a destination’s name once, as its heading', () => {
    open('/explore')
    expect(screen.queryByRole('navigation', { name: 'Where you are' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Explore' })).toBeTruthy()
  })

  it('draws the product name’s first letter as the brand while the rail is collapsed', async () => {
    open('/explore')
    const hide = await screen.findByRole('button', { name: 'Collapse sidebar' })
    const rail = hide.closest('nav')!
    // The brand is the first solid Badge in the rail.
    const brand = () => rail.querySelector('[data-variant="solid"]')!
    expect(brand().textContent).toBe('Outbound')
    await userEvent.click(hide)
    expect(brand().textContent).toBe('O')
    // The rail narrows over a transition, so the measure waits for it.
    await vi.waitFor(() => {
      const [mark, edge] = [brand().getBoundingClientRect(), rail.getBoundingClientRect()]
      expect(edge.width).toBeLessThan(100)
      expect(mark.left).toBeGreaterThanOrEqual(edge.left)
      expect(mark.right).toBeLessThanOrEqual(edge.right)
    })
    await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(brand().textContent).toBe('Outbound')
  })
})
