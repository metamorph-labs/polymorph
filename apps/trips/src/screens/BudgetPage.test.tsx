import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { open } from '../test/open'

describe('Budget', () => {
  it('shows what was spent, what is left and the spend a day', () => {
    open('/trips/trip-lisbon/budget')
    expect(screen.getByRole('heading', { name: 'Budget for Lisbon in spring' })).toBeTruthy()
    expect(screen.getByText('A budget of £1,400.')).toBeTruthy()
    expect(screen.getAllByText('£834').length).toBeGreaterThan(0)
    expect(screen.getByText('£566')).toBeTruthy()
    expect(screen.getByText('40% of the budget left')).toBeTruthy()
    expect(screen.getByText('£209')).toBeTruthy()
  })

  it('lists every expense, earliest first, with its amount', () => {
    open('/trips/trip-lisbon/budget')
    const table = screen.getByRole('grid', { name: 'Every expense' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(6)
    expect(rows[0]?.textContent).toContain('Flights')
    expect(rows[0]?.textContent).toContain('£264')
    expect(rows.at(-1)?.textContent).toContain('Dinner deposit')
  })

  it('draws the spending by day and by category as charts', () => {
    open('/trips/trip-lisbon/budget')
    expect(screen.getByRole('heading', { name: 'Spending by day' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Spending by category' })).toBeTruthy()
    expect(
      document.querySelectorAll('[data-member="bar-chart"], [data-member="donut-chart"]'),
    ).toHaveLength(2)
  })

  it('converts every amount to the person’s currency', () => {
    open('/trips/trip-lisbon/budget', { initial: { currency: 'JPY' } })
    expect(screen.getByText('A budget of JP¥266,000.')).toBeTruthy()
    expect(screen.getAllByText('JP¥158,460').length).toBeGreaterThan(0)
  })

  it('says so for a trip with nothing spent', () => {
    open('/trips/trip-oaxaca/budget')
    expect(screen.getByText('Nothing spent yet')).toBeTruthy()
  })

  it('leads back to the trip', () => {
    open('/trips/trip-lisbon/budget')
    const back = screen.getAllByRole('link', { name: 'Lisbon in spring' })
    expect(back[0]?.getAttribute('href')).toBe('/trips/trip-lisbon')
  })
})
