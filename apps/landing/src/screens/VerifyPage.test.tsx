import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { NOW, fresh, seed } from '../test/fixtures'
import { ENTRY } from '../words/entry'

const words = ENTRY.verify

function waiting() {
  const account = fresh({ verified: false })
  return {
    accounts: [...seed().accounts, account],
    pending: { purpose: 'verify' as const, accountId: account.id, code: '482913', sentAt: NOW },
  }
}

describe('Confirm the code', () => {
  it('shows the code it would have sent, with no fault', async () => {
    const { container } = open('/verify', { initial: waiting() })
    expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    expect(screen.getByText(words.demo.body('482 913'))).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('refuses a wrong code and says why', async () => {
    open('/verify', { initial: waiting() })
    await userEvent.click(screen.getAllByRole('textbox')[0]!)
    await userEvent.keyboard('111111')
    expect(await screen.findByText(words.wrong)).toBeTruthy()
  })

  it('sends a new code', async () => {
    open('/verify', { initial: waiting() })
    await userEvent.click(screen.getByRole('button', { name: words.resend }))
    expect(await screen.findByText(words.demo.body('550 000'))).toBeTruthy()
  })

  it('leads back to sign up when no code is waiting', async () => {
    open('/verify')
    expect(await screen.findByRole('heading', { level: 1, name: ENTRY.signUp.title })).toBeTruthy()
  })
})
