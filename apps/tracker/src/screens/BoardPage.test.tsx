import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { DATA } from '../test/fixtures'
import { paths } from '../router'
import { open } from '../test/open'

const count = (status: string) =>
  DATA.issues.filter((issue) => issue.projectId === 'mobile' && issue.status === status).length

describe('Board', () => {
  it('draws a column for each open status with all its cards, and is accessible', async () => {
    open('/board/mobile')
    expect(screen.getByRole('heading', { name: 'Mobile app: Board', level: 1 })).toBeTruthy()
    for (const status of ['Backlog', 'Todo', 'In progress', 'In review']) {
      expect(screen.getByRole('heading', { name: status, level: 2 })).toBeTruthy()
    }
    const column = screen.getByRole('heading', { name: 'In review' }).closest('section')
    expect(column?.querySelectorAll('li').length).toBe(count('in-review'))
    await expectAccessible()
  })

  it('opens a card’s issue from its title, and offers its commands on the card', async () => {
    open('/board/mobile')
    const column = screen.getByRole('heading', { name: 'Todo' }).closest('section') as HTMLElement
    const card = column.querySelector('li') as HTMLElement
    const key = card.getAttribute('data-board-item') ?? ''
    const issue = DATA.issues.find((entry) => entry.id === key)
    const link = within(card).getByRole('link', { name: issue?.title ?? '' })
    expect(link.getAttribute('href')).toBe(paths.issue(key))
    expect(within(card).getByRole('button', { name: `Actions for ${key}` })).toBeTruthy()
    await userEvent.click(link)
    expect(await screen.findByRole('heading', { name: issue?.title ?? '', level: 1 })).toBeTruthy()
  })

  it('moves a card from its menu', async () => {
    open('/board/mobile')
    const column = screen
      .getByRole('heading', { name: 'In review' })
      .closest('section') as HTMLElement
    const card = column.querySelector('li') as HTMLElement
    const handle = within(card).getByRole('button', { name: /^Move / })
    await userEvent.click(within(card).getByRole('button', { name: /^Actions for/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Status' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'In progress' }))
    expect(await screen.findByText(/moved to In progress$/)).toBeTruthy()
    const target = screen
      .getByRole('heading', { name: 'In progress' })
      .closest('section') as HTMLElement
    expect(
      await within(target).findByRole('button', { name: handle.getAttribute('aria-label') ?? '' }),
    ).toBeTruthy()
  })

  it('moves a card to the column beside it with the keys on its handle', async () => {
    open('/board/mobile')
    const column = screen.getByRole('heading', { name: 'Todo' }).closest('section') as HTMLElement
    const handle = within(column).getAllByRole('button', { name: /^Move / })[0] as HTMLElement
    const name = handle.getAttribute('aria-label') ?? ''
    handle.focus()
    await userEvent.keyboard('{Enter}{ArrowRight}{Enter}')
    // The toasts outlive a test, so the earlier test's move can still be showing.
    expect((await screen.findAllByText(/moved to In progress$/)).length).toBeGreaterThan(0)
    const target = screen
      .getByRole('heading', { name: 'In progress' })
      .closest('section') as HTMLElement
    expect(await within(target).findByRole('button', { name })).toBeTruthy()
    expect(within(column).queryByRole('button', { name })).toBeNull()
  })

  it('opens the status list on S for the card focus is in', async () => {
    open('/board/mobile')
    const column = screen
      .getByRole('heading', { name: 'Backlog' })
      .closest('section') as HTMLElement
    const card = column.querySelector('li') as HTMLElement
    within(card)
      .getByRole('button', { name: /^Move / })
      .focus()
    await userEvent.keyboard('s')
    const key = card.getAttribute('data-board-item') ?? ''
    expect(await screen.findByRole('dialog', { name: `Move ${key} to` })).toBeTruthy()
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
