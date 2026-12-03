import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Incidents', () => {
  it('lists the incidents and passes axe', async () => {
    open('/incidents')
    const table = await screen.findByRole('table', { name: 'Incidents' })
    expect(within(table).getAllByRole('row').length).toBe(6)
    expect(await audit()).toEqual([])
  })

  it('shows a designed empty state when nothing is open', async () => {
    open('/incidents')
    await userEvent.click(await screen.findByRole('radio', { name: 'Open' }))
    expect(await screen.findByRole('heading', { name: 'Nothing is open' })).toBeTruthy()
  })

  it('declares an incident, which raises a banner, and resolving it takes the banner down', async () => {
    open('/incidents/new?service=rates')
    await userEvent.click(await screen.findByRole('button', { name: 'Declare incident' }))
    expect(await screen.findByText('The incident cannot be declared yet')).toBeTruthy()
    await userEvent.fill(
      screen.getByRole('textbox', { name: /What is happening/ }),
      'Quotes failing at checkout',
    )
    await userEvent.fill(
      screen.getByRole('textbox', { name: /What you know so far/ }),
      'Error rate on rates rose after 2.41.0.',
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Declare incident' }))
    expect(
      await screen.findByRole('heading', { name: 'INC-142 · Quotes failing at checkout' }),
    ).toBeTruthy()
    expect(screen.getByText(/SEV 2 · INC-142 · Quotes failing at checkout/)).toBeTruthy()
    expect(await audit()).toEqual([])

    await userEvent.fill(
      await screen.findByRole('textbox', { name: /Update/ }),
      'Rolling back rates.',
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Post update' }))
    expect(await screen.findByText('Rolling back rates.')).toBeTruthy()

    await userEvent.click(await screen.findByRole('button', { name: 'Resolve' }))
    const dialog = await screen.findByRole('dialog', { name: 'Resolve INC-142?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Resolve incident' }))
    await vi.waitFor(() => expect(screen.queryByText(/SEV 2 · INC-142 · Quotes/)).toBeNull())
    expect(
      screen.getByText('The review is written within five working days of an incident ending.'),
    ).toBeTruthy()

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Resolve' })).toBeTruthy()
  })

  it('shows the review of an incident that has one', async () => {
    open('/incidents/INC-141')
    expect(await screen.findByRole('button', { name: 'Root cause' })).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Root cause' }))
    expect(await audit()).toEqual([])
  })
})
