import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { marta, withAccount } from '../test/fixtures'
import { APP, INVOICE, INVOICES } from '../words/app'

const words = INVOICE
const account = () => ({ ...marta(), tour: 'finished' as const })
const first = (status: 'draft' | 'sent' | 'paid') =>
  account().invoices.find((invoice) => invoice.status === status)!

describe('One invoice', () => {
  it('draws the lines, the details and the history, with no fault', async () => {
    const invoice = first('sent')
    const { container } = open(`/app/invoices/${invoice.id}`, { initial: withAccount(account()) })
    expect(
      screen.getByRole('heading', { level: 1, name: words.title(invoice.number) }),
    ).toBeTruthy()
    expect(screen.getByRole('table', { name: words.lines.caption })).toBeTruthy()
    expect(screen.getByRole('list', { name: words.history.label })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('marks a sent invoice as paid, and back', async () => {
    const invoice = first('sent')
    open(`/app/invoices/${invoice.id}`, { initial: withAccount(account()) })
    await userEvent.click(screen.getByRole('button', { name: words.actions.paid }))
    expect(await screen.findByText(words.toasts.paid)).toBeTruthy()
    expect(screen.queryByRole('button', { name: words.actions.paid })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: words.actions.more }))
    await userEvent.click(await screen.findByRole('menuitem', { name: words.actions.reopen }))
    expect(await screen.findByRole('button', { name: words.actions.paid })).toBeTruthy()
  })

  it('sends a draft with the S key', async () => {
    const invoice = first('draft')
    open(`/app/invoices/${invoice.id}`, { initial: withAccount(account()) })
    await userEvent.keyboard('s')
    expect(await screen.findByRole('button', { name: words.actions.paid })).toBeTruthy()
  })

  it('deletes a draft after a confirmation, and puts it back on undo', async () => {
    const invoice = first('draft')
    open(`/app/invoices/${invoice.id}`, { initial: withAccount(account()) })
    await userEvent.click(screen.getByRole('button', { name: words.actions.more }))
    await userEvent.click(await screen.findByRole('menuitem', { name: words.actions.delete }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: words.delete.confirm }))
    expect(await screen.findByRole('heading', { level: 1, name: INVOICES.title })).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: INVOICES.undo }))
    await userEvent.fill(
      screen.getByRole('searchbox', { name: INVOICES.search.label }),
      invoice.number,
    )
    expect(await screen.findByText(INVOICES.count(1, account().invoices.length))).toBeTruthy()
  })

  it('says so when the address names no invoice', async () => {
    open('/app/invoices/nothing', { initial: withAccount(account()) })
    expect(screen.getAllByText(APP.missing.title).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: APP.missing.action })).toBeTruthy()
  })
})
