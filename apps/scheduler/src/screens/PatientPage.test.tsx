import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { patientNamed, SLOW } from '../test/fixtures'
import { open, undoOf } from '../test/open'

const sofia = patientNamed('Sofia Colby')
const flaky = patientNamed('Mateo Jarrah')

describe('A patient record', () => {
  it('draws who they are and their visits, and is accessible', async () => {
    open(`/patients/${sofia.id}`)
    expect(screen.getByRole('heading', { name: 'Sofia Colby', level: 1 })).toBeTruthy()
    expect(screen.getByText('Patient no. 0001')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Coming up' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Past visits' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Attendance' })).toBeTruthy()
    await expectAccessible()
  })

  it('shows the details and the medical history', async () => {
    open(`/patients/${sofia.id}`)
    await userEvent.click(screen.getByRole('tab', { name: /Details/ }))
    expect(await screen.findByRole('heading', { name: 'Medical history' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Regular medication' })).toBeTruthy()
    expect(screen.getByText('Emergency contact')).toBeTruthy()
    await expectAccessible()
  })

  it('adds a note, refuses an empty one, and deletes a note with undo', async () => {
    open(`/patients/${sofia.id}`)
    await userEvent.click(screen.getByRole('tab', { name: /Notes/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Add note' }))
    expect(await screen.findByText('Write the note first.')).toBeTruthy()
    await userEvent.click(screen.getByRole('textbox', { name: /Add a note/ }))
    await userEvent.keyboard('Prefers the ground floor room.')
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
    const notes = screen.getByRole('list', { name: 'Notes on this patient' })
    expect(await within(notes).findByText('Prefers the ground floor room.')).toBeTruthy()
    const count = within(notes).getAllByRole('listitem').length
    await userEvent.click(
      within(notes).getAllByRole('button', { name: /^Delete the note from / })[0] as HTMLElement,
    )
    expect(await screen.findByText('Note deleted')).toBeTruthy()
    await vi.waitFor(() => expect(within(notes).getAllByRole('listitem')).toHaveLength(count - 1))
    await userEvent.click(undoOf('Note deleted'))
    await vi.waitFor(() => expect(within(notes).getAllByRole('listitem')).toHaveLength(count))
  })

  it('deletes the patient after asking, and puts them back on undo', async () => {
    open(`/patients/${sofia.id}`)
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete patient' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Sofia Colby?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete patient' }))
    expect(await screen.findByText("Sofia Colby's record is deleted")).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Patients', level: 1 })).toBeTruthy()
    await userEvent.click(undoOf("Sofia Colby's record is deleted"))
    await userEvent.click(screen.getByRole('searchbox'))
    await userEvent.keyboard('Sofia Colby')
    expect(await screen.findByRole('link', { name: 'Sofia Colby' })).toBeTruthy()
  })

  it('adds the patient to the waiting list', async () => {
    open(`/patients/${sofia.id}`)
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Add to the waiting list' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add to the waiting list' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to the list' }))
    expect(await within(dialog).findByText('Choose what they are waiting for.')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Service/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Blood test' }))
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Add to the list' }))
    expect(await screen.findByText('Sofia Colby is on the waiting list')).toBeTruthy()
  })

  it('fails the first load of one record, and loads it on a retry', async () => {
    open(`/patients/${flaky.id}`)
    expect(await screen.findByText('This record did not load')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Coming up' })).toBeTruthy()
  })

  it('shows placeholders while a record loads', async () => {
    open(`/patients/${sofia.id}`, { pace: SLOW })
    expect(screen.queryByRole('heading', { name: 'Coming up' })).toBeNull()
    expect(await screen.findByRole('heading', { name: 'Coming up' })).toBeTruthy()
  })

  it('gives a practitioner the record to read, with nothing to change', () => {
    open(`/patients/${sofia.id}`, { account: 'tomas' })
    expect(screen.getByRole('heading', { name: 'Sofia Colby', level: 1 })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit details' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Book for / })).toBeNull()
  })

  it('says so for a record that is not there', () => {
    open('/patients/p-9999')
    expect(screen.getByRole('heading', { name: 'No such patient' })).toBeTruthy()
  })
})
