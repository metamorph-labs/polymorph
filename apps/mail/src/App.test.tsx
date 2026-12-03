import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from './test/axe'
import { NOW, seedFor } from './test/fixtures'
import { open } from './test/open'

const WAIT = { timeout: 3000 }
const path = () => window.location.pathname
const QUIET = { conversations: [], drafts: [], arrivals: [] }

describe('Sorrel', () => {
  it('asks who to sign in as, and opens that mailbox', async () => {
    const { container } = open('/mail/starred', { initial: { signedIn: false } })
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Sorrel' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByText(/Theo Lindqvist/))
    await userEvent.click(screen.getByRole('button', { name: 'Open the mailbox' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Starred' }, WAIT)).toBeTruthy()
    expect(screen.getByText('Theo Lindqvist')).toBeTruthy()
  })

  it('names the folders, the labels and the other areas in its navigation', () => {
    open('/mail/inbox', { initial: QUIET })
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    for (const name of ['Inbox', 'Starred', 'Snoozed', 'Sent', 'Trash', 'Contacts', 'Settings']) {
      expect(within(nav).getByRole('link', { name: new RegExp(`^${name}`) })).toBeTruthy()
    }
    expect(within(nav).getByRole('link', { name: 'Clients' })).toBeTruthy()
  })

  it('goes anywhere from the command palette', async () => {
    open('/mail/inbox', { initial: QUIET })
    await userEvent.keyboard('{Control>}k{/Control}')
    const palette = await screen.findByRole('dialog', { name: 'Command palette' }, WAIT)
    await userEvent.keyboard('Archive')
    await userEvent.click(await within(palette).findByRole('option', { name: /Archive/ }))
    await vi.waitFor(() => expect(path()).toBe('/mail/archive'))
  })

  it('lists its keys on ?, and goes to an area on G then a letter', async () => {
    open('/mail/inbox', { initial: QUIET })
    await userEvent.keyboard('?')
    const keys = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' }, WAIT)
    expect(within(keys).getByText('Next conversation')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.keyboard('gc')
    await vi.waitFor(() => expect(path()).toBe('/contacts'))
  })

  it('says the out-of-office reply is on, and turns it off', async () => {
    const preferences = seedFor('maya').preferences
    open('/mail/inbox', {
      initial: {
        ...QUIET,
        preferences: {
          ...preferences,
          outOfOffice: {
            ...preferences.outOfOffice,
            on: true,
            start: NOW.slice(0, 10),
            end: '2026-03-10',
          },
        },
      },
    })
    expect(screen.getByText(/Your out-of-office reply is on until/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Turn it off' }))
    await vi.waitFor(() =>
      expect(screen.queryByText(/Your out-of-office reply is on until/)).toBeNull(),
    )
  })

  it('signs out from the account menu', async () => {
    open('/mail/inbox', { initial: QUIET })
    await userEvent.click(screen.getByRole('button', { name: 'Your account' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Sorrel' }, WAIT)).toBeTruthy()
  })

  it('says when an address names nothing', () => {
    open('/nowhere', { initial: QUIET })
    expect(screen.getByRole('heading', { name: 'Nothing at this address' })).toBeTruthy()
  })
})
