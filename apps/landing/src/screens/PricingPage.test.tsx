import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { COMPARISON } from '../data/plans'
import { FAQS } from '../content/site'
import { PRICING } from '../words/site'

describe('Pricing', () => {
  it('draws three plans, the comparison and the questions, with no fault', async () => {
    const { container } = open('/pricing')
    expect(screen.getByRole('heading', { level: 1, name: PRICING.title })).toBeTruthy()
    for (const name of ['Starter', 'Solo', 'Studio']) {
      expect(screen.getAllByRole('heading', { name }).length).toBeGreaterThan(0)
    }
    const table = screen.getByRole('table', { name: PRICING.compare.caption })
    const rows = COMPARISON.reduce((count, group) => count + group.rows.length, 0)
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(rows)
    expect(await faults(container)).toEqual([])
  })

  it('switches the prices between yearly and monthly, and remembers the choice', async () => {
    open('/pricing')
    expect(screen.getByText(/€10/)).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: PRICING.period.monthly }))
    expect(await screen.findByText(/€12/)).toBeTruthy()
    expect(screen.getByText(/€29/)).toBeTruthy()
    const kept = JSON.parse(window.localStorage.getItem('polymorph.landing.v1') ?? '{}')
    expect(kept.site.period).toBe('monthly')
  })

  it('opens on the first answer, and answers another question when it is opened', async () => {
    open('/pricing')
    const [first, second] = [FAQS[0]!, FAQS[1]!]
    expect(await screen.findByText(first.answer)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: second.question }))
    expect(await screen.findByText(second.answer)).toBeTruthy()
  })
})
