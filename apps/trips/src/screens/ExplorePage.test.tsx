import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { NO_FILTERS } from '../logic/search'
import { open } from '../test/open'

/** Each result card's link, by its name: a card's link covers it and is named by the card's label. */
const stayLinks = () =>
  screen
    .queryAllByRole('link')
    .filter((link) => link.getAttribute('href')?.startsWith('/stays/'))
    .map((link) => link.getAttribute('aria-label'))

describe('Explore', () => {
  it('lists every stay with its place and its price a night', () => {
    open('/explore')
    expect(screen.getByRole('heading', { name: 'Explore' })).toBeTruthy()
    expect(stayLinks()).toEqual([
      'The Tile House',
      'Machiya on Sanjo',
      'Casa del Patio',
      'Harbour Loft',
      'Riad Zitoun',
      'Lakeside Cabin',
    ])
    expect(screen.getByText('Guesthouse in Lisbon, Portugal')).toBeTruthy()
    expect(screen.getByText('£118 per night')).toBeTruthy()
    expect(screen.getByText('6 of 6 results')).toBeTruthy()
  })

  it('shows each stay’s pictures from the shared set, each saying what it shows', () => {
    open('/explore')
    const picture = screen.getByRole('img', {
      name: 'A tiled courtyard at dusk with three arches and an orange tree in a pot',
    })
    expect(picture.getAttribute('src')).toMatch(/lisbon-tile-house-0.*\.svg/)
  })

  it('narrows as the person types', async () => {
    open('/explore')
    await userEvent.type(screen.getByRole('searchbox'), 'kyoto')
    expect(stayLinks()).toEqual(['Machiya on Sanjo'])
    expect(screen.getByText('1 of 6 results')).toBeTruthy()
  })

  it('says so when nothing matches, and clears back to every stay', async () => {
    open('/explore', { initial: { search: { ...NO_FILTERS, query: 'zzz' } } })
    expect(screen.getByText('No stays match')).toBeTruthy()
    expect(stayLinks()).toEqual([])
    const empty = screen.getByText('No stays match').closest('div')?.parentElement
    if (!empty) throw new Error('the empty state has a root')
    await userEvent.click(within(empty).getByRole('button', { name: 'Clear filters' }))
    expect(stayLinks()).toHaveLength(6)
  })

  it('writes prices in the person’s currency', () => {
    open('/explore', { initial: { currency: 'EUR' } })
    expect(screen.getByText('€138 per night')).toBeTruthy()
  })

  it('opens a stay from its name', async () => {
    open('/explore')
    await userEvent.click(screen.getByRole('link', { name: 'Harbour Loft' }))
    expect(await screen.findByRole('heading', { name: 'Harbour Loft' })).toBeTruthy()
    expect(window.location.pathname).toBe('/stays/reykjavik-harbour')
  })
})
