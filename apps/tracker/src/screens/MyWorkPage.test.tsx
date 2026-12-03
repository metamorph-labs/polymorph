import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { isOpen } from '../logic/issues'
import { expectAccessible } from '../test/axe'
import { DATA, SLOW } from '../test/fixtures'
import { open } from '../test/open'

const mine = DATA.issues.filter((issue) => issue.assigneeId === 'ines' && isOpen(issue))

describe('My work', () => {
  it('shows what the person carries, and is accessible', async () => {
    open('/my-work')
    expect(screen.getByRole('heading', { name: 'Good to see you, Ines' })).toBeTruthy()
    expect(
      screen.getByText('Assigned to you').closest('div')?.parentElement?.textContent,
    ).toContain(String(mine.length))
    const table = screen.getByRole('grid', { name: 'Your open issues, most pressing first' })
    expect(within(table).getAllByRole('row').length).toBe(Math.min(mine.length, 8) + 1)
    expect(screen.getByRole('link', { name: 'Open the cycle' }).getAttribute('href')).toBe(
      '/cycles/cycle-24',
    )
    await expectAccessible()
  })

  it('draws its numbers as loading until they arrive', async () => {
    open('/my-work', { pace: SLOW })
    expect(screen.getAllByLabelText('Loading your numbers').length).toBeGreaterThan(0)
    await screen.findByRole('link', { name: new RegExp(mine[0]?.id ?? '') }, { timeout: 3000 })
    expect(screen.queryAllByLabelText('Loading your numbers')).toHaveLength(0)
  })

  it('opens the issue list narrowed to the person’s open issues', async () => {
    open('/my-work')
    await userEvent.click(screen.getByRole('button', { name: 'See all in Issues' }))
    expect(await screen.findByRole('heading', { name: 'Issues', level: 1 })).toBeTruthy()
    expect(window.location.pathname).toBe('/issues')
    expect(screen.getByText(`${mine.length} of ${DATA.issues.length} issues`)).toBeTruthy()
  })

  it('says so when nothing is assigned, with a way to find work', async () => {
    open('/my-work', {
      initial: {
        issues: DATA.issues.map((issue) =>
          issue.assigneeId === 'ines' ? { ...issue, assigneeId: null } : issue,
        ),
      },
    })
    expect(await screen.findByText('Nothing is assigned to you')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Browse the backlog' })).toBeTruthy()
  })
})
