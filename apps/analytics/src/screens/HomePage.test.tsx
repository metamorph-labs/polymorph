import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('The overview', () => {
  it('shows the headline numbers, each pinned report and passes axe', async () => {
    open('/')
    expect(await screen.findByRole('heading', { name: 'Good to see you, Noor' })).toBeTruthy()
    for (const label of ['Active accounts', 'Sign-ups', 'Activation rate', 'MRR'])
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    for (const name of [
      'Sign-ups against last quarter',
      'MRR by plan',
      'Sign-up to paid funnel',
      'Monthly retention by cohort',
    ])
      expect(screen.getAllByRole('figure', { name: new RegExp(name) }).length).toBe(1)
    expect(await audit()).toEqual([])
  })

  it('says how each number moved in words, not only with an arrow', async () => {
    open('/')
    await screen.findByRole('heading', { name: 'Good to see you, Noor' })
    expect(screen.getAllByText(/(Up|Down) .+ on the period before/).length).toBeGreaterThan(2)
  })

  it('counts another period when asked', async () => {
    open('/')
    await screen.findByRole('heading', { name: 'Good to see you, Noor' })
    expect(screen.getByText(/Nov 3, 2026 to Dec 2, 2026/)).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: '7 days' }))
    expect(await screen.findByText(/Nov 26, 2026 to Dec 2, 2026/)).toBeTruthy()
  })

  it('reorders and unpins from the drawer, and offers the library when nothing is pinned', async () => {
    open('/', {
      initial: {
        pins: [
          { reportId: 'r-funnel', wide: false },
          { reportId: 'r-mrr', wide: false },
        ],
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Arrange' }))
    const drawer = await screen.findByRole('dialog', { name: 'Arrange the overview' })
    const list = within(drawer).getByRole('list', { name: 'Pinned reports' })
    expect(within(list).getAllByRole('listitem')[0]?.textContent).toContain('Sign-up to paid')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Move MRR by plan up' }))
    expect(within(list).getAllByRole('listitem')[0]?.textContent).toContain('MRR by plan')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Unpin MRR by plan' }))
    await userEvent.click(within(drawer).getByRole('button', { name: /Unpin Sign-up to paid/ }))
    expect(within(drawer).getByText(/Nothing is pinned/)).toBeTruthy()
    await userEvent.click(within(drawer).getByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('heading', { name: 'Nothing is pinned yet' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Browse reports' })).toBeTruthy()
  })

  it('narrows every number to a segment', async () => {
    open('/', { initial: { home: { range: '30d', segmentId: 's-vincent' } } })
    await screen.findByRole('heading', { name: 'Good to see you, Noor' })
    expect(screen.getAllByText(/No data in this range/).length).toBeGreaterThan(0)
  })

  it('changes the goals in a dialog and refuses a goal of nothing', async () => {
    open('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Change goals' }))
    const dialog = await screen.findByRole('dialog', { name: 'Goals for the month' })
    const field = within(dialog).getByRole('textbox', { name: /Sign-ups this month/ })
    await userEvent.clear(field)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save goals' }))
    expect(await within(dialog).findByText('Enter a goal of at least one sign-up.')).toBeTruthy()
    await userEvent.fill(field, '900')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save goals' }))
    expect(await screen.findByText(/of 900/)).toBeTruthy()
  })
})
