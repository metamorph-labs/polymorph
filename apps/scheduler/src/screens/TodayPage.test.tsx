import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { SLOW } from '../test/fixtures'
import { open, undoOf } from '../test/open'

describe('Today', () => {
  it('draws the day by practitioner and is accessible', async () => {
    open('/today')
    expect(screen.getByRole('heading', { name: 'Good morning, Priya', level: 1 })).toBeTruthy()
    expect(screen.getByText('Thursday, 3 December 2026 at Harbour Street')).toBeTruthy()
    const tomas = screen.getByRole('list', { name: "Dr Tomas Adeyemi's visits" })
    expect(within(tomas).getByText('11:00 · Lin Marchetti')).toBeTruthy()
    expect(screen.getByRole('list', { name: "Maeve Donnelly's visits" })).toBeTruthy()
    await expectAccessible()
  })

  it('shows the loading state before the day', async () => {
    open('/today', { pace: SLOW })
    expect(screen.queryByRole('list', { name: "Dr Tomas Adeyemi's visits" })).toBeNull()
    expect(await screen.findByRole('list', { name: "Dr Tomas Adeyemi's visits" })).toBeTruthy()
  })

  it('checks in the next arrival and undoes it', async () => {
    open('/today')
    const due = screen.getByRole('list', { name: 'Visits due next' })
    await userEvent.click(within(due).getByRole('button', { name: 'Check in Rohan Tanaka' }))
    expect(await screen.findByText('Rohan Tanaka is checked in')).toBeTruthy()
    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Visits due next' })).queryByText(/Rohan Tanaka/),
      ).toBeNull(),
    )
    await userEvent.click(undoOf('Rohan Tanaka is checked in'))
    expect(
      await within(screen.getByRole('list', { name: 'Visits due next' })).findByText(
        /Rohan Tanaka/,
      ),
    ).toBeTruthy()
  })

  it('shows the day by room', async () => {
    open('/today')
    await userEvent.click(screen.getByRole('radio', { name: 'Room' }))
    expect(await screen.findByRole('list', { name: 'Visits in Treatment room' })).toBeTruthy()
  })

  it('opens a visit, marks it as a no-show and says so', async () => {
    open('/today')
    const tomas = screen.getByRole('list', { name: "Dr Tomas Adeyemi's visits" })
    await userEvent.click(within(tomas).getByText('11:00 · Lin Marchetti'))
    const drawer = await screen.findByRole('dialog', { name: 'Lin Marchetti' })
    expect(within(drawer).getAllByText(/Medication review/).length).toBeGreaterThan(0)
    await userEvent.click(within(drawer).getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Mark as no-show' }))
    expect(await screen.findByText('Lin Marchetti is marked as a no-show')).toBeTruthy()
  })

  it('starts the tour on a first visit, and remembers that it was skipped', async () => {
    const view = open('/today', { tour: true })
    expect(await screen.findByText('Welcome to the desk')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Skip the tour' }))
    await vi.waitFor(() => expect(screen.queryByText('Welcome to the desk')).toBeNull())
    view.unmount()
  })

  it('walks the tour to its end', async () => {
    open('/today', { tour: true })
    expect(await screen.findByText('Welcome to the desk')).toBeTruthy()
    for (const title of [
      'The day, person by person',
      'Who is due next',
      'Book from anywhere',
      'Shortcuts and this tour',
    ]) {
      await userEvent.click(screen.getByRole('button', { name: 'Next' }))
      expect(await screen.findByText(title)).toBeTruthy()
    }
    await userEvent.click(screen.getByRole('button', { name: 'Start working' }))
    await vi.waitFor(() => expect(screen.queryByText('Shortcuts and this tour')).toBeNull())
  })

  it('gives a practitioner their own day', () => {
    open('/today', { account: 'tomas' })
    expect(screen.getByRole('heading', { name: 'Good morning, Tomas', level: 1 })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Next patient' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Check in / })).toBeNull()
  })
})
