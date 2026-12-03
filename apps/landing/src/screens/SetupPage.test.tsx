import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { field } from '../test/find'
import { open } from '../test/open'
import { fresh, withAccount } from '../test/fixtures'
import { APP, CHECKOUT, DASHBOARD, SETUP } from '../words/app'

const words = SETUP
const next = () => userEvent.click(screen.getByRole('button', { name: words.next }))

describe('Setup', () => {
  it('draws the first step with no fault', async () => {
    const { container } = open('/app/setup', { initial: withAccount(fresh()) })
    expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: words.you.name.label })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('does not go on while a needed field is empty', async () => {
    open('/app/setup', { initial: withAccount(fresh()) })
    await next()
    expect(await screen.findByText(words.you.role.missing)).toBeTruthy()
  })

  it('saves a step, leaves, and resumes where it stopped', async () => {
    open('/app/setup', { initial: withAccount(fresh()) })
    await userEvent.fill(screen.getByRole('textbox', { name: words.you.role.label }), 'Ceramicist')
    await next()
    expect(await screen.findByRole('textbox', { name: words.business.name.label })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: words.later }))
    expect(await screen.findByText(APP.resume.text(1, words.steps.length))).toBeTruthy()
    await userEvent.click(screen.getAllByRole('link', { name: APP.resume.action })[0]!)
    expect(await screen.findByRole('textbox', { name: words.business.name.label })).toBeTruthy()
  })

  it('goes through all five steps to the dashboard on the free plan', async () => {
    open('/app/setup', { initial: withAccount(fresh()) })
    await userEvent.fill(screen.getByRole('textbox', { name: words.you.role.label }), 'Ceramicist')
    await next()
    await userEvent.fill(
      await screen.findByRole('textbox', { name: words.business.name.label }),
      'Carvalho Ceramics',
    )
    await next()
    await userEvent.fill(
      await screen.findByRole('textbox', { name: words.invoice.client.label }),
      'Harbour Books',
    )
    await userEvent.fill(
      screen.getByRole('textbox', { name: words.invoice.work.label }),
      'Six bowls',
    )
    await userEvent.fill(field(words.invoice.amount.label), '240')
    await next()
    const emails = await vi.waitFor(() => field(words.team.emails.label))
    await userEvent.fill(emails, 'accounts@harbour.example')
    await userEvent.keyboard('{Enter}')
    await next()
    expect(await screen.findByRole('heading', { name: words.plan.title })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: words.finish }))
    // The dashboard opens with its tour, which is skipped here.
    await userEvent.click(
      await screen.findByRole('button', { name: DASHBOARD.tour.messages.close }, { timeout: 3000 }),
    )
    expect(await screen.findByRole('heading', { level: 1, name: /Ines/ })).toBeTruthy()
    expect(await screen.findByText(DASHBOARD.tasks.progress(2, 5))).toBeTruthy()
  })

  it('starts a paid plan through the checkout that takes no card', async () => {
    const account = fresh({
      role: 'Ceramicist',
      setup: { step: 4, finished: false, pendingPlan: null },
    })
    account.business.name = 'Carvalho Ceramics'
    open('/app/setup', { initial: withAccount(account) })
    await userEvent.click(await screen.findByText(/^Solo, /))
    await userEvent.click(screen.getByRole('button', { name: words.finish }))
    const dialog = await screen.findByRole('dialog', { name: CHECKOUT.title('Solo') })
    expect(within(dialog).getByText(CHECKOUT.noCard.title)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: CHECKOUT.start('Solo') }))
    expect(await within(dialog).findByText(CHECKOUT.agreeMissing)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('checkbox', { name: CHECKOUT.agree }))
    await userEvent.click(within(dialog).getByRole('button', { name: CHECKOUT.start('Solo') }))
    expect(
      await screen.findByRole('heading', { level: 1, name: /Ines/ }, { timeout: 3000 }),
    ).toBeTruthy()
    expect(await screen.findByText(DASHBOARD.allowance.unlimited('Solo'))).toBeTruthy()
  })
})
