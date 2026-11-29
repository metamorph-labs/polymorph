import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { open } from '../test/open'

const WAIT = { timeout: 3000 }

describe('Trips', () => {
  it('shows skeletons while it loads, then the upcoming trips, soonest first', async () => {
    open('/trips')
    expect(screen.getByRole('heading', { name: 'Trips' })).toBeTruthy()
    expect(screen.getAllByLabelText('Loading your trips').length).toBeGreaterThan(0)
    expect(screen.queryByText('Lisbon in spring')).toBeNull()

    const list = await screen.findByRole('list', { name: 'Upcoming trips' }, WAIT)
    expect(Array.from(list.querySelectorAll('a')).map((link) => link.getAttribute('href'))).toEqual(
      ['/trips/trip-lisbon', '/trips/trip-kyoto'],
    )
    expect(screen.queryAllByLabelText('Loading your trips')).toHaveLength(0)
  })

  it('gives each trip its status and how far off it is', async () => {
    open('/trips')
    const list = await screen.findByRole('list', { name: 'Upcoming trips' }, WAIT)
    expect(list.textContent).toContain('Delayed')
    expect(list.textContent).toContain('Confirmed')
    expect(list.textContent).toContain('The Tile House · 4 nights · 2 guests')
    expect(list.querySelectorAll('time')).toHaveLength(2)
  })

  it('shows the past trips under Past', async () => {
    open('/trips')
    await screen.findByRole('list', { name: 'Upcoming trips' }, WAIT)
    await userEvent.click(screen.getByRole('radio', { name: 'Past' }))
    const list = await screen.findByRole('list', { name: 'Past trips' })
    expect(list.textContent).toContain('Reykjavík long weekend')
    expect(list.textContent).toContain('Oaxaca for the markets')
    expect(list.textContent).toContain('Cancelled')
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
    await screen.findByRole('list', { name: 'Upcoming trips' }, WAIT)
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect((await screen.findAllByLabelText('Loading your trips')).length).toBeGreaterThan(0)
    expect(await screen.findByRole('list', { name: 'Upcoming trips' }, WAIT)).toBeTruthy()
  })

  it('opens a trip', async () => {
    open('/trips')
    await userEvent.click(await screen.findByRole('link', { name: /Kyoto with the family/ }, WAIT))
    expect(await screen.findByRole('heading', { name: 'Kyoto with the family' })).toBeTruthy()
    expect(window.location.pathname).toBe('/trips/trip-kyoto')
  })
})
