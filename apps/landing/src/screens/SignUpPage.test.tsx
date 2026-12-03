import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { field } from '../test/find'
import { open } from '../test/open'
import { DEMO_EMAIL } from '../data/seed'
import { NEW_EMAIL, NEW_PASSWORD, seed } from '../test/fixtures'
import { SETUP } from '../words/app'
import { ENTRY } from '../words/entry'
import { signUpFaults } from './SignUpPage'

const words = ENTRY.signUp

async function fill(email = NEW_EMAIL, password = NEW_PASSWORD) {
  await userEvent.fill(
    screen.getByRole('textbox', { name: words.fields.name.label }),
    'Ines Carvalho',
  )
  await userEvent.fill(screen.getByRole('textbox', { name: words.fields.email.label }), email)
  await userEvent.fill(field(words.fields.password.label), password)
}

describe('Sign up', () => {
  it('draws the form with no fault', async () => {
    const { container } = open('/sign-up')
    expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('says how strong the password is, and shows it on request', async () => {
    open('/sign-up')
    const password = field(words.fields.password.label)
    await userEvent.fill(password, 'abc')
    expect(
      await screen.findByText(ENTRY.password.strength.says(ENTRY.password.strength.levels[1])),
    ).toBeTruthy()
    await userEvent.fill(password, NEW_PASSWORD)
    expect(
      await screen.findByText(ENTRY.password.strength.says(ENTRY.password.strength.levels[4])),
    ).toBeTruthy()
    expect(password.getAttribute('type')).toBe('password')
    await userEvent.click(screen.getByRole('button', { name: ENTRY.password.show }))
    expect(password.getAttribute('type')).toBe('text')
  })

  it('lists every fault of an empty form, with no fault of its own', async () => {
    const { container } = open('/sign-up')
    await userEvent.click(screen.getByRole('button', { name: words.submit }))
    expect(await screen.findByRole('link', { name: words.fields.name.missing })).toBeTruthy()
    expect(screen.getByRole('link', { name: words.fields.terms.missing })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('makes an account, confirms the code and starts setup', async () => {
    open('/sign-up')
    await fill()
    await userEvent.click(screen.getByRole('checkbox', { name: words.fields.terms.label }))
    await userEvent.click(screen.getByRole('button', { name: words.submit }))
    expect(
      await screen.findByRole('heading', { level: 1, name: ENTRY.verify.title }, { timeout: 3000 }),
    ).toBeTruthy()
    expect(screen.getByText(ENTRY.verify.demo.body('550 000'))).toBeTruthy()
    await userEvent.click(screen.getAllByRole('textbox')[0]!)
    await userEvent.keyboard('550000')
    expect(
      await screen.findByRole('heading', { level: 1, name: SETUP.title }, { timeout: 3000 }),
    ).toBeTruthy()
  })

  it('continues with the stand-in provider', async () => {
    open('/sign-up')
    await userEvent.click(screen.getByRole('button', { name: ENTRY.provider.google }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(
      within(dialog).getByRole('button', {
        name: ENTRY.provider.dialog.as(ENTRY.provider.name, ENTRY.provider.email),
      }),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: SETUP.title }, { timeout: 3000 }),
    ).toBeTruthy()
  })
})

describe('signUpFaults', () => {
  const draft = { name: 'Ines', email: NEW_EMAIL, terms: true }
  it('passes a complete form', () => {
    expect(signUpFaults(draft, NEW_PASSWORD, seed())).toEqual({})
  })
  it('refuses an address an account already uses', () => {
    expect(signUpFaults({ ...draft, email: DEMO_EMAIL }, NEW_PASSWORD, seed())).toEqual({
      email: words.fields.email.taken,
    })
  })
  it('refuses a short password and a common one', () => {
    expect(signUpFaults(draft, 'short', seed()).password).toBe(words.fields.password.short)
    expect(signUpFaults(draft, 'passwordpassword', seed()).password).toBe(
      words.fields.password.weak,
    )
  })
})
