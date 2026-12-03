import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from '../App'
import type { Conversation } from '../data/types'
import { readStored } from '../state/store'
import { faults } from '../test/axe'
import { FAST, NOW, seedFor } from '../test/fixtures'
import { conversation, message } from '../test/make'
import { open } from '../test/open'

const WAIT = { timeout: 3000 }

/** `count` conversations, the first the newest. The first two are unread. */
function mailbox(count: number): Conversation[] {
  return Array.from({ length: count }, (_, index) => {
    const at = new Date(Date.UTC(2026, 2, 4, 12) - index * 3_600_000).toISOString()
    return conversation(`c${index}`, {
      subject: `Subject ${index}`,
      messages: [message(`c${index}-1`, { at, read: index > 1 })],
    })
  })
}

const openInbox = (count = 4, path = '/mail/inbox') =>
  open(path, { initial: { conversations: mailbox(count), drafts: [], arrivals: [] } })

const list = () => screen.getByRole('list', { name: 'Inbox' })
const subjects = () =>
  within(list())
    .getAllByRole('link')
    .map((link) => link.textContent)
const path = () => window.location.pathname

describe('Mailbox', () => {
  it('lists the inbox newest first and says how much is unread', async () => {
    const { container } = openInbox()
    expect(screen.getByRole('heading', { level: 1, name: 'Inbox' })).toBeTruthy()
    expect(subjects()).toEqual(['Subject 0', 'Subject 1', 'Subject 2', 'Subject 3'])
    expect(screen.getByText('2 unread of 4 conversations.')).toBeTruthy()
    expect(within(list()).getAllByText('Unread')).toHaveLength(2)
    expect(await faults(container)).toEqual([])
  })

  it('opens a conversation beside the list, in the address, and reads it', async () => {
    openInbox()
    await userEvent.click(screen.getByRole('link', { name: 'Subject 0' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Subject 0' }, WAIT)).toBeTruthy()
    expect(path()).toBe('/mail/inbox/c0')
    expect(await screen.findByText('1 unread of 4 conversations.')).toBeTruthy()
    expect(subjects()).toHaveLength(4)
  })

  it('is triaged from the keyboard: move, archive, undo, star', async () => {
    openInbox()
    await userEvent.keyboard('j')
    await vi.waitFor(() => expect(path()).toBe('/mail/inbox/c0'))
    await userEvent.keyboard('j')
    await vi.waitFor(() => expect(path()).toBe('/mail/inbox/c1'))
    await userEvent.keyboard('e')
    expect(await screen.findByText('Archived')).toBeTruthy()
    await vi.waitFor(() => expect(subjects()).toEqual(['Subject 0', 'Subject 2', 'Subject 3']))
    expect(path()).not.toBe('/mail/inbox/c1')
    await userEvent.keyboard('z')
    await vi.waitFor(() => expect(subjects()).toHaveLength(4))
    await userEvent.keyboard('s')
    expect(await within(list()).findByRole('img', { name: 'Starred' })).toBeTruthy()
  })

  it('closes the open conversation on Escape', async () => {
    openInbox(4, '/mail/inbox/c2')
    expect(await screen.findByRole('heading', { level: 2, name: 'Subject 2' }, WAIT)).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(path()).toBe('/mail/inbox'))
  })

  it('acts on every ticked row at once', async () => {
    openInbox()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select “Subject 0”' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select “Subject 2”' }))
    const bar = (await screen.findByText('2 selected')).closest('section') as HTMLElement
    await userEvent.click(within(bar).getByRole('button', { name: 'Archive' }))
    expect(await screen.findByText('2 conversations archived')).toBeTruthy()
    await vi.waitFor(() => expect(subjects()).toEqual(['Subject 1', 'Subject 3']))
    expect(screen.queryByText('2 selected')).toBeNull()
  })

  it('ticks every row shown, and clears the ticks', async () => {
    openInbox()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select every conversation shown' }))
    expect(await screen.findByText('4 selected')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Clear the selection' }))
    await vi.waitFor(() => expect(screen.queryByText('4 selected')).toBeNull())
  })

  it('offers the same acts on a right-click of a row', async () => {
    openInbox()
    await userEvent.click(screen.getByRole('link', { name: 'Subject 1' }), { button: 'right' })
    await userEvent.click(await screen.findByRole('menuitem', { name: /^Delete/ }))
    expect(await screen.findByText('Moved to the trash')).toBeTruthy()
    await vi.waitFor(() => expect(subjects()).toEqual(['Subject 0', 'Subject 2', 'Subject 3']))
  })

  it('shows a long list a window at a time', async () => {
    openInbox(60)
    expect(subjects()).toHaveLength(50)
    expect(screen.getByText('Showing 50 of 60')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    await vi.waitFor(() => expect(subjects()).toHaveLength(60))
  })

  it('starts the list at 40% of the split, and keeps where it is moved across a reload', async () => {
    const { unmount } = openInbox()
    const divider = () => screen.getByRole('separator', { name: 'Conversations' })
    expect(divider().getAttribute('aria-valuenow')).toBe('40')
    divider().focus()
    await userEvent.keyboard('{ArrowRight}')
    await vi.waitFor(() => expect(divider().getAttribute('aria-valuenow')).toBe('42'))
    await vi.waitFor(() => expect(readStored()?.preferences?.listShare).toBeCloseTo(0.42, 5), WAIT)
    unmount()
    render(
      <App
        makeSeed={seedFor}
        initial={{ signedIn: true, loaded: true }}
        pace={FAST}
        clock={() => NOW}
      />,
    )
    expect(divider().getAttribute('aria-valuenow')).toBe('42')
    expect(subjects()).toEqual(['Subject 0', 'Subject 1', 'Subject 2', 'Subject 3'])
  })

  it('says so when the inbox is empty, and offers to write', () => {
    openInbox(0)
    expect(screen.getByRole('heading', { name: 'Inbox zero' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Write a message' })).toBeTruthy()
  })

  it('shows skeletons until the mailbox has loaded', async () => {
    open('/mail/inbox', {
      initial: { conversations: mailbox(2), loaded: false },
      pace: { loadMs: 150, replyMs: 30, arrivalMs: 0, tickMs: 60_000 },
    })
    expect(screen.getByLabelText('Loading your mail')).toBeTruthy()
    expect(await screen.findByRole('link', { name: 'Subject 0' }, WAIT)).toBeTruthy()
    expect(screen.queryByLabelText('Loading your mail')).toBeNull()
  })

  it('lists what carries a label', () => {
    const [first, ...rest] = mailbox(3)
    open('/mail/label/clients', {
      initial: {
        conversations: [{ ...(first as Conversation), labels: ['clients'] }, ...rest],
        arrivals: [],
      },
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Clients' })).toBeTruthy()
    expect(
      within(screen.getByRole('list', { name: 'Clients' }))
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Subject 0'])
  })
})
