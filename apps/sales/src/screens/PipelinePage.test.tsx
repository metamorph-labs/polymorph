import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

const SUNDARI = 'Sundari Express: Proof-of-delivery app'

describe('The pipeline', () => {
  it('shows the board with a column a stage, and passes axe', async () => {
    open('/pipeline')
    expect(await screen.findByRole('heading', { name: 'Pipeline', level: 1 })).toBeTruthy()
    for (const stage of ['Lead', 'Qualified', 'Proposal', 'Negotiation'])
      expect(screen.getByRole('heading', { name: new RegExp(`^${stage}`) })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Fjordline Cargo: Network rollout' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('moves a card from its menu, and undoes it', async () => {
    open('/pipeline')
    await userEvent.click(await screen.findByRole('button', { name: `Actions for ${SUNDARI}` }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to stage' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Proposal' }))
    expect((await screen.findAllByText(`${SUNDARI} moved to Proposal`)).length).toBeGreaterThan(0)
    const undo = await screen.findAllByRole('button', { name: 'Undo' })
    await userEvent.click(undo.at(-1)!)
    // Back in Lead, the menu offers Proposal again.
    await userEvent.click(await screen.findByRole('button', { name: `Actions for ${SUNDARI}` }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to stage' }))
    expect(await screen.findByRole('menuitem', { name: 'Proposal' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Lead' })).toBeNull()
  })

  it('narrows to what a search finds, and says so when nothing matches', async () => {
    open('/pipeline')
    const search = await screen.findByRole('searchbox', { name: 'Search deals' })
    await userEvent.fill(search, 'Fjordline')
    expect(await screen.findByText(/^1 of 79 deals$/)).toBeTruthy()
    await userEvent.fill(search, 'Fjordline zzz')
    expect(
      await screen.findByRole('heading', { name: 'No deal matches these filters' }),
    ).toBeTruthy()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!)
    expect(await screen.findByText(/^79 of 79 deals$/)).toBeTruthy()
  })

  it('filters by owner', async () => {
    open('/pipeline')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Owner' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Tobias Lindqvist' }))
    await vi.waitFor(() => expect(screen.queryByText(/^79 of 79 deals$/)).toBeNull())
    // A Select's list hides the rest of the page from roles until it has closed.
    expect(
      await screen.findByRole('link', { name: 'Fjordline Cargo: Network rollout' }),
    ).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Ostrander Mills: Fleet rollout' })).toBeNull()
  })

  it('lists the deals in a table, sorts them, and deletes a selection with a way back', async () => {
    open('/pipeline')
    await userEvent.click(await screen.findByRole('radio', { name: 'Table' }))
    const table = await screen.findByRole('grid', { name: 'Open deals' })
    const first = () => within(table).getAllByRole('row')[1]?.textContent ?? ''
    expect(first()).toContain('Fjordline Cargo: Network rollout')
    expect(await audit()).toEqual([])

    await userEvent.click(
      within(table).getByRole('checkbox', { name: 'Select Ostrander Mills: Fleet rollout' }),
    )
    await userEvent.click(
      within(table).getByRole('checkbox', { name: 'Select Bluewater Drayage: Renewal' }),
    )
    expect(await screen.findByText('2 selected')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete 2 deals?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect((await screen.findAllByText('2 deals deleted')).length).toBeGreaterThan(0)
    expect(await screen.findByText(/^77 of 77 deals$/)).toBeTruthy()
    const undo = await screen.findAllByRole('button', { name: 'Undo' })
    await userEvent.click(undo.at(-1)!)
    expect(await screen.findByText(/^79 of 79 deals$/)).toBeTruthy()
  })
})
