import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { field } from '../test/find'
import { open } from '../test/open'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../data/seed'
import { NEW_PASSWORD, NOW, fresh, marta, withAccount } from '../test/fixtures'
import { THEMES } from '../theme'
import { ACCOUNT, CHECKOUT } from '../words/app'
import { ENTRY } from '../words/entry'
import { HOME } from '../words/site'
import { invoicesCsv } from './AccountPage'

const words = ACCOUNT
const start = () => withAccount({ ...marta(), tour: 'finished' })

describe('Account', () => {
  it('draws each section with no fault', async () => {
    for (const section of ['', '/security', '/plan', '/appearance', '/data']) {
      const { container, unmount } = open(`/app/account${section}`, { initial: start() })
      expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
      expect(await faults(container)).toEqual([])
      unmount()
    }
  })

  it('renames the person in place', async () => {
    open('/app/account', { initial: start() })
    await userEvent.click(
      screen.getByRole('button', { name: words.profile.edit.edit(words.profile.name.label) }),
    )
    const field = await screen.findByRole('textbox', { name: words.profile.name.label })
    await userEvent.fill(field, 'Marta Osei-Lind')
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText(words.profile.saved)).toBeTruthy()
    expect(screen.getAllByText('Marta Osei-Lind').length).toBeGreaterThan(0)
  })

  it('changes the password only when the current one is right', async () => {
    open('/app/account/security', { initial: start() })
    const current = field(words.security.current.label)
    await userEvent.fill(current, 'wrong-password-1')
    await userEvent.fill(field(words.security.next), NEW_PASSWORD)
    await userEvent.click(screen.getByRole('button', { name: words.security.change }))
    expect(await screen.findByText(words.security.current.wrong)).toBeTruthy()
    await userEvent.fill(current, DEMO_PASSWORD)
    await userEvent.click(screen.getByRole('button', { name: words.security.change }))
    expect(await screen.findByText(words.security.changed)).toBeTruthy()
  })

  it('lists receipts, moves up through the checkout and down after a confirmation', async () => {
    open('/app/account/plan', { initial: start() })
    expect(screen.getByRole('heading', { name: words.plan.on('Solo') })).toBeTruthy()
    const receipts = screen.getByRole('table', { name: words.plan.receipts.caption })
    expect(within(receipts).getAllByRole('row').length).toBeGreaterThan(2)
    await userEvent.click(screen.getByRole('button', { name: words.plan.upgrade('Studio') }))
    const dialog = await screen.findByRole('dialog', { name: CHECKOUT.title('Studio') })
    await userEvent.click(within(dialog).getByRole('checkbox', { name: CHECKOUT.agree }))
    await userEvent.click(within(dialog).getByRole('button', { name: CHECKOUT.start('Studio') }))
    expect(
      await screen.findByRole('heading', { name: words.plan.on('Studio') }, { timeout: 3000 }),
    ).toBeTruthy()
    await userEvent.click(
      await screen.findByRole('button', { name: words.plan.downgrade('Starter') }),
    )
    const confirm = await screen.findByRole('dialog', { name: words.plan.down.title('Starter') })
    await userEvent.click(within(confirm).getByRole('button', { name: words.plan.down.confirm }))
    expect(await screen.findByRole('heading', { name: words.plan.on('Starter') })).toBeTruthy()
  })

  it('offers each design system the build compiled, and sets the density', async () => {
    open('/app/account/appearance', { initial: start() })
    await userEvent.click(screen.getByRole('combobox', { name: words.appearance.system.label }))
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual(
      expect.arrayContaining(THEMES.map((theme) => theme.label)),
    )
    await userEvent.keyboard('{Escape}')
    await userEvent.click(
      await screen.findByRole('radio', { name: words.appearance.densities.compact }),
    )
    await vi.waitFor(() => {
      const kept = JSON.parse(window.localStorage.getItem('polymorph.landing.v1') ?? '{}')
      expect(kept.accounts.at(-1).preferences.density).toBe('compact')
    })
    await userEvent.click(screen.getByRole('radio', { name: words.appearance.densities.system }))
  })

  it('deletes the account only after its address is typed', async () => {
    open('/app/account/data', { initial: start() })
    await userEvent.click(screen.getByRole('button', { name: words.data.delete.action }))
    const dialog = await screen.findByRole('alertdialog')
    const confirm = within(dialog).getByRole('button', { name: words.data.delete.confirm })
    expect(
      confirm.hasAttribute('disabled') || confirm.getAttribute('aria-disabled') === 'true',
    ).toBe(true)
    await userEvent.fill(within(dialog).getByRole('textbox'), DEMO_EMAIL)
    await userEvent.click(confirm)
    expect(await screen.findByRole('heading', { level: 1, name: HOME.title })).toBeTruthy()
    expect(await screen.findByText(words.data.delete.done)).toBeTruthy()
  })

  it('offers a provider account a password to add', () => {
    open('/app/account/security', {
      initial: withAccount(fresh({ secret: null, provider: 'google' })),
    })
    expect(screen.getByText(words.security.provider.title)).toBeTruthy()
    expect(screen.getByRole('button', { name: words.security.add })).toBeTruthy()
    expect(ENTRY.password.show.length).toBeGreaterThan(0)
  })
})

describe('invoicesCsv', () => {
  it('writes a heading and one row an invoice', () => {
    const account = marta()
    const lines = invoicesCsv(account, NOW.slice(0, 10)).split('\n')
    expect(lines[0]).toBe('number,client,issued,due,status,total')
    expect(lines.length).toBe(account.invoices.length + 1)
  })
})
