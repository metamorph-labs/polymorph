import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { DATA } from '../test/fixtures'
import { open } from '../test/open'

const count = (status: string) =>
  DATA.issues.filter((issue) => issue.projectId === 'mobile' && issue.status === status).length

describe('Board', () => {
  it('draws a column for each open status, and is accessible', async () => {
    open('/board/mobile')
    expect(screen.getByRole('heading', { name: 'Mobile app: Board', level: 1 })).toBeTruthy()
    for (const status of ['Backlog', 'Todo', 'In progress', 'In review']) {
      expect(screen.getByRole('heading', { name: status, level: 2 })).toBeTruthy()
    }
    const column = screen.getByRole('heading', { name: 'In review' }).closest('section')
    expect(column?.querySelectorAll('article').length).toBe(Math.min(count('in-review'), 10))
    await expectAccessible()
  })

  it('moves a card from its menu', async () => {
    open('/board/mobile')
    const column = screen
      .getByRole('heading', { name: 'In review' })
      .closest('section') as HTMLElement
    const card = column.querySelector('article') as HTMLElement
    const title = within(card).getByRole('link').textContent ?? ''
    await userEvent.click(within(card).getByRole('button', { name: /^Actions for/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Status' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'In progress' }))
    expect(await screen.findByText(/moved to In progress$/)).toBeTruthy()
    const target = screen
      .getByRole('heading', { name: 'In progress' })
      .closest('section') as HTMLElement
    expect(await within(target).findByRole('link', { name: title })).toBeTruthy()
  })

  it('shows the project the person works in at the bare address', () => {
    open('/board')
    expect(screen.getByRole('heading', { name: 'Platform API: Board', level: 1 })).toBeTruthy()
  })

  it('says so for a project with no issues, with the way to write one', () => {
    open('/board/heat')
    expect(screen.getByText('This project has no issues yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Write the first issue' })).toBeTruthy()
  })
})
