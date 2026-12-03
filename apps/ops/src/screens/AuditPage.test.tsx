import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('The audit trail', () => {
  it('shows the newest entries and passes axe', async () => {
    open('/audit')
    const table = await screen.findByRole('table', { name: 'Audit trail' })
    expect(within(table).getAllByRole('row').length).toBe(21)
    expect(screen.getByText('1–20')).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('moves by cursor to older entries and back', async () => {
    open('/audit')
    const pages = await screen.findByRole('navigation', { name: 'Pages of the audit trail' })
    await userEvent.click(within(pages).getByRole('button', { name: 'Older' }))
    expect(await screen.findByText('21–40')).toBeTruthy()
    await userEvent.click(within(pages).getByRole('button', { name: 'Newer' }))
    expect(await screen.findByText('1–20')).toBeTruthy()
  })

  it('filters by kind, and says so when nothing matches', async () => {
    open('/audit')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Kind' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Incidents' }))
    expect(await screen.findByText(/matching/)).toBeTruthy()
    await userEvent.fill(await screen.findByRole('searchbox', { name: 'Search the trail' }), 'zzz')
    expect(await screen.findByRole('heading', { name: 'No entries match' })).toBeTruthy()
  })

  it('opens an entry as its stored record', async () => {
    open('/audit')
    const table = await screen.findByRole('table', { name: 'Audit trail' })
    await userEvent.click(
      within(table).getAllByRole('button', { name: /Details of/ })[0] as HTMLElement,
    )
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByRole('list', { name: /Stored record of entry/ })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('records what a person does', async () => {
    open('/alerts')
    await userEvent.click(await screen.findByRole('switch', { name: 'Rates error rate is on' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Audit trail' }))
    const table = await screen.findByRole('table', { name: 'Audit trail' })
    expect(within(table).getByText('switched off an alert rule')).toBeTruthy()
  })
})
