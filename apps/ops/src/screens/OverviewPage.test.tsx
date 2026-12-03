import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Overview', () => {
  it('shows the fleet, names the degraded service, and passes axe', async () => {
    open('/')
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeTruthy()
    expect(screen.getByText('11 of 12')).toBeTruthy()
    expect(screen.getByText('Not healthy: rates')).toBeTruthy()
    const table = screen.getByRole('table', { name: 'Services' })
    expect(within(table).getByRole('link', { name: 'rates' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('opens a service from its row', async () => {
    open('/')
    const table = await screen.findByRole('table', { name: 'Services' })
    await userEvent.click(within(table).getByRole('link', { name: 'rates' }))
    expect(await screen.findByRole('heading', { name: 'rates', level: 1 })).toBeTruthy()
    expect(window.location.pathname).toBe('/services/rates')
  })

  it('changes the environment every page reads', async () => {
    open('/')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Environment' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Staging' }))
    expect(await screen.findByText('12 of 12')).toBeTruthy()
  })

  it('pauses the live data and says so across the app', async () => {
    open('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Pause live data' }))
    expect(await screen.findByText(/Live data is paused/)).toBeTruthy()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Resume live data' })[0] as HTMLElement,
    )
    await vi.waitFor(() => expect(screen.queryByText(/Live data is paused/)).toBeNull())
  })
})
