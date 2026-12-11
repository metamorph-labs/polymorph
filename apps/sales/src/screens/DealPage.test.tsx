import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

const NAME = 'Fjordline Cargo: Network rollout'

describe('A deal', () => {
  it('shows its stage, next step, activity, contacts and details, and passes axe', async () => {
    open('/deals/d-1001')
    expect(await screen.findByRole('heading', { name: NAME, level: 1 })).toBeTruthy()
    expect(screen.getByText('Collect the signed order form')).toBeTruthy()
    const activity = screen.getByRole('list', { name: `Activity on ${NAME}` })
    expect(within(activity).getAllByRole('listitem').length).toBeGreaterThan(2)
    expect(screen.getByRole('list', { name: 'Contacts on this deal' })).toBeTruthy()
    expect(screen.getByText('D-1001')).toBeTruthy()
    expect(screen.getByRole('meter', { name: 'Days in the current stage' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('wins the deal at a final value, and reopens it', async () => {
    open('/deals/d-1001')
    await userEvent.click(await screen.findByRole('button', { name: 'Mark won' }))
    const dialog = await screen.findByRole('dialog', { name: `Mark ${NAME} won?` })
    expect(await audit()).toEqual([])
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark won' }))
    expect((await screen.findAllByText(`${NAME} won for $184,000`)).length).toBeGreaterThan(0)
    expect(await screen.findByText('Deal won')).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Reopen' }))
    expect(await screen.findByRole('button', { name: 'Mark won' })).toBeTruthy()
  })

  it('asks why before it marks the deal lost, and undoes it', async () => {
    open('/deals/d-1001')
    await userEvent.click(await screen.findByRole('button', { name: 'Mark lost' }))
    const dialog = await screen.findByRole('dialog', { name: `Mark ${NAME} lost?` })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark lost' }))
    expect(
      (await within(dialog).findAllByText('Choose why the deal was lost.')).length,
    ).toBeGreaterThan(0)
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Reason/ }))
    await userEvent.click((await screen.findAllByRole('option'))[0]!)
    // A Select's list hides the rest of the page from roles until it has closed.
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Mark lost' }))
    expect((await screen.findAllByText(`${NAME} marked lost`)).length).toBeGreaterThan(0)
    expect(await screen.findByText('Lost because')).toBeTruthy()
    const undo = await screen.findAllByRole('button', { name: 'Undo' })
    await userEvent.click(undo.at(-1)!)
    expect(await screen.findByRole('button', { name: 'Mark lost' })).toBeTruthy()
  })

  it('logs an activity, and refuses an empty one', async () => {
    open('/deals/d-1001')
    await userEvent.click(await screen.findByRole('button', { name: 'Log activity' }))
    expect((await screen.findAllByText('Write what happened first.')).length).toBeGreaterThan(0)
    await userEvent.fill(
      screen.getByRole('textbox', { name: /What happened/ }),
      'Sent the order form to Bastien.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    const activity = await screen.findByRole('list', { name: `Activity on ${NAME}` })
    expect(await within(activity).findByText('Sent the order form to Bastien.')).toBeTruthy()
  })

  it('offers a retry when the activity does not load', async () => {
    open('/deals/d-1002')
    expect(await screen.findByText('The activity didn’t load')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(
      await screen.findByRole('list', { name: 'Activity on Ostrander Mills: Fleet rollout' }),
    ).toBeTruthy()
  })

  it('deletes from its menu after a confirmation, and goes back to the pipeline', async () => {
    open('/deals/d-1001')
    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: `Delete ${NAME}?` })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'Pipeline', level: 1 })).toBeTruthy()
    expect((await screen.findAllByText(`${NAME} deleted`)).length).toBeGreaterThan(0)
  })

  it('says so when the address names no deal', async () => {
    open('/deals/d-0')
    expect(await screen.findByRole('heading', { name: 'This deal isn’t here' })).toBeTruthy()
  })
})
