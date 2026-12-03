import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { field } from '../test/find'
import { open } from '../test/open'
import { CONTACT } from '../words/pages'
import { contactFaults } from './ContactPage'

describe('Contact', () => {
  it('draws the form with no fault', async () => {
    const { container } = open('/contact')
    expect(screen.getByRole('heading', { level: 1, name: CONTACT.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('lists what is wrong when sent empty, and links each fault to its field', async () => {
    const { container } = open('/contact')
    await userEvent.click(screen.getByRole('button', { name: CONTACT.send }))
    expect(await screen.findByRole('link', { name: CONTACT.fields.name.missing })).toBeTruthy()
    expect(screen.getByRole('link', { name: CONTACT.fields.consent.missing })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('sends a complete message and shows its reference', async () => {
    open('/contact')
    const words = CONTACT.fields
    await userEvent.fill(screen.getByRole('textbox', { name: words.name.label }), 'Ines Carvalho')
    await userEvent.fill(
      screen.getByRole('textbox', { name: words.email.label }),
      'ines@carvalho.example',
    )
    await userEvent.click(screen.getByRole('combobox', { name: words.topic.label }))
    await userEvent.click(
      await screen.findByRole('option', { name: words.topic.options[1]!.label }),
    )
    await userEvent.fill(
      field(words.message.label),
      'My receipt for March shows the wrong plan name.',
    )
    await userEvent.click(await screen.findByRole('checkbox', { name: words.consent.label }))
    await userEvent.click(screen.getByRole('button', { name: CONTACT.send }))
    expect(
      await screen.findByRole('heading', { name: CONTACT.sent.title }, { timeout: 3000 }),
    ).toBeTruthy()
    expect(screen.getByText(CONTACT.sent.body('ines@carvalho.example'))).toBeTruthy()
  })
})

describe('contactFaults', () => {
  const full = {
    name: 'Ines',
    email: 'ines@carvalho.example',
    topic: 'billing',
    message: 'My receipt for March shows the wrong plan name.',
    copy: false,
    consent: true,
  }
  it('passes a complete message', () => {
    expect(contactFaults(full)).toEqual({})
  })
  it('names a short message and a bad address', () => {
    expect(contactFaults({ ...full, email: 'ines@', message: 'Help' })).toEqual({
      email: CONTACT.fields.email.invalid,
      message: CONTACT.fields.message.short,
    })
  })
})
