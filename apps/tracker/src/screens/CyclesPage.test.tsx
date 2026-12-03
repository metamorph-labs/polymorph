import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { cycleIssues } from '../logic/cycles'
import { isOpen } from '../logic/issues'
import { expectAccessible } from '../test/axe'
import { DATA } from '../test/fixtures'
import { open } from '../test/open'

describe('Cycles', () => {
  it('lists every cycle beside an empty detail, and is accessible', async () => {
    open('/cycles')
    expect(screen.getByRole('heading', { name: 'Cycles', level: 1 })).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Cycles' })
    expect(within(list).getAllByRole('link')).toHaveLength(DATA.cycles.length)
    expect(screen.getByText('Choose a cycle')).toBeTruthy()
    await expectAccessible()
  })

  it('opens a cycle with its pace and its issues', async () => {
    open('/cycles')
    await userEvent.click(screen.getByRole('link', { name: /Cycle 24/ }))
    expect(await screen.findByRole('heading', { name: 'Cycle 24', level: 2 })).toBeTruthy()
    expect(window.location.pathname).toBe('/cycles/cycle-24')
    expect(screen.getByRole('progressbar', { name: 'Progress of Cycle 24' })).toBeTruthy()
    const table = screen.getByRole('grid', { name: 'Issues in Cycle 24' })
    expect(within(table).getAllByRole('row').length).toBe(
      cycleIssues(DATA.issues, 'cycle-24').length + 1,
    )
    await expectAccessible()
  })

  it('moves what is unfinished to the next cycle', async () => {
    const left = cycleIssues(DATA.issues, 'cycle-24').filter(isOpen).length
    open('/cycles/cycle-24')
    await userEvent.click(screen.getByRole('button', { name: 'Move unfinished to Cycle 25' }))
    expect(
      await screen.findByText(`${left} issues moved to Cycle 25`, undefined, { timeout: 3000 }),
    ).toBeTruthy()
  })

  it('says so for a cycle that does not exist', () => {
    open('/cycles/cycle-999')
    expect(screen.getByText('No cycle at this address.')).toBeTruthy()
  })
})
