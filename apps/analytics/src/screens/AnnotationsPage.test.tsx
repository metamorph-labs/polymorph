import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Annotations', () => {
  it('lists the annotated dates, newest first, and passes axe', async () => {
    open('/annotations')
    const table = await screen.findByRole('table', { name: 'Annotated dates' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(6)
    expect(rows[1]?.textContent).toContain('Sync outage')
    expect(await audit()).toEqual([])
  })

  it('adds a date, and every trend that covers it shows it', async () => {
    open('/annotations')
    await screen.findByRole('table', { name: 'Annotated dates' })
    await userEvent.click(screen.getByRole('button', { name: 'Annotate a date' }))
    const dialog = await screen.findByRole('dialog', { name: 'Annotate a date' })
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: /What happened/ }),
      'Price test',
    )
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Campaign' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add annotation' }))
    const table = await screen.findByRole('table', { name: 'Annotated dates' })
    expect(await within(table).findByText('Price test')).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'Overview' }))
    expect((await screen.findAllByText('Price test')).length).toBeGreaterThan(0)
  })

  it('filters by kind and deletes with a way back', async () => {
    open('/annotations')
    await screen.findByRole('table', { name: 'Annotated dates' })
    await userEvent.click(screen.getByRole('combobox', { name: 'Kind' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Incident' }))
    expect(await screen.findByText('1 of 5 dates')).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Sync outage' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete "Sync outage"?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'No date of this kind' })).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Sync outage')).toBeTruthy()
  })

  it('opens the dialog from an address, which is how the command palette asks for it', async () => {
    open('/annotations?new=1')
    expect(await screen.findByRole('dialog', { name: 'Annotate a date' })).toBeTruthy()
  })
})
