import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

const NAME = 'Fjordline Cargo: Network rollout'

describe('The forecast', () => {
  it('shows the quarter’s figures, its charts and both tables, and passes axe', async () => {
    open('/forecast')
    expect(await screen.findByRole('heading', { name: 'Forecast', level: 1 })).toBeTruthy()
    expect(screen.getByText('Q4 2026, Oct 1 – Dec 31, 2026')).toBeTruthy()
    for (const label of ['Closed', 'Commit', 'Best case', 'Total pipeline'])
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    for (const name of [
      'The forecast for each month of the quarter',
      'The value open in each stage at the end of each week',
    ])
      expect(screen.getAllByRole('figure', { name: new RegExp(name) }).length).toBe(1)
    expect(screen.getByRole('grid', { name: 'Open deals closing in the quarter' })).toBeTruthy()
    expect(screen.getByRole('grid', { name: 'Each rep’s forecast against quota' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('changes a deal’s category from its row, and undoes it', async () => {
    open('/forecast')
    const table = await screen.findByRole('grid', { name: 'Open deals closing in the quarter' })
    const row = () => within(table).getByRole('link', { name: NAME }).closest('tr')!
    expect(row().textContent).toContain('Commit')
    await userEvent.click(
      within(table).getByRole('button', { name: `Change the forecast category of ${NAME}` }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Best case' }))
    expect((await screen.findAllByText(`${NAME} is now Best case`)).length).toBeGreaterThan(0)
    // A Menu hides the rest of the page from roles until it has closed.
    await vi.waitFor(() => expect(row().textContent).toContain('Best case'))
    const undo = await screen.findAllByRole('button', { name: 'Undo' })
    await userEvent.click(undo.at(-1)!)
    expect(await within(row()).findByText('Commit')).toBeTruthy()
  })

  it('looks at the quarter after', async () => {
    open('/forecast')
    await userEvent.click(await screen.findByRole('radio', { name: 'Next quarter' }))
    expect(await screen.findByText('Q1 2027, Jan 1 – Mar 31, 2027')).toBeTruthy()
  })
})
