import { screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { Filter, Label } from '../data/types'
import { conversation } from '../test/make'
import { open } from '../test/open'

/**
 * The serious and critical faults axe finds in what a test drew. Contrast is left to the theme's
 * law (`packages/theme/src/laws.test.ts`), which measures every pairing in both modes.
 */
async function faults(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    resultTypes: ['violations'],
    rules: { 'color-contrast': { enabled: false } },
  })
  return result.violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id }) => id)
}

const LABELS: Label[] = [
  { id: 'finance', name: 'Finance', tone: 'success' },
  { id: 'travel', name: 'Travel', tone: 'info' },
]

/** Finance is on two conversations and one in the trash, which is not counted. */
const MAIL = [
  conversation('c1', { labels: ['finance'] }),
  conversation('c2', { labels: ['finance', 'travel'] }),
  conversation('c3', { labels: ['finance'], place: 'trash' }),
]

const PAYROLL: Filter = {
  id: 'f1',
  name: 'Payroll',
  field: 'from',
  contains: 'payroll',
  action: 'label',
  labelId: 'finance',
  enabled: true,
}

const openLabels = (labels: Label[] = LABELS) =>
  open('/settings/labels', { initial: { labels, conversations: MAIL, filters: [PAYROLL] } })

const table = () => screen.getByRole('table', { name: 'Your labels' })

const row = (name: string) => within(table()).getByRole('row', { name: new RegExp(`^${name}`) })

/** The label names the table shows, in its order. */
const names = () =>
  within(table())
    .getAllByRole('row')
    .slice(1)
    .map((each) => within(each).getAllByRole('cell')[0]?.textContent)

const menu = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Manage the ${name} label` }))
}

describe('Label settings', () => {
  it('lists each label with how many conversations carry it', () => {
    openLabels()
    expect(names()).toEqual(['Finance', 'Travel'])
    expect(within(row('Finance')).getByText('2')).toBeTruthy()
    expect(within(row('Travel')).getByText('1')).toBeTruthy()
  })

  it('makes a new label, which the navigation lists too', async () => {
    openLabels()
    await userEvent.click(screen.getByRole('button', { name: 'New label' }))
    const dialog = await screen.findByRole('dialog', { name: 'New label' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Receipts')
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Colour' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Amber' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create label' }))
    expect(await screen.findByText('Label Receipts created')).toBeTruthy()
    await vi.waitFor(() => expect(names()).toEqual(['Finance', 'Travel', 'Receipts']))
    expect(screen.getByRole('link', { name: 'Receipts' })).toBeTruthy()
  })

  it('refuses a name another label has, as it is typed', async () => {
    openLabels()
    await userEvent.click(screen.getByRole('button', { name: 'New label' }))
    const dialog = await screen.findByRole('dialog', { name: 'New label' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'finance ')
    expect(within(dialog).getByText('You already have a label called Finance.')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create label' }))
    expect(screen.getByRole('dialog', { name: 'New label' })).toBeTruthy()
    expect(within(dialog).getByText('You already have a label called Finance.')).toBeTruthy()
  })

  it('refuses an empty name, and puts the cursor in the field', async () => {
    openLabels()
    await userEvent.click(screen.getByRole('button', { name: 'New label' }))
    const dialog = await screen.findByRole('dialog', { name: 'New label' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create label' }))
    expect(within(dialog).getByText('Give the label a name.')).toBeTruthy()
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(within(dialog).getByRole('textbox', { name: 'Name' })),
    )
  })

  it('renames a label from its menu', async () => {
    openLabels()
    await menu('Travel')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename Travel' })
    const field = within(dialog).getByRole('textbox', { name: 'Name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Trips')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save name' }))
    expect(await screen.findByText('Renamed to Trips')).toBeTruthy()
    await vi.waitFor(() => expect(names()).toEqual(['Finance', 'Trips']))
  })

  it('recolours a label from its menu, and the menu marks its colour', async () => {
    openLabels()
    await menu('Travel')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Colour' }))
    const blue = await screen.findByRole('menuitemcheckbox', { name: 'Blue' })
    expect(blue.getAttribute('aria-checked')).toBe('true')
    await userEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Red' }))
    expect(await screen.findByText('Travel is red now')).toBeTruthy()
  })

  it('deletes a label after saying what it takes with it', async () => {
    openLabels()
    await menu('Finance')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete label' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete the Finance label?' })
    expect(
      within(dialog).getByText(
        '2 conversations lose the label. The mail itself stays where it is. The filter that applies it is deleted too.',
      ),
    ).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete label' }))
    expect(await screen.findByText('Label Finance deleted')).toBeTruthy()
    await vi.waitFor(() => expect(names()).toEqual(['Travel']))
  })

  it('keeps the label when the person says so, and gives focus back to its menu', async () => {
    openLabels()
    await menu('Finance')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete label' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete the Finance label?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep it' }))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Manage the Finance label' }),
      ),
    )
    expect(names()).toEqual(['Finance', 'Travel'])
  })

  it('offers to make the first label when there are none', () => {
    openLabels([])
    expect(screen.getByRole('heading', { name: 'No labels yet' })).toBeTruthy()
    expect(screen.queryByRole('table', { name: 'Your labels' })).toBeNull()
    expect(screen.getByRole('button', { name: 'New label' })).toBeTruthy()
  })

  it('has no serious accessibility faults', async () => {
    const { container } = openLabels()
    expect(await faults(container)).toEqual([])
  })
})
