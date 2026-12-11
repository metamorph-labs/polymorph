import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { NO_FILTERS } from '../logic/issues'
import { expectAccessible } from '../test/axe'
import { DATA, issueTitled, SLOW } from '../test/fixtures'
import { open, undoOf } from '../test/open'

const grid = () => screen.getByRole('grid', { name: 'Issues' })
const bodyRows = () => within(grid()).getAllByRole('row').slice(1)

describe('Issues', () => {
  it('draws a page of the list, newest change first, and is accessible', async () => {
    open('/issues')
    expect(screen.getByRole('heading', { name: 'Issues', level: 1 })).toBeTruthy()
    expect(bodyRows()).toHaveLength(25)
    expect(screen.getByText(`1 to 25 of ${DATA.issues.length}`)).toBeTruthy()
    await expectAccessible()
  })

  it('shows rows as loading on the first visit', async () => {
    open('/issues', { pace: SLOW })
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    await vi.waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull(), {
      timeout: 3000,
    })
    expect(bodyRows()).toHaveLength(25)
  })

  it('searches by what is typed', async () => {
    const issue = issueTitled('Intermittent 502')
    open('/issues')
    await userEvent.fill(
      screen.getByRole('searchbox', { name: 'Search issues' }),
      'Intermittent 502',
    )
    await vi.waitFor(() => expect(bodyRows()).toHaveLength(1))
    expect(within(grid()).getByRole('link', { name: issue.title })).toBeTruthy()
    expect(screen.getByText(`1 of ${DATA.issues.length} issues`)).toBeTruthy()
  })

  it('filters by a status chosen from the list', async () => {
    const count = DATA.issues.filter((issue) => issue.status === 'in-review').length
    open('/issues')
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    await userEvent.click(await screen.findByRole('option', { name: 'In review' }))
    expect(await screen.findByText(`${count} of ${DATA.issues.length} issues`)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByText(`1 to 25 of ${DATA.issues.length}`)).toBeTruthy()
  })

  it('says so when no issue matches, with the way out', async () => {
    open('/issues', { initial: { filters: { ...NO_FILTERS, query: 'zzzz no such thing' } } })
    expect(await screen.findByText('No issue matches these filters')).toBeTruthy()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Clear filters' }).at(-1) as HTMLElement,
    )
    await vi.waitFor(() => expect(bodyRows()).toHaveLength(25))
  })

  it('sorts by a column', async () => {
    open('/issues')
    await userEvent.click(within(grid()).getByRole('button', { name: 'Key' }))
    const first = () => bodyRows()[0]?.textContent ?? ''
    await vi.waitFor(() => expect(first()).toContain('API-'))
    const lowest = DATA.issues
      .map((issue) => issue.id)
      .toSorted((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0]
    expect(first()).toContain(lowest)
  })

  it('goes to the next page and back', async () => {
    open('/issues')
    const pages = screen.getByRole('navigation', { name: 'Pages of issues' })
    await userEvent.click(within(pages).getByRole('button', { name: 'Next page' }))
    expect(await screen.findByText(`26 to 50 of ${DATA.issues.length}`)).toBeTruthy()
    await userEvent.click(within(pages).getByRole('button', { name: 'Previous page' }))
    expect(await screen.findByText(`1 to 25 of ${DATA.issues.length}`)).toBeTruthy()
  })

  it('changes the status of every ticked issue, and undoes it', async () => {
    open('/issues')
    const [first, second] = bodyRows()
    await userEvent.click(within(first as HTMLElement).getByRole('checkbox'))
    await userEvent.click(within(second as HTMLElement).getByRole('checkbox'))
    expect(await screen.findByText('2 selected')).toBeTruthy()
    const bar = screen.getByText('2 selected').parentElement?.parentElement as HTMLElement
    await userEvent.click(within(bar).getByRole('button', { name: 'Status' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Cancelled' }))
    expect(await screen.findByText('2 issues moved to Cancelled')).toBeTruthy()
    await vi.waitFor(() =>
      expect(within(grid()).getAllByText('Cancelled').length).toBeGreaterThanOrEqual(2),
    )
    await userEvent.click(undoOf('2 issues moved to Cancelled'))
    expect(await screen.findByText('Undone: 2 issues moved to Cancelled')).toBeTruthy()
  })

  it('selects the focused row on X and opens the status list on S', async () => {
    open('/issues')
    const link = within(bodyRows()[0] as HTMLElement).getAllByRole('link')[0] as HTMLElement
    link.focus()
    await userEvent.keyboard('x')
    expect(await screen.findByText('1 selected')).toBeTruthy()
    await userEvent.keyboard('s')
    const palette = await screen.findByRole('dialog', { name: /^Move .* to$/ })
    await userEvent.click(await within(palette).findByRole('option', { name: /In review/ }))
    expect(await screen.findByText(/moved to In review$/)).toBeTruthy()
  })

  it('saves the filters as a view', async () => {
    open('/issues', { initial: { filters: { ...NO_FILTERS, priority: 'urgent' } } })
    await userEvent.click(screen.getByRole('button', { name: 'View' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Save as a view…' }))
    const dialog = await screen.findByRole('dialog', { name: 'Save these filters as a view' })
    // The dialog puts the cursor in the view's name, so typing goes there.
    const name = within(dialog).getByRole('textbox')
    await vi.waitFor(() => expect(document.activeElement).toBe(name))
    await userEvent.fill(name, 'Everything urgent')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save view' }))
    expect(await screen.findByRole('heading', { name: 'Everything urgent', level: 1 })).toBeTruthy()
    expect(
      within(screen.getByRole('navigation', { name: 'Cairn' })).getByRole('button', {
        name: 'Everything urgent',
      }),
    ).toBeTruthy()
  })

  it('asks before deleting, deletes, and brings the issue back on undo', async () => {
    open('/issues')
    const row = bodyRows()[0] as HTMLElement
    const title = within(row).getAllByRole('link')[0]?.textContent ?? ''
    await userEvent.click(within(row).getByRole('button', { name: /^Actions for/ }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete…' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete issue' }))
    expect(await screen.findByText('1 issue deleted')).toBeTruthy()
    await vi.waitFor(() => expect(within(grid()).queryByRole('link', { name: title })).toBeNull())
    await userEvent.click(undoOf('1 issue deleted'))
    expect(await within(grid()).findByRole('link', { name: title })).toBeTruthy()
  })
})
