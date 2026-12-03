import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Deploys', () => {
  it('lists the deploys a page at a time and passes axe', async () => {
    open('/deploys')
    const table = await screen.findByRole('table', { name: 'Deploys' })
    expect(within(table).getAllByRole('row').length).toBe(16)
    expect(screen.getByRole('navigation', { name: 'Pages of deploys' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('filters by status, and says so when nothing matches', async () => {
    open('/deploys')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Status' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Failed' }))
    const table = await screen.findByRole('table', { name: 'Deploys' })
    await vi.waitFor(() => expect(within(table).queryByText('Succeeded')).toBeNull())
    await userEvent.fill(await screen.findByRole('searchbox', { name: 'Search deploys' }), 'zzz')
    expect(await screen.findByRole('heading', { name: 'No deploys match' })).toBeTruthy()
  })

  it('refuses a deploy with nothing chosen, then starts one', async () => {
    const { clock } = open('/deploys/new?service=billing')
    await userEvent.click(await screen.findByRole('button', { name: 'Start deploy' }))
    expect(await screen.findByText('The deploy cannot start yet')).toBeTruthy()
    await userEvent.click(await screen.findByRole('combobox', { name: /Release/ }))
    const options = await screen.findAllByRole('option')
    await userEvent.click(options[1] as HTMLElement)
    await userEvent.click(await screen.findByRole('button', { name: 'Start deploy' }))
    expect(await screen.findByText(/Step 1 of 6/)).toBeTruthy()
    expect(window.location.pathname).toMatch(/^\/deploys\/d-/)
    clock.advance(60_000)
    expect(await screen.findByText(/Took 38s/)).toBeTruthy()
  })
})
