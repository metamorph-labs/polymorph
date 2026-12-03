import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Alert rules', () => {
  it('reads each rule against the metrics and passes axe', async () => {
    open('/alerts')
    const table = await screen.findByRole('table', { name: 'Alert rules' })
    const row = within(table)
      .getByRole('link', { name: 'Rates error rate' })
      .closest('tr') as HTMLElement
    expect(within(row).getByText('Firing')).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('switches a rule off, which stops it firing', async () => {
    open('/alerts')
    await userEvent.click(await screen.findByRole('switch', { name: 'Rates error rate is on' }))
    const row = screen.getByRole('link', { name: 'Rates error rate' }).closest('tr') as HTMLElement
    await vi.waitFor(() => expect(within(row).getByText('Off')).toBeTruthy())
  })

  it('deletes a rule after asking, and puts it back on undo', async () => {
    open('/alerts')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Actions for Rates error rate' }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Rates error rate?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete rule' }))
    await vi.waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Rates error rate' })).toBeNull(),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('link', { name: 'Rates error rate' })).toBeTruthy()
  })

  it('refuses a rule with no name or service, then creates one', async () => {
    open('/alerts/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Create rule' }))
    expect(await screen.findByText('The rule cannot be saved yet')).toBeTruthy()
    await userEvent.fill(await screen.findByRole('textbox', { name: /Name/ }), 'Billing latency')
    await userEvent.click(await screen.findByRole('combobox', { name: /Service/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'billing' }))
    expect(await screen.findByText(/It would be/)).toBeTruthy()
    expect(await audit()).toEqual([])
    await userEvent.click(await screen.findByRole('button', { name: 'Create rule' }))
    expect(await screen.findByRole('link', { name: 'Billing latency' })).toBeTruthy()
  })

  it('edits a rule that is held', async () => {
    open('/alerts/r-1')
    expect(await screen.findByRole('heading', { name: 'Edit Rates error rate' })).toBeTruthy()
    const name = screen.getByRole('textbox', { name: /Name/ })
    await userEvent.fill(name, 'Rates errors')
    await userEvent.click(await screen.findByRole('button', { name: 'Save rule' }))
    expect(await screen.findByRole('link', { name: 'Rates errors' })).toBeTruthy()
  })
})
