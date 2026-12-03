import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('A service', () => {
  it('draws its charts with names a screen reader can use, and passes axe', async () => {
    open('/services/rates')
    expect(await screen.findByRole('heading', { name: 'rates', level: 1 })).toBeTruthy()
    expect(screen.getByText('Degraded')).toBeTruthy()
    expect(screen.getAllByText(/2\.41\.0/).length).toBeGreaterThan(0)
    expect(await audit()).toEqual([])
  })

  it('restarts an instance after asking', async () => {
    open('/services/rates/instances')
    const table = await screen.findByRole('table', { name: /instances/i })
    const menus = within(table).getAllByRole('button', { name: /Actions for/ })
    await userEvent.click(menus[0] as HTMLElement)
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Restart' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Restart instance' }))
    expect((await screen.findAllByText('Restarting')).length).toBeGreaterThan(0)
  })

  it('shows the configuration as a tree', async () => {
    open('/services/rates/config')
    expect(await screen.findByRole('list', { name: 'rates configuration' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('compares two releases as a diff', async () => {
    open('/services/rates/releases')
    expect(await screen.findByRole('heading', { name: 'Compare two releases' })).toBeTruthy()
    expect(screen.getByText(/pricingCache/)).toBeTruthy()
    await userEvent.click(await screen.findByRole('radio', { name: 'Configuration' }))
    expect(await screen.findByText(/registry\.parcelwise\.example\/rates:2\.41\.0/)).toBeTruthy()
  })

  it('says so when no service has the name', async () => {
    open('/services/nothing')
    expect(await screen.findByRole('heading', { name: 'No such service' })).toBeTruthy()
  })
})
