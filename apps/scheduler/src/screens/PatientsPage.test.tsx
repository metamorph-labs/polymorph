import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { DATA, SLOW } from '../test/fixtures'
import { open } from '../test/open'

const rows = () =>
  within(screen.getByRole('table', { name: 'Registered patients' }))
    .getAllByRole('row')
    .slice(1)

describe('Patients', () => {
  it('lists the first page by last name and is accessible', async () => {
    open('/patients')
    expect(screen.getByRole('heading', { name: 'Patients', level: 1 })).toBeTruthy()
    expect(rows()).toHaveLength(20)
    expect(within(rows()[0] as HTMLElement).getByRole('link', { name: 'Caleb Abara' })).toBeTruthy()
    expect(screen.getByText(`${DATA.patients.length} patients`)).toBeTruthy()
    await expectAccessible()
  })

  it('shows rows of placeholders while it loads', async () => {
    open('/patients', { pace: SLOW })
    expect(screen.queryByRole('table', { name: 'Registered patients' })).toBeNull()
    expect(await screen.findByRole('table', { name: 'Registered patients' })).toBeTruthy()
  })

  it('finds a patient by part of a name and by a phone number', async () => {
    open('/patients')
    const search = screen.getByRole('searchbox')
    await userEvent.click(search)
    await userEvent.keyboard('beatrix ok')
    await vi.waitFor(() => expect(rows()).toHaveLength(1))
    expect(screen.getByRole('link', { name: 'Beatrix Okafor' })).toBeTruthy()
    await userEvent.clear(search)
    await userEvent.click(search)
    await userEvent.keyboard('900554')
    await vi.waitFor(() => expect(screen.getByRole('link', { name: 'Sofia Colby' })).toBeTruthy())
  })

  it('says so when nobody matches, and clears the search', async () => {
    open('/patients')
    await userEvent.click(screen.getByRole('searchbox'))
    await userEvent.keyboard('zzzz')
    expect(await screen.findByRole('heading', { name: 'Nobody matches' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Clear the search' }))
    await vi.waitFor(() => expect(rows()).toHaveLength(20))
  })

  it('sorts the other way and steps to the next page', async () => {
    open('/patients')
    await userEvent.click(screen.getByRole('button', { name: /Name/ }))
    await vi.waitFor(() =>
      expect(
        within(rows()[0] as HTMLElement).getByRole('link', { name: 'Winnie Yardley' }),
      ).toBeTruthy(),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await vi.waitFor(() =>
      expect(
        within(rows()[0] as HTMLElement).queryByRole('link', { name: 'Winnie Yardley' }),
      ).toBeNull(),
    )
  })

  it('filters to one clinic', async () => {
    open('/patients')
    await userEvent.click(screen.getByRole('combobox', { name: 'Home clinic' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Northgate' }))
    const count = DATA.patients.filter((patient) => patient.clinicId === 'northgate').length
    expect(await screen.findByText(`${count} of ${DATA.patients.length} patients`)).toBeTruthy()
  })

  it('opens a record from its name', async () => {
    open('/patients')
    await userEvent.click(screen.getByRole('link', { name: 'Caleb Abara' }))
    expect(await screen.findByRole('heading', { name: 'Caleb Abara', level: 1 })).toBeTruthy()
  })
})
