import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { field } from '../test/find'
import { open } from '../test/open'
import { marta, withAccount } from '../test/fixtures'
import { APP, EDITOR, INVOICE, INVOICES } from '../words/app'

const words = INVOICES
const start = () => withAccount({ ...marta(), tour: 'finished' })

describe('Invoices', () => {
  it('draws the list with its filters, with no fault', async () => {
    const { container } = open('/app/invoices', { initial: start() })
    expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    const table = screen.getByRole('grid', { name: words.table })
    expect(within(table).getAllByRole('row').length).toBe(13)
    expect(await faults(container)).toEqual([])
  })

  it('filters by state, and the address follows', async () => {
    open('/app/invoices', { initial: start() })
    await userEvent.click(screen.getByRole('radio', { name: APP.status.overdue }))
    await vi.waitFor(() => expect(window.location.search).toBe('?status=overdue'))
    const table = screen.getByRole('grid', { name: words.table })
    const overdue = marta().invoices.filter(
      (invoice) => invoice.status === 'sent' && invoice.due < '2026-03-04',
    ).length
    await vi.waitFor(() => expect(within(table).getAllByRole('row').length).toBe(overdue + 1))
  })

  it('says so when a search finds nothing, and clears it', async () => {
    open('/app/invoices?q=zzzz', { initial: start() })
    expect(await screen.findByRole('heading', { name: words.empty.filtered.title })).toBeTruthy()
    await userEvent.click(screen.getAllByRole('button', { name: words.clear })[0]!)
    await vi.waitFor(() =>
      expect(screen.queryByRole('heading', { name: words.empty.filtered.title })).toBeNull(),
    )
  })

  it('marks several sent invoices as paid at once', async () => {
    open('/app/invoices?status=open', { initial: start() })
    const table = screen.getByRole('grid', { name: words.table })
    const boxes = within(table).getAllByRole('checkbox')
    await userEvent.click(boxes[1]!)
    await userEvent.click(boxes[2]!)
    await userEvent.click(await screen.findByRole('button', { name: words.bulk.paid }))
    expect(await screen.findByText(words.bulk.paidDone(2))).toBeTruthy()
  })

  it('writes a new invoice from the top bar and opens it', async () => {
    open('/app/invoices', { initial: start() })
    await userEvent.click(screen.getByRole('button', { name: APP.topbar.newInvoice }))
    const form = await screen.findByRole('dialog', { name: EDITOR.new })
    await userEvent.click(within(form).getByRole('button', { name: EDITOR.save }))
    expect((await within(form).findAllByText(EDITOR.client.missing)).length).toBeGreaterThan(0)
    const client = within(form).getByRole('combobox', { name: new RegExp(EDITOR.client.label) })
    await userEvent.fill(client, 'Harbour Books')
    await userEvent.keyboard('{Tab}')
    await userEvent.fill(within(form).getByRole('textbox', { name: /description/i }), 'Six bowls')
    await userEvent.fill(field(EDITOR.lines.rate, form), '240')
    await userEvent.keyboard('{Tab}')
    await userEvent.click(within(form).getByRole('button', { name: EDITOR.save }))
    expect(await screen.findByRole('heading', { level: 1, name: /^Invoice 2026-/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: INVOICE.actions.send })).toBeTruthy()
  })
})
