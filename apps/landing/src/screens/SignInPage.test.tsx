import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { field } from '../test/find'
import { open } from '../test/open'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../data/seed'
import { APP, DASHBOARD } from '../words/app'
import { ENTRY } from '../words/entry'

const words = ENTRY.signIn

describe('Sign in', () => {
  it('draws the form with no fault', async () => {
    const { container } = open('/sign-in')
    expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('does not say which of the two was wrong', async () => {
    open('/sign-in')
    await userEvent.fill(
      screen.getByRole('textbox', { name: words.fields.email.label }),
      DEMO_EMAIL,
    )
    await userEvent.fill(field(words.fields.password.label), 'not-the-password')
    await userEvent.click(screen.getByRole('button', { name: words.submit }))
    expect(await screen.findByText(words.wrong.title)).toBeTruthy()
  })

  it('signs in with the right password and lands on the dashboard', async () => {
    open('/sign-in')
    await userEvent.fill(
      screen.getByRole('textbox', { name: words.fields.email.label }),
      DEMO_EMAIL,
    )
    await userEvent.fill(field(words.fields.password.label), DEMO_PASSWORD)
    await userEvent.click(screen.getByRole('button', { name: words.submit }))
    // The account has not taken the tour, so the dashboard opens with it.
    expect(
      await screen.findByText(DASHBOARD.tour.steps[0]!.title, undefined, { timeout: 3000 }),
    ).toBeTruthy()
  })

  it('lands on the page that was asked for before signing in', async () => {
    open('/app/clients')
    expect(await screen.findByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: words.demo.action }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Clients' }, { timeout: 3000 }),
    ).toBeTruthy()
  })

  it('signs out from the account menu and in again', async () => {
    open('/app/invoices', { signedIn: true })
    await userEvent.click(screen.getByRole('button', { name: APP.topbar.menu('Marta Osei') }))
    await userEvent.click(await screen.findByRole('menuitem', { name: APP.topbar.signOut }))
    expect(await screen.findByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: words.demo.action }))
    // The account has not taken the tour, so the dashboard opens with it.
    expect(
      await screen.findByText(DASHBOARD.tour.steps[0]!.title, undefined, { timeout: 3000 }),
    ).toBeTruthy()
  })
})
