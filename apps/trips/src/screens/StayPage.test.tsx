import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { open } from '../test/open'

describe('A stay', () => {
  it('shows the stay, its facts and the way to book it', () => {
    open('/stays/lisbon-tile-house')
    expect(screen.getByRole('heading', { name: 'The Tile House' })).toBeTruthy()
    expect(screen.getByText('£118')).toBeTruthy()
    expect(screen.getByText('Free until 3 days before')).toBeTruthy()
    expect(screen.getByText('Inês')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Book' }).getAttribute('href')).toBe(
      '/stays/lisbon-tile-house/book/dates',
    )
  })

  it('holds About, Amenities and Reviews in tabs', async () => {
    open('/stays/lisbon-tile-house')
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'About',
      'Amenities3',
      'Reviews3',
    ])
    expect(screen.getByText(/Four rooms above a tiled courtyard/)).toBeTruthy()
    await userEvent.click(screen.getByRole('tab', { name: /Reviews/ }))
    expect(await screen.findByText(/Quiet at night/)).toBeTruthy()
    await userEvent.click(screen.getByRole('tab', { name: /Amenities/ }))
    expect(await screen.findByText('Air conditioning')).toBeTruthy()
  })

  it('opens the picture on show in a lightbox when it is pressed', async () => {
    open('/stays/lisbon-tile-house')
    await userEvent.click(
      screen.getByRole('button', {
        name: 'A tiled courtyard at dusk with three arches and an orange tree in a pot',
      }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Photos of The Tile House' })
    expect(dialog.querySelector('img')?.getAttribute('alt')).toBe(
      'A tiled courtyard at dusk with three arches and an orange tree in a pot',
    )
    await userEvent.keyboard('{Escape}')
  })

  it('draws a stand-in for the map, and says what it is', () => {
    open('/stays/lisbon-tile-house')
    expect(screen.getByText('Where it is')).toBeTruthy()
    expect(screen.getByRole('img', { name: /stand-in for a map/ })).toBeTruthy()
    expect(screen.getByText('38.7118, -9.1305')).toBeTruthy()
  })

  it('goes back to Explore', async () => {
    open('/stays/lisbon-tile-house')
    await userEvent.click(screen.getByRole('button', { name: 'Explore' }))
    expect(await screen.findByRole('heading', { name: 'Explore' })).toBeTruthy()
  })

  it('says so at an address that names no stay', () => {
    open('/stays/nowhere')
    expect(screen.getByText('No stay at this address')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Go to Explore' })).toBeTruthy()
  })
})
