import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { field } from '../test/find'
import { open } from '../test/open'
import { DEMO_EMAIL } from '../data/seed'
import { NEW_PASSWORD } from '../test/fixtures'
import { DASHBOARD } from '../words/app'
import { ENTRY } from '../words/entry'

const words = ENTRY.reset

describe('Reset a password', () => {
  it('draws the first step with no fault', async () => {
    const { container } = open('/reset')
    expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('says so when no account uses the address', async () => {
    open('/reset')
    await userEvent.fill(
      screen.getByRole('textbox', { name: words.email.label }),
      'nobody@example.com',
    )
    await userEvent.click(screen.getByRole('button', { name: words.send }))
    expect(await screen.findByText(words.email.unknown)).toBeTruthy()
  })

  it('takes the code and a new password, and signs in', async () => {
    const { container } = open('/reset')
    await userEvent.fill(screen.getByRole('textbox', { name: words.email.label }), DEMO_EMAIL)
    await userEvent.click(screen.getByRole('button', { name: words.send }))
    expect(
      await screen.findByRole('heading', { level: 1, name: words.step2.title }, { timeout: 3000 }),
    ).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getAllByRole('textbox')[0]!)
    await userEvent.keyboard('550000')
    await userEvent.fill(field(words.newPassword), NEW_PASSWORD)
    await userEvent.click(screen.getByRole('button', { name: words.submit }))
    // The account has not taken the tour, so the dashboard opens with it.
    expect(
      await screen.findByText(DASHBOARD.tour.steps[0]!.title, undefined, { timeout: 3000 }),
    ).toBeTruthy()
  })
})
