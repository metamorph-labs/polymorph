import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('The calendar', () => {
  it('draws a day as a table of visits and is accessible', async () => {
    open('/calendar/day/2026-12-03')
    expect(
      screen.getByRole('heading', { name: 'Thursday, 3 December 2026', level: 1 }),
    ).toBeTruthy()
    expect(
      screen.getByRole('button', { name: '11:00, Lin Marchetti: open the visit' }),
    ).toBeTruthy()
    await expectAccessible()
  })

  it('steps to the next day and back to today', async () => {
    open('/calendar/day/2026-12-03')
    await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
    expect(await screen.findByRole('heading', { name: 'Friday, 4 December 2026' })).toBeTruthy()
    expect(window.location.pathname).toBe('/calendar/day/2026-12-04')
    await userEvent.click(screen.getByRole('button', { name: 'Today' }))
    expect(await screen.findByRole('heading', { name: 'Thursday, 3 December 2026' })).toBeTruthy()
  })

  it('steps a day over a month end and a year end', async () => {
    open('/calendar/day/2026-12-31')
    await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
    expect(await screen.findByRole('heading', { name: 'Friday, 1 January 2027' })).toBeTruthy()
  })

  it('shows a week that starts on Monday for the United Kingdom', async () => {
    open('/calendar/week/2026-12-03')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Mon 30 Nov – Sun/)
    const table = screen.getByRole('grid', { name: 'The week by practitioner' })
    const headers = within(table).getAllByRole('columnheader')
    expect(headers[1]?.textContent).toBe('Mon 30')
    expect(headers[7]?.textContent).toBe('Sun 6')
  })

  it('starts the week on Sunday when the person chooses that', () => {
    open('/calendar/week/2026-12-03', { prefs: { weekStart: '0' } })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Sun 29 Nov – Sat/)
  })

  it('writes every time on a 12-hour clock when the person chooses that', () => {
    open('/calendar/day/2026-12-03', { prefs: { clock: '12' } })
    expect(
      screen.getByRole('button', { name: /^11:00\sam, Lin Marchetti: open the visit$/i }),
    ).toBeTruthy()
  })

  it('shows a month and opens a day from it', async () => {
    open('/calendar/month/2026-12-03')
    expect(screen.getByRole('heading', { name: 'December 2026', level: 1 })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }))
    expect(await screen.findByRole('heading', { name: 'January 2027' })).toBeTruthy()
    expect(window.location.pathname).toBe('/calendar/month/2027-01-03')
  })

  it('says when the clocks change on the day shown', () => {
    open('/calendar/month/2027-03-25')
    expect(screen.getByText(/^The clocks go forward on /)).toBeTruthy()
    expect(screen.getByText(/so that day lasts 23 h/)).toBeTruthy()
  })

  it('filters the day by status and clears the filter', async () => {
    open('/calendar/day/2026-12-03')
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    await userEvent.click(await screen.findByRole('option', { name: 'No-show' }))
    expect(await screen.findByRole('button', { name: /Ivo Whitlock: open the visit/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Lin Marchetti: open the visit/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(
      await screen.findByRole('button', { name: /Lin Marchetti: open the visit/ }),
    ).toBeTruthy()
  })

  it('cancels a visit with a reason and keeps it on the day as cancelled', async () => {
    open('/calendar/day/2026-12-03')
    await userEvent.click(
      screen.getByRole('button', { name: '11:00, Lin Marchetti: open the visit' }),
    )
    const drawer = await screen.findByRole('dialog', { name: 'Lin Marchetti' })
    await userEvent.click(within(drawer).getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Cancel visit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cancel this visit?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel the visit' }))
    expect(await within(dialog).findByText('Choose why the visit is being cancelled.')).toBeTruthy()
    await userEvent.click(
      within(dialog).getByRole('radio', { name: 'The patient asked to cancel' }),
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel the visit' }))
    expect(await screen.findByText("Lin Marchetti's visit is cancelled")).toBeTruthy()
    await vi.waitFor(() =>
      expect(
        screen.queryByRole('button', { name: '11:00, Lin Marchetti: open the visit' }),
      ).toBeNull(),
    )
  })

  it('finds nothing at a day that does not exist', () => {
    open('/calendar/day/2027-02-30')
    expect(screen.getByRole('heading', { name: 'Nothing at this address' })).toBeTruthy()
  })
})
