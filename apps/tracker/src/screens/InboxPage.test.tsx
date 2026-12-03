import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { DATA } from '../test/fixtures'
import { open } from '../test/open'

const mine = DATA.notifications.filter((entry) => entry.personId === 'ines')
const unread = mine.filter((entry) => !entry.read)

describe('Inbox', () => {
  it('lists the person’s notifications and is accessible', async () => {
    open('/inbox')
    expect(screen.getByRole('heading', { name: 'Inbox', level: 1 })).toBeTruthy()
    expect(screen.getByText(`${unread.length} unread.`)).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Notifications' })
    expect(within(list).getAllByRole('link')).toHaveLength(mine.length)
    await expectAccessible()
  })

  it('reads a notification by opening it', async () => {
    open('/inbox')
    const list = screen.getByRole('list', { name: 'Notifications' })
    await userEvent.click(within(list).getAllByRole('link')[0] as HTMLElement)
    expect(await screen.findByRole('heading', { name: 'About this issue' })).toBeTruthy()
    expect(window.location.pathname).toMatch(/^\/inbox\/.+/)
    expect(screen.getByRole('link', { name: 'Open the issue' })).toBeTruthy()
    await vi.waitFor(() => expect(screen.getByText(`${unread.length - 1} unread.`)).toBeTruthy())
    await expectAccessible()
  })

  it('marks everything read, then archives it, and undoes the archive', async () => {
    open('/inbox')
    await userEvent.click(screen.getByRole('button', { name: 'Mark all read' }))
    expect(await screen.findByText('You are all caught up.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Archive read' }))
    expect(await screen.findByText('Inbox zero')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    const list = await screen.findByRole('list', { name: 'Notifications' })
    expect(within(list).getAllByRole('link')).toHaveLength(mine.length)
  })
})
