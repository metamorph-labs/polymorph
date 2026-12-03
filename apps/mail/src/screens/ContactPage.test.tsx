import { screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { Contact, Conversation } from '../data/types'
import { navigate, paths } from '../router'
import { conversation, IDA as IDA_PARTY, ME, message, OMAR as OMAR_PARTY } from '../test/make'
import { open } from '../test/open'

/**
 * The serious and critical faults axe finds in what a test drew. Contrast is left to the theme's
 * law (`packages/theme/src/laws.test.ts`), which measures every pairing in both modes.
 */
async function faults(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    resultTypes: ['violations'],
    rules: { 'color-contrast': { enabled: false } },
  })
  return result.violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id }) => id)
}

const IDA: Contact = {
  id: 'ida',
  name: 'Ida Brandt',
  email: IDA_PARTY.email,
  company: 'Northlight',
  role: 'Architect',
  phone: '+44 20 7946 0101',
  notes: '',
  favourite: false,
  kind: 'work',
}

const OMAR: Contact = {
  ...IDA,
  id: 'omar',
  name: OMAR_PARTY.name,
  email: OMAR_PARTY.email,
  role: 'Engineer',
  phone: '',
}

/**
 * Ida wrote one conversation and was written to in a newer one. A third from her is in the
 * trash, and a fourth is Omar's alone.
 */
const MAIL: Conversation[] = [
  conversation('c1', {
    subject: 'Site drawings',
    messages: [message('c1-1', { at: '2026-03-02T09:00:00.000Z' })],
  }),
  conversation('c2', {
    subject: 'Roof detail',
    messages: [
      message('c2-1', {
        from: ME,
        to: [IDA_PARTY],
        at: '2026-03-03T09:00:00.000Z',
        state: 'sent',
      }),
    ],
  }),
  conversation('c3', { subject: 'Old invoice', place: 'trash' }),
  conversation('c4', {
    subject: 'Steel order',
    messages: [message('c4-1', { from: OMAR_PARTY })],
  }),
]

const openIda = (conversations: Conversation[] = MAIL) =>
  open('/contacts/ida', { initial: { contacts: [IDA, OMAR], conversations } })

const mailList = () => screen.getByRole('list', { name: 'Mail with Ida' })

const threads = () =>
  within(mailList())
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))

describe('A contact', () => {
  it('shows who they are, with their details beside', () => {
    openIda()
    expect(screen.getByRole('heading', { level: 1, name: 'Ida Brandt' })).toBeTruthy()
    expect(screen.getByText('Architect at Northlight')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Details' })).toBeTruthy()
    expect(screen.getByText('+44 20 7946 0101')).toBeTruthy()
  })

  it('lists the mail with them, newest first, and leaves out the trash', () => {
    openIda()
    expect(threads()).toEqual([paths.thread('c2'), paths.thread('c1')])
  })

  it('shows ten conversations at first, and ten more on request', async () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      conversation(`m${index}`, {
        subject: `Snag list ${index + 1}`,
        messages: [
          message(`m${index}-1`, {
            at: `2026-02-${String(index + 10).padStart(2, '0')}T09:00:00.000Z`,
          }),
        ],
      }),
    )
    openIda(many)
    expect(threads()).toHaveLength(10)
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    await vi.waitFor(() => expect(threads()).toHaveLength(12))
  })

  it('says so when there is no mail with them', () => {
    openIda([])
    expect(
      screen.getByText('You and Ida have not written to each other yet. Write a message to start.'),
    ).toBeTruthy()
  })

  it('opens a conversation from the list', async () => {
    openIda()
    await userEvent.click(within(mailList()).getAllByRole('link')[0] as HTMLElement)
    await vi.waitFor(() => expect(window.location.pathname).toBe(paths.thread('c2')))
  })

  it('goes back to the contacts', async () => {
    openIda()
    await userEvent.click(screen.getByRole('button', { name: 'Back to contacts' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Contacts' })).toBeTruthy()
  })

  it('writes a message to them', async () => {
    openIda()
    await userEvent.click(screen.getByRole('button', { name: 'Write a message' }))
    await vi.waitFor(() => expect(window.location.pathname).toMatch(/^\/compose\//))
  })

  it('marks them a favourite, and says so', async () => {
    openIda()
    const favourite = screen.getByRole('button', { name: 'Favourite' })
    expect(favourite.getAttribute('aria-pressed')).toBe('false')
    await userEvent.click(favourite)
    expect(await screen.findByText('Ida Brandt is a favourite now')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Favourite' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
  })

  it('keeps notes about them once focus leaves the field', async () => {
    openIda()
    const notes = screen.getByRole('textbox', { name: 'Notes about Ida Brandt' })
    await userEvent.type(notes, 'Prefers a call before nine.')
    await userEvent.tab()
    expect(await screen.findByText('Notes saved')).toBeTruthy()
    navigate(paths.contacts)
    await userEvent.click(await screen.findByRole('link', { name: 'Ida Brandt' }))
    const again = await screen.findByRole('textbox', { name: 'Notes about Ida Brandt' })
    expect((again as HTMLTextAreaElement).value).toBe('Prefers a call before nine.')
  })

  it('edits them in the dialog the list adds with', async () => {
    openIda()
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Ida Brandt' })
    const role = within(dialog).getByRole('textbox', { name: 'Role' })
    await userEvent.clear(role)
    await userEvent.type(role, 'Lead architect')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Lead architect at Northlight')).toBeTruthy()
    expect(await screen.findByText('Changes to Ida Brandt saved')).toBeTruthy()
  })

  it('refuses an address another contact has', async () => {
    openIda()
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Ida Brandt' })
    const email = within(dialog).getByRole('textbox', { name: 'Email address' })
    await userEvent.clear(email)
    await userEvent.type(email, OMAR_PARTY.email)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(within(dialog).getByText('Omar Haddad already has this address.')).toBeTruthy()
  })

  it('deletes them after asking, and Undo brings them back', async () => {
    openIda()
    await userEvent.click(screen.getByRole('button', { name: 'More for Ida Brandt' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete contact' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Ida Brandt?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete contact' }))
    await vi.waitFor(() => expect(window.location.pathname).toBe(paths.contacts))
    expect(await screen.findByText('Ida Brandt deleted')).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByRole('link', { name: 'Ida Brandt' })).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('link', { name: 'Ida Brandt' })).toBeTruthy()
  })

  it('keeps them when the person says so', async () => {
    openIda()
    await userEvent.click(screen.getByRole('button', { name: 'More for Ida Brandt' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete contact' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Ida Brandt?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep them' }))
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(screen.getByRole('heading', { level: 1, name: 'Ida Brandt' })).toBeTruthy()
  })

  it('says when a contact does not exist, and leads back to the others', async () => {
    open('/contacts/nobody', { initial: { contacts: [IDA, OMAR], conversations: MAIL } })
    expect(screen.getByRole('heading', { level: 1, name: 'Contact not found' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'There is no one at this address' })).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'See all contacts' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Contacts' })).toBeTruthy()
  })

  it('has no serious accessibility faults', async () => {
    const { container } = openIda()
    expect(await faults(container)).toEqual([])
  })
})
