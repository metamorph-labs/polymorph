import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open, undoOf } from '../test/open'

describe('The rota', () => {
  it('draws the month a week to a section and is accessible', async () => {
    open('/rota', { account: 'helen' })
    expect(screen.getByRole('heading', { name: 'Rota', level: 1 })).toBeTruthy()
    expect(screen.getByText('December 2026 at Harbour Street')).toBeTruthy()
    expect(screen.getByText('Published')).toBeTruthy()
    const week = screen.getByRole('grid', { name: /^Shifts, Mon 30 Nov|^Shifts, Tue 1 Dec/ })
    expect(within(week).getByText('Dr Tomas Adeyemi')).toBeTruthy()
    await expectAccessible()
  })

  it('starts each week on the day the person chose', () => {
    open('/rota/2026-12', { account: 'helen', prefs: { weekStart: '0' } })
    const week = screen.getByRole('grid', { name: /^Shifts, Sun 29 Nov|^Shifts, Tue 1 Dec/ })
    expect(within(week).getAllByRole('columnheader').at(-1)?.textContent).toBe('Sat 5')
  })

  it('changes a shift as a draft, then publishes the month', async () => {
    open('/rota/2026-12', { account: 'helen' })
    expect((screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    await userEvent.click(
      screen.getByRole('button', { name: /^Dr Tomas Adeyemi, Thu 3 Dec, .*: change$/ }),
    )
    const dialog = await screen.findByRole('dialog', { name: "Change Dr Tomas Adeyemi's rota" })
    expect(within(dialog).queryByText(/would be left without them/)).toBeNull()
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Leave for the day' }))
    expect(await within(dialog).findByText(/booked visits would be left without them/)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save as draft' }))
    expect(await screen.findByText('Unpublished changes')).toBeTruthy()
    expect(screen.getByText('Being removed')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(await screen.findByText('The rota for December 2026 is published')).toBeTruthy()
    expect(await screen.findByText('Published')).toBeTruthy()
    await userEvent.click(undoOf('The rota for December 2026 is published'))
    expect(await screen.findByText('Unpublished changes')).toBeTruthy()
  })

  it('adds a shift on a free day as a draft', async () => {
    open('/rota/2026-12', { account: 'helen' })
    await userEvent.click(
      screen.getByRole('button', { name: /^Add a shift for Maeve Donnelly on Fri 4 Dec$/ }),
    )
    const dialog = await screen.findByRole('dialog', { name: "Add to Maeve Donnelly's rota" })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save as draft' }))
    expect(await screen.findByText('Saved as a draft')).toBeTruthy()
    expect(await screen.findByText('Draft')).toBeTruthy()
  })

  it('shows a draft month as one, and says that staff cannot see it', () => {
    open('/rota/2027-02', { account: 'helen' })
    expect(screen.getByText('Staff cannot see this month until it is published.')).toBeTruthy()
  })

  it('tells the manager on every other page that a month waits to be published', () => {
    open('/patients', { account: 'helen' })
    expect(screen.getByText(/Staff see it once you publish/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Review the rota' }).getAttribute('href')).toBe(
      '/rota/2027-02',
    )
  })

  it('offers last month’s pattern for a month with no rota', async () => {
    open('/rota/2027-03', { account: 'helen' })
    expect(screen.getByRole('heading', { name: 'No rota for March 2027 yet' })).toBeTruthy()
    await userEvent.click(
      screen.getByRole('button', { name: 'Copy the pattern from February 2027' }),
    )
    expect(
      (await screen.findAllByText(/February 2027 has no published shifts to copy/)).length,
    ).toBeGreaterThan(0)
  })

  it('gives a practitioner their own published shifts to read', () => {
    open('/rota/2026-12', { account: 'tomas' })
    expect(screen.getByText('Your shifts in December 2026')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull()
    expect(screen.queryByRole('button', { name: /: change$/ })).toBeNull()
  })

  it('hides a draft month from everyone but the manager', () => {
    open('/rota/2027-02', { account: 'priya' })
    expect(screen.getByRole('heading', { name: 'No rota for February 2027 yet' })).toBeTruthy()
    expect(screen.getByText('The practice manager has not published this month.')).toBeTruthy()
  })
})
