import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Segments', () => {
  it('lists each segment with how many accounts it holds, and passes axe', async () => {
    open('/segments')
    const table = await screen.findByRole('grid', { name: 'Segments' })
    expect(within(table).getAllByRole('row')).toHaveLength(7)
    expect(within(table).getByText('Matches nobody')).toBeTruthy()
    expect(within(table).getByRole('meter', { name: /Large teams/ })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('deletes a segment after saying which reports use it, and Undo brings it back', async () => {
    open('/segments')
    await screen.findByRole('grid', { name: 'Segments' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Large teams' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText(/saved reports? uses? it/)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Deleted the segment "Large teams".')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Large teams' })).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('link', { name: 'Large teams' })).toBeTruthy()
  })

  it('opens the accounts a segment holds', async () => {
    open('/segments')
    await screen.findByRole('grid', { name: 'Segments' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Launch week sign-ups' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'See its accounts' }))
    expect(await screen.findByText(/accounts behind a number/)).toBeTruthy()
    expect(screen.getByText('From Launch week sign-ups.')).toBeTruthy()
  })

  it('counts who the rules hold as they change, and saves a new segment', async () => {
    open('/segments/new')
    expect(await screen.findByRole('heading', { name: 'New segment', level: 1 })).toBeTruthy()
    const meter = screen.getByRole('meter', { name: 'Share of all accounts' })
    const before = meter.getAttribute('aria-valuetext')
    await userEvent.click(screen.getByRole('combobox', { name: 'The value rule 1 compares with' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Business' }))
    await vi.waitFor(() => expect(meter.getAttribute('aria-valuetext')).not.toBe(before))
    await userEvent.click(await screen.findByRole('button', { name: 'Save segment' }))
    expect(await screen.findByText('The segment cannot be saved yet')).toBeTruthy()
    expect(screen.getAllByText('Give the segment a name.').length).toBeGreaterThan(0)
    await userEvent.fill(screen.getByRole('textbox', { name: /Name/ }), 'On Business')
    await userEvent.click(screen.getByRole('button', { name: 'Save segment' }))
    const table = await screen.findByRole('grid', { name: 'Segments' })
    expect(await within(table).findByRole('link', { name: 'On Business' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('asks for the number a rule compares with', async () => {
    open('/segments/s-large')
    expect(
      await screen.findByRole('heading', { name: 'Change "Large teams"', level: 1 }),
    ).toBeTruthy()
    const field = screen.getByRole('textbox', { name: 'The value rule 1 compares with' })
    await userEvent.clear(field)
    await userEvent.click(screen.getByRole('button', { name: 'Save segment' }))
    expect(await screen.findByText('Rule 1 needs a value.')).toBeTruthy()
  })

  it('says so at the address of a segment that is gone', async () => {
    open('/segments/s-nothing')
    expect(
      await screen.findByRole('heading', { name: 'This segment is gone', level: 1 }),
    ).toBeTruthy()
  })
})
