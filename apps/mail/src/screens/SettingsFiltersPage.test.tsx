import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { Filter, Label, Party } from '../data/types'
import { navigate, paths } from '../router'
import { conversation, message } from '../test/make'
import { faults } from '../test/axe'
import { open } from '../test/open'

const LABELS: Label[] = [{ id: 'finance', name: 'Finance', tone: 'success' }]

const PAYROLL: Filter = {
  id: 'f1',
  name: 'Payroll',
  field: 'from',
  contains: 'payroll',
  action: 'label',
  labelId: 'finance',
  enabled: true,
}

const NEWSLETTERS: Filter = {
  id: 'f2',
  name: 'Newsletters',
  field: 'subject',
  contains: 'weekly',
  action: 'archive',
  enabled: false,
}

const PAYROLL_DESK: Party = { name: 'Payroll', email: 'payroll@haldenrowe.example' }

/** Payroll wrote one conversation in the inbox and one already archived. Ida wrote another. */
const MAIL = [
  conversation('c1', {
    subject: 'March payslip',
    messages: [message('c1-1', { from: PAYROLL_DESK })],
  }),
  conversation('c2', { subject: 'Site drawings' }),
  conversation('c3', {
    subject: 'February payslip',
    place: 'archive',
    messages: [message('c3-1', { from: PAYROLL_DESK })],
  }),
]

const openFilters = (filters: Filter[] = [PAYROLL, NEWSLETTERS]) =>
  open('/settings/filters', { initial: { labels: LABELS, filters, conversations: MAIL } })

const table = () => screen.getByRole('grid', { name: 'Your filters' })

const row = (name: string) => within(table()).getByRole('row', { name: new RegExp(`^${name}`) })

/**
 * The filter names the table shows, in its order. A browser names a grid's `<td>` a gridcell, and
 * testing-library names it a cell, because it reads the role without the table's own.
 */
const names = () =>
  within(table())
    .getAllByRole('row')
    .slice(1)
    .map((each) => within(each).getAllByRole('cell')[0]?.textContent)

/** How many conversations the labels page says carry Finance. */
async function financeCount(): Promise<string | null | undefined> {
  navigate(paths.settings('labels'))
  const labels = await screen.findByRole('grid', { name: 'Your labels' })
  const finance = within(labels).getByRole('row', { name: /^Finance/ })
  return within(finance).getAllByRole('cell')[1]?.textContent
}

describe('Filter settings', () => {
  it('writes each filter as what it looks for and what it does', () => {
    openFilters()
    expect(names()).toEqual(['Payroll', 'Newsletters'])
    expect(within(row('Payroll')).getByText('From contains “payroll”')).toBeTruthy()
    expect(within(row('Payroll')).getByText('Label Finance')).toBeTruthy()
    expect(within(row('Newsletters')).getByText('Subject contains “weekly”')).toBeTruthy()
    expect(within(row('Newsletters')).getByText('Archive')).toBeTruthy()
  })

  it('shows whether each filter is on, and switches it in its row', async () => {
    openFilters()
    expect(screen.getByRole('switch', { name: 'Use Payroll' }).getAttribute('aria-checked')).toBe(
      'true',
    )
    const newsletters = screen.getByRole('switch', { name: 'Use Newsletters' })
    expect(newsletters.getAttribute('aria-checked')).toBe('false')
    await userEvent.click(newsletters)
    expect(await screen.findByText('Newsletters is on')).toBeTruthy()
    expect(
      screen.getByRole('switch', { name: 'Use Newsletters' }).getAttribute('aria-checked'),
    ).toBe('true')
  })

  it('makes a new filter in a drawer', async () => {
    openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'New filter' }))
    const drawer = await screen.findByRole('dialog', { name: 'New filter' })
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Name' }), 'Receipts')
    await userEvent.click(within(drawer).getByRole('combobox', { name: 'Look in' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Subject' }))
    // A Select's list hides the rest of the page from roles until it has closed.
    await userEvent.type(
      await within(drawer).findByRole('textbox', { name: 'Contains' }),
      'receipt',
    )
    await userEvent.click(within(drawer).getByRole('combobox', { name: 'Label' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Finance' }))
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Create filter' }))
    expect(await screen.findByText('Filter Receipts created')).toBeTruthy()
    // The page behind the drawer is hidden from roles until the drawer has closed.
    await vi.waitFor(() => expect(names()).toEqual(['Payroll', 'Newsletters', 'Receipts']))
    expect(within(row('Receipts')).getByText('Subject contains “receipt”')).toBeTruthy()
    expect(within(row('Receipts')).getByText('Label Finance')).toBeTruthy()
  })

  it('refuses a filter with no name, nothing to look for or no label', async () => {
    openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'New filter' }))
    const drawer = await screen.findByRole('dialog', { name: 'New filter' })
    await userEvent.click(within(drawer).getByRole('button', { name: 'Create filter' }))
    expect(within(drawer).getByText('Give the filter a name.')).toBeTruthy()
    expect(within(drawer).getByText('Say what the message should contain.')).toBeTruthy()
    expect(within(drawer).getByText('Choose the label to apply.')).toBeTruthy()
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(within(drawer).getByRole('textbox', { name: 'Name' })),
    )
    expect(screen.getByRole('dialog', { name: 'New filter' })).toBeTruthy()
  })

  it('asks for a label only when the filter applies one', async () => {
    openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'New filter' }))
    const drawer = await screen.findByRole('dialog', { name: 'New filter' })
    expect(within(drawer).getByRole('combobox', { name: 'Label' })).toBeTruthy()
    await userEvent.click(within(drawer).getByRole('combobox', { name: 'Then' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Star it' }))
    // A Select's list hides the rest of the page from roles until it has closed.
    expect(await within(drawer).findByRole('combobox', { name: 'Then' })).toBeTruthy()
    expect(within(drawer).queryByRole('combobox', { name: 'Label' })).toBeNull()
  })

  it('edits a filter in the same drawer', async () => {
    openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Edit Payroll' }))
    const drawer = await screen.findByRole('dialog', { name: 'Edit Payroll' })
    const contains = within(drawer).getByRole('textbox', { name: 'Contains' })
    await userEvent.clear(contains)
    await userEvent.type(contains, 'salary')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save filter' }))
    expect(await screen.findByText('Filter Payroll saved')).toBeTruthy()
    // The page behind the drawer is hidden from roles until the drawer has closed.
    await vi.waitFor(() =>
      expect(within(row('Payroll')).getByText('From contains “salary”')).toBeTruthy(),
    )
  })

  it('deletes a filter after asking', async () => {
    openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Delete Payroll' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Payroll?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete filter' }))
    expect(await screen.findByText('Filter Payroll deleted')).toBeTruthy()
    await vi.waitFor(() => expect(names()).toEqual(['Newsletters']))
  })

  it('keeps a filter when the person says so, and gives focus back', async () => {
    openFilters()
    const remove = screen.getByRole('button', { name: 'Delete Payroll' })
    // Opened from the keyboard. WebKit leaves a pressed button unfocused, so a dialog a pointer
    // opened has no button to give focus back to.
    remove.focus()
    await userEvent.keyboard('{Enter}')
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Payroll?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep it' }))
    await vi.waitFor(() => expect(document.activeElement).toBe(remove))
    expect(names()).toEqual(['Payroll', 'Newsletters'])
  })

  it('runs the filters on the inbox and says how many conversations changed', async () => {
    openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Run on the inbox now' }))
    expect(await screen.findByText('1 conversation in the inbox sorted')).toBeTruthy()
    // The archived payslip is left as it was: only the inbox is sorted.
    expect(await financeCount()).toBe('1')
  })

  it('puts the inbox back when the run is undone', async () => {
    openFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Run on the inbox now' }))
    await screen.findByText('1 conversation in the inbox sorted')
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('The inbox is as it was')).toBeTruthy()
    expect(await financeCount()).toBe('0')
  })

  it('says so when no conversation in the inbox matches', async () => {
    openFilters([NEWSLETTERS])
    await userEvent.click(screen.getByRole('button', { name: 'Run on the inbox now' }))
    expect(await screen.findByText('No conversation in the inbox matched a filter')).toBeTruthy()
  })

  it('writes a label by its name after it is renamed', async () => {
    open('/settings/labels', {
      initial: { labels: LABELS, filters: [PAYROLL], conversations: MAIL },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Manage the Finance label' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename Finance' })
    const field = within(dialog).getByRole('textbox', { name: 'Name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Money')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save name' }))
    await screen.findByText('Renamed to Money')
    navigate(paths.settings('filters'))
    await screen.findByRole('grid', { name: 'Your filters' })
    expect(within(row('Payroll')).getByText('Label Money')).toBeTruthy()
  })

  it('offers to make the first filter when there are none, and nothing to run', () => {
    openFilters([])
    expect(screen.getByRole('heading', { name: 'No filters yet' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'New filter' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Run on the inbox now' })).toBeNull()
  })

  it('has no serious accessibility faults', async () => {
    const { container } = openFilters()
    expect(await faults(container)).toEqual([])
  })
})
