import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

const table = () => screen.findByRole('grid', { name: 'Saved reports' })

describe('The report library', () => {
  it('lists the saved reports a page at a time and passes axe', async () => {
    open('/reports')
    const rows = within(await table()).getAllByRole('row')
    expect(rows).toHaveLength(11)
    expect(screen.getByText('28 reports')).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Pages of reports' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('finds a report by a word in its name, its description or a tag', async () => {
    open('/reports')
    await table()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search reports' }), 'board')
    expect(await screen.findByText(/of 28 reports/)).toBeTruthy()
    const rows = within(await table()).getAllByRole('row')
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.length).toBeLessThan(11)
  })

  it('says so when nothing matches and clears back to everything', async () => {
    open('/reports')
    await table()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search reports' }), 'zzzz')
    expect(await screen.findByRole('heading', { name: 'No report matches' })).toBeTruthy()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement,
    )
    expect(await screen.findByText('28 reports')).toBeTruthy()
  })

  it('deletes a report after asking and puts it back on Undo', async () => {
    open('/reports')
    await table()
    await userEvent.click(
      screen.getByRole('button', { name: 'Actions for Weekly active accounts' }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Delete "Weekly active accounts"?',
    })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('27 reports')).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('28 reports')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Weekly active accounts' })).toBeTruthy()
  })

  it('duplicates a report under a name nothing else has', async () => {
    open('/reports')
    await table()
    await userEvent.click(
      screen.getByRole('button', { name: 'Actions for Weekly active accounts' }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Duplicate' }))
    expect(await screen.findByRole('link', { name: 'Weekly active accounts (copy)' })).toBeTruthy()
    expect(screen.getByText('29 reports')).toBeTruthy()
  })

  it('renames and tags a report in its details', async () => {
    open('/reports')
    await table()
    await userEvent.click(
      screen.getByRole('button', { name: 'Actions for Weekly active accounts' }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename or move' }))
    const dialog = await screen.findByRole('dialog', { name: 'Report details' })
    const name = within(dialog).getByRole('textbox', { name: /Name/ })
    await userEvent.clear(name)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save details' }))
    expect(await within(dialog).findByText('Give the report a name.')).toBeTruthy()
    await userEvent.type(name, 'Actives, weekly')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save details' }))
    expect(await screen.findByRole('link', { name: 'Actives, weekly' })).toBeTruthy()
  })

  it('deletes several at once from the selection', async () => {
    open('/reports')
    const rows = within(await table()).getAllByRole('row')
    await userEvent.click(within(rows[1] as HTMLElement).getByRole('checkbox'))
    await userEvent.click(within(rows[2] as HTMLElement).getByRole('checkbox'))
    expect(await screen.findByText('2 selected')).toBeTruthy()
    const bar = screen.getByText('2 selected').closest('div')?.parentElement as HTMLElement
    await userEvent.click(within(bar).getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete 2 reports?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('26 reports')).toBeTruthy()
  })
})
