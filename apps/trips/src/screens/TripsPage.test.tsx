import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { open } from '../test/open'

const WAIT = { timeout: 3000 }

const tripLinks = () =>
  screen
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
    .filter((href) => href?.startsWith('/trips/'))

describe('Trips', () => {
  it('shows skeletons while it loads, then the upcoming trips, soonest first', async () => {
    open('/trips')
    expect(screen.getByRole('heading', { name: 'Trips' })).toBeTruthy()
    expect(screen.getAllByLabelText('Loading your trips').length).toBeGreaterThan(0)
    expect(screen.queryByText('Lisbon in spring')).toBeNull()

    await screen.findByRole('link', { name: 'Lisbon in spring' }, WAIT)
    expect(tripLinks()).toEqual(['/trips/trip-lisbon', '/trips/trip-kyoto'])
    expect(screen.queryAllByLabelText('Loading your trips')).toHaveLength(0)
  })

  it('gives each trip its status and how far off it is', async () => {
    open('/trips')
    const card = (await screen.findByRole('link', { name: 'Lisbon in spring' }, WAIT)).closest(
      'section',
    )
    expect(card?.textContent).toContain('Delayed')
    expect(card?.textContent).toContain('The Tile House, Lisbon')
    expect(card?.textContent).toContain('Sun 8 Mar to Thu 12 Mar')
    expect(card?.textContent).toContain('4 nights, 2 guests')
    expect(card?.querySelector('img')?.getAttribute('alt')).toBe(
      'A tiled courtyard at dusk with three arches and an orange tree in a pot',
    )
    expect(card?.querySelector('time')).toBeTruthy()
  })

  it('shows the past trips under Past', async () => {
    open('/trips')
    await screen.findByRole('link', { name: 'Lisbon in spring' }, WAIT)
    await userEvent.click(screen.getByRole('radio', { name: 'Past' }))
    expect(await screen.findByRole('link', { name: 'Reykjavík long weekend' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Oaxaca for the markets' })).toBeTruthy()
    expect(screen.getByText('Cancelled')).toBeTruthy()
  })

  it('says so when a filter has no trips, with the way to find a stay', async () => {
    open('/trips', { initial: { trips: [] } })
    expect(await screen.findByText('No upcoming trips', undefined, WAIT)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Find a stay' }).getAttribute('href')).toBe('/explore')
    await userEvent.click(screen.getByRole('radio', { name: 'Past' }))
    expect(await screen.findByText('No past trips')).toBeTruthy()
  })

  it('loads again on refresh', async () => {
    open('/trips')
    await screen.findByRole('link', { name: 'Lisbon in spring' }, WAIT)
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect((await screen.findAllByLabelText('Loading your trips')).length).toBeGreaterThan(0)
    expect(await screen.findByRole('link', { name: 'Lisbon in spring' }, WAIT)).toBeTruthy()
  })

  it('opens a trip', async () => {
    open('/trips')
    await userEvent.click(await screen.findByRole('link', { name: /Kyoto with the family/ }, WAIT))
    expect(await screen.findByRole('heading', { name: 'Kyoto with the family' })).toBeTruthy()
    expect(window.location.pathname).toBe('/trips/trip-kyoto')
  })
})
