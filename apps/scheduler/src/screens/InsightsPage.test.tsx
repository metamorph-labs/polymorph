import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('Insights', () => {
  it('draws the manager’s numbers and is accessible', async () => {
    open('/insights', { account: 'helen' })
    expect(screen.getByRole('heading', { name: 'Insights', level: 1 })).toBeTruthy()
    expect(screen.getByText('5 Nov 2026 to 2 Dec 2026 · All clinics')).toBeTruthy()
    for (const panel of [
      'How full each hour is',
      'No-shows week by week',
      'Each practitioner',
      'Who misses most',
    ]) {
      expect(screen.getByRole('heading', { name: panel })).toBeTruthy()
    }
    expect(screen.getByRole('progressbar', { name: 'Dr Tomas Adeyemi' })).toBeTruthy()
    await expectAccessible()
  })

  it('counts a longer period and one clinic', async () => {
    open('/insights', { account: 'helen' })
    await userEvent.click(screen.getByRole('radio', { name: 'Last 8 weeks' }))
    expect(await screen.findByText('8 Oct 2026 to 2 Dec 2026 · All clinics')).toBeTruthy()
    await userEvent.click(screen.getByRole('combobox', { name: 'Clinic' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Mill Lane' }))
    expect(await screen.findByText('8 Oct 2026 to 2 Dec 2026 · Mill Lane')).toBeTruthy()
    expect(screen.queryByRole('progressbar', { name: 'Dr Ingrid Solberg' })).toBeNull()
  })

  it('links each patient who misses visits to their record', () => {
    open('/insights', { account: 'helen' })
    const table = screen.getByRole('table', { name: 'Patients with the most missed visits' })
    const link = within(table).getAllByRole('link')[0]
    expect(link?.getAttribute('href')).toMatch(/^\/patients\/p-\d{4}$/)
  })

  it('is kept for the manager', () => {
    open('/insights')
    expect(screen.getByRole('heading', { name: 'This page is for other roles' })).toBeTruthy()
  })
})
