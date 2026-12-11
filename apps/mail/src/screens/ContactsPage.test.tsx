import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { Contact } from '../data/types'
import { conversation, message } from '../test/make'
import { faults } from '../test/axe'
import { open } from '../test/open'

function contact(id: string, name: string, patch: Partial<Contact> = {}): Contact {
  return {
    id,
    name,
    email: `${id}@northlight.example`,
    company: 'Northlight',
    role: 'Architect',
    phone: '',
    notes: '',
    favourite: false,
    kind: 'work',
    ...patch,
  }
}

const IDA = contact('ida', 'Ida Brandt', { favourite: true })
const OMAR = contact('omar', 'Omar Haddad', { role: 'Engineer' })
const ELENA = contact('elena', 'Elena Duarte', {
  email: 'elena@teaselcafe.example',
  company: 'Teasel Café',
  role: 'Owner',
  kind: 'personal',
})

/** Ida wrote this morning. Nobody else has written. */
const MAIL = [
  conversation('c1', { messages: [message('c1-1', { at: '2026-03-04T09:00:00.000Z' })] }),
]

const openContacts = (contacts: Contact[] = [OMAR, ELENA, IDA]) =>
  open('/contacts', { initial: { contacts, conversations: MAIL } })

const table = () => screen.getByRole('grid', { name: 'Contacts' })

/** The names the table shows, in its order. */
const names = () =>
  within(table())
    .getAllByRole('link')
    .map((link) => link.textContent)

const row = (name: string) => within(table()).getByRole('row', { name: new RegExp(name) })

describe('Contacts', () => {
  it('lists every contact by name, with their company, role and address', () => {
    openContacts()
    expect(screen.getByRole('heading', { level: 1, name: 'Contacts' })).toBeTruthy()
    expect(names()).toEqual(['Elena Duarte', 'Ida Brandt', 'Omar Haddad'])
    expect(within(row('Omar Haddad')).getByText('Engineer')).toBeTruthy()
    expect(within(row('Omar Haddad')).getByText('omar@northlight.example')).toBeTruthy()
    expect(within(row('Elena Duarte')).getByText('Teasel Café')).toBeTruthy()
  })

  it('says when each contact last wrote, and "Not yet" for one who never has', () => {
    openContacts()
    expect(within(row('Omar Haddad')).getByText('Not yet')).toBeTruthy()
    expect(within(row('Ida Brandt')).queryByText('Not yet')).toBeNull()
  })

  it('marks a favourite in its row', () => {
    openContacts()
    expect(within(row('Ida Brandt')).getByRole('img', { name: 'Favourite' })).toBeTruthy()
    expect(within(row('Omar Haddad')).queryByRole('img', { name: 'Favourite' })).toBeNull()
  })

  it('sorts by a column, and the other way on a second press', async () => {
    openContacts()
    await userEvent.click(screen.getByRole('button', { name: 'Name' }))
    expect(names()).toEqual(['Omar Haddad', 'Ida Brandt', 'Elena Duarte'])
    // Someone who has never written sorts after everyone who has.
    await userEvent.click(screen.getByRole('button', { name: 'Last heard from' }))
    expect(names()).toEqual(['Ida Brandt', 'Elena Duarte', 'Omar Haddad'])
  })

  it('finds a contact by name, company or address, and counts what it found', async () => {
    openContacts()
    const search = screen.getByRole('searchbox', { name: 'Search contacts' })
    await userEvent.fill(search, 'teasel')
    await vi.waitFor(() => expect(names()).toEqual(['Elena Duarte']))
    expect(screen.getByText('1 of 3 people')).toBeTruthy()
    await userEvent.fill(search, 'omar@')
    await vi.waitFor(() => expect(names()).toEqual(['Omar Haddad']))
  })

  it('narrows the list to one company', async () => {
    openContacts()
    // Chosen with the keys: the open list's popup is hidden from roles, so a role query cannot
    // find its options.
    const company = screen.getByRole('combobox', { name: 'Company' })
    await userEvent.click(company)
    await userEvent.type(company, 'North')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await vi.waitFor(() => expect(names()).toEqual(['Ida Brandt', 'Omar Haddad']))
    expect((company as HTMLInputElement).value).toBe('Northlight')
  })

  it('shows work, personal or favourite contacts only', async () => {
    openContacts()
    const show = screen.getByRole('radiogroup', { name: 'Show' })
    await userEvent.click(within(show).getByRole('radio', { name: 'Personal' }))
    expect(names()).toEqual(['Elena Duarte'])
    await userEvent.click(within(show).getByRole('radio', { name: 'Favourites' }))
    expect(names()).toEqual(['Ida Brandt'])
  })

  it('says when no one matches, and clears the filters from there', async () => {
    openContacts()
    await userEvent.fill(screen.getByRole('searchbox', { name: 'Search contacts' }), 'zzz')
    expect(await screen.findByRole('heading', { name: 'No one matches' })).toBeTruthy()
    const clears = screen.getAllByRole('button', { name: 'Clear filters' })
    await userEvent.click(clears[clears.length - 1] as HTMLElement)
    await vi.waitFor(() => expect(names()).toHaveLength(3))
  })

  it('shows twenty-five contacts a page', async () => {
    const many = Array.from({ length: 30 }, (_, index) => {
      const number = String(index + 1).padStart(2, '0')
      return contact(`person-${number}`, `Person ${number}`)
    })
    openContacts(many)
    expect(names()).toHaveLength(25)
    const pages = screen.getByRole('navigation', { name: 'Pages of contacts' })
    await userEvent.click(within(pages).getByRole('button', { name: 'Next' }))
    await vi.waitFor(() => expect(names()).toHaveLength(5))
    expect(names()[0]).toBe('Person 26')
  })

  it('opens a contact from its name', async () => {
    openContacts()
    await userEvent.click(within(table()).getByRole('link', { name: 'Omar Haddad' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Omar Haddad' })).toBeTruthy()
    expect(window.location.pathname).toBe('/contacts/omar')
  })

  it('opens a contact from anywhere in its row', async () => {
    openContacts()
    await userEvent.click(within(row('Elena Duarte')).getByText('elena@teaselcafe.example'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Elena Duarte' })).toBeTruthy()
  })

  it('adds a contact and opens it', async () => {
    openContacts()
    await userEvent.click(screen.getByRole('button', { name: 'New contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    await userEvent.fill(within(dialog).getByRole('textbox', { name: 'Name' }), 'Rory Callan')
    await userEvent.fill(
      within(dialog).getByRole('textbox', { name: 'Email address' }),
      'rory@northfoldtimber.example',
    )
    await userEvent.fill(within(dialog).getByRole('textbox', { name: 'Company' }), 'Northfold')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Rory Callan' })).toBeTruthy()
    expect(await screen.findByText('Rory Callan is in your contacts')).toBeTruthy()
  })

  it('refuses a contact with no name, and puts the cursor in the name', async () => {
    openContacts()
    await userEvent.click(screen.getByRole('button', { name: 'New contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    expect(await within(dialog).findByText('Give them a name.')).toBeTruthy()
    expect(
      within(dialog).getByText('Enter their email address, such as name@example.com.'),
    ).toBeTruthy()
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(within(dialog).getByRole('textbox', { name: 'Name' })),
    )
  })

  it('refuses an address that is not one', async () => {
    openContacts()
    await userEvent.click(screen.getByRole('button', { name: 'New contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    await userEvent.fill(within(dialog).getByRole('textbox', { name: 'Name' }), 'Rory Callan')
    await userEvent.fill(
      within(dialog).getByRole('textbox', { name: 'Email address' }),
      'rory.northfold',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    expect(
      await within(dialog).findByText(
        '“rory.northfold” is not an email address. Check it for a typo.',
      ),
    ).toBeTruthy()
  })

  it('refuses an address another contact has, and names them', async () => {
    openContacts()
    await userEvent.click(screen.getByRole('button', { name: 'New contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    await userEvent.fill(within(dialog).getByRole('textbox', { name: 'Name' }), 'Ida B.')
    await userEvent.fill(
      within(dialog).getByRole('textbox', { name: 'Email address' }),
      'IDA@northlight.example',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    expect(await within(dialog).findByText('Ida Brandt already has this address.')).toBeTruthy()
  })

  it('leaves the list as it was when the dialog is cancelled', async () => {
    openContacts()
    const add = screen.getByRole('button', { name: 'New contact' })
    // Opened from the keyboard. WebKit leaves a pressed button unfocused, so a dialog a pointer
    // opened has no button to give focus back to.
    add.focus()
    await userEvent.keyboard('{Enter}')
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    await userEvent.fill(within(dialog).getByRole('textbox', { name: 'Name' }), 'Rory Callan')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await vi.waitFor(() => expect(document.activeElement).toBe(add))
    expect(names()).toEqual(['Elena Duarte', 'Ida Brandt', 'Omar Haddad'])
  })

  it('offers to add the first contact when there are none', async () => {
    open('/contacts', { initial: { contacts: [], conversations: MAIL } })
    expect(screen.getByRole('heading', { name: 'No contacts yet' })).toBeTruthy()
    const adds = screen.getAllByRole('button', { name: 'New contact' })
    await userEvent.click(adds[adds.length - 1] as HTMLElement)
    expect(await screen.findByRole('dialog', { name: 'New contact' })).toBeTruthy()
  })

  it('has no serious accessibility faults', async () => {
    const { container } = openContacts()
    expect(await faults(container)).toEqual([])
  })
})
