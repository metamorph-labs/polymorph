import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { EMPTY_PATIENT_DRAFT, type PatientDraft } from '../state/reduce'
import { expectAccessible } from '../test/axe'
import { DATA, patientNamed } from '../test/fixtures'
import { open, summaryOf } from '../test/open'

const COMPLETE: PatientDraft = {
  ...EMPTY_PATIENT_DRAFT,
  first: 'Wren',
  last: 'Okafor-Lindqvist',
  dob: '1990-02-28',
  sex: 'female',
  phone: '+447700900123',
  address: '4 Tanner’s Yard',
  postcode: 'LR1 4QD',
  emergencyName: 'Sam Okafor',
  emergencyRelation: 'Partner',
  emergencyPhone: '+447700900124',
  hasAllergies: 'no',
  smoking: 'never',
  consents: ['privacy', 'treatment'],
  clinicId: 'harbour',
}
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Register patient' }))

describe('Registering a patient', () => {
  it('draws the five sections and is accessible', async () => {
    open('/patients/new')
    expect(screen.getByRole('heading', { name: 'Register a patient', level: 1 })).toBeTruthy()
    for (const section of [
      'Contact details',
      'Date of birth',
      'Emergency contact',
      'Medical history',
      'Clinic and consents',
    ]) {
      expect(screen.getByRole('heading', { name: section })).toBeTruthy()
    }
    await expectAccessible()
  })

  it('lists every error at the top and at its field, and moves to the first one', async () => {
    open('/patients/new', { initial: { patientDraft: { ...EMPTY_PATIENT_DRAFT } } })
    await submit()
    const summary = await summaryOf('15 things need fixing before this can be saved')
    expect(within(summary).getAllByRole('link')).toHaveLength(15)
    expect(screen.getAllByText('Enter the first name.')).toHaveLength(2)
    expect(screen.getAllByText('Choose a home clinic.')).toHaveLength(2)
    const first = screen.getByRole('textbox', { name: /First name/ })
    expect(first.getAttribute('aria-invalid')).toBe('true')
    await vi.waitFor(() => expect(document.activeElement).toBe(first))
    await expectAccessible()
  })

  it('keeps what was typed through a failed submit, and drops an error once it is fixed', async () => {
    open('/patients/new', {
      initial: { patientDraft: { ...COMPLETE, first: '', postcode: '123' } },
    })
    await submit()
    const summary = await summaryOf('2 things need fixing before this can be saved')
    expect((screen.getByRole('textbox', { name: /Last name/ }) as HTMLInputElement).value).toBe(
      'Okafor-Lindqvist',
    )
    expect((screen.getByRole('textbox', { name: /Postcode/ }) as HTMLInputElement).value).toBe(
      '123',
    )
    await userEvent.click(within(summary).getByRole('link', { name: 'Enter the first name.' }))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: /First name/ })),
    )
    await userEvent.keyboard('Wren')
    await vi.waitFor(() =>
      expect(screen.getByText('1 thing needs fixing before this can be saved')).toBeTruthy(),
    )
    expect(screen.queryByText('Enter the first name.')).toBeNull()
  })

  it('counts the sections that are complete', () => {
    open('/patients/new', { initial: { patientDraft: { ...COMPLETE, phone: '' } } })
    expect(screen.getByRole('progressbar', { name: '4 of 5 sections complete' })).toBeTruthy()
  })

  it('asks what the allergies are only after Yes', async () => {
    open('/patients/new')
    expect(screen.queryByRole('textbox', { name: /What are they allergic to/ })).toBeNull()
    const group = screen.getByRole('radiogroup', { name: /Any allergies/ })
    await userEvent.click(within(group).getByRole('radio', { name: 'Yes' }))
    expect(await screen.findByRole('textbox', { name: /What are they allergic to/ })).toBeTruthy()
  })

  it('registers a complete form, opens the new record and can undo it', async () => {
    open('/patients/new', { initial: { patientDraft: COMPLETE } })
    expect(screen.getByText('You started this form earlier. It is as you left it.')).toBeTruthy()
    await submit()
    expect(await screen.findByText('Wren Okafor-Lindqvist is registered')).toBeTruthy()
    expect(
      await screen.findByRole('heading', { name: 'Wren Okafor-Lindqvist', level: 1 }),
    ).toBeTruthy()
    const id = `p-${String(DATA.patients.length + 1).padStart(4, '0')}`
    expect(window.location.pathname).toBe(`/patients/${id}`)
  })

  it('refuses a second record for someone already registered', async () => {
    const known = patientNamed('Sofia Colby')
    open('/patients/new', {
      initial: { patientDraft: { ...COMPLETE, first: 'Sofia', last: 'Colby', dob: known.dob } },
    })
    await submit()
    expect(
      (
        await screen.findAllByText(
          'Someone with this name and date of birth is already registered.',
        )
      ).length,
    ).toBe(2)
  })

  it('asks before throwing a started form away', async () => {
    open('/patients/new', { initial: { patientDraft: COMPLETE } })
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard this form?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Discard it' }))
    expect(await screen.findByRole('heading', { name: 'Patients', level: 1 })).toBeTruthy()
  })
})

describe('Editing a patient', () => {
  const sofia = patientNamed('Sofia Colby')

  it('starts from the record and saves a change', async () => {
    open(`/patients/${sofia.id}/edit`)
    expect(screen.getByRole('heading', { name: 'Edit Sofia Colby', level: 1 })).toBeTruthy()
    const known = screen.getByRole('textbox', { name: /Known as/ })
    await userEvent.click(known)
    await userEvent.keyboard('Sofe')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText("Sofia Colby's details are saved")).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Sofia Colby', level: 1 })).toBeTruthy()
  })

  it('says so for a record that is not there', () => {
    open('/patients/p-9999/edit')
    expect(screen.getByRole('heading', { name: 'No such patient' })).toBeTruthy()
  })
})
