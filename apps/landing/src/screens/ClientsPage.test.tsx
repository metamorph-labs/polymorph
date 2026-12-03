import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { marta, withAccount } from '../test/fixtures'
import { CLIENTS } from '../words/app'
import { clientFaults } from './ClientsPage'

const words = CLIENTS
const start = () => withAccount({ ...marta(), tour: 'finished' })

describe('Clients', () => {
  it('draws every client with what they were invoiced, with no fault', async () => {
    const { container } = open('/app/clients', { initial: start() })
    expect(screen.getByRole('heading', { level: 1, name: words.title })).toBeTruthy()
    const table = screen.getByRole('grid', { name: words.table })
    expect(within(table).getAllByRole('row').length).toBe(marta().clients.length + 1)
    expect(await faults(container)).toEqual([])
  })

  it('adds a client, refusing a name that is taken', async () => {
    open('/app/clients', { initial: start() })
    await userEvent.click(screen.getByRole('button', { name: words.new }))
    const form = await screen.findByRole('dialog', { name: words.editor.new })
    const name = within(form).getByRole('textbox', { name: words.editor.name.label })
    await userEvent.fill(name, marta().clients[0]!.name)
    await userEvent.click(within(form).getByRole('button', { name: words.editor.save }))
    expect(await within(form).findByText(words.editor.name.taken)).toBeTruthy()
    await userEvent.fill(name, 'Harbour Books')
    await userEvent.click(within(form).getByRole('button', { name: words.editor.save }))
    expect(await screen.findByText(words.saved)).toBeTruthy()
    expect(await screen.findByText(words.description(marta().clients.length + 1))).toBeTruthy()
  })

  it('finds a client by a word', async () => {
    open('/app/clients', { initial: start() })
    const client = marta().clients[3]!
    await userEvent.fill(screen.getByRole('searchbox', { name: words.search.label }), client.name)
    expect(await screen.findByText(words.count(1, marta().clients.length))).toBeTruthy()
  })
})

describe('clientFaults', () => {
  const draft = { id: null, name: 'Harbour Books', contact: '', email: '', city: '' }
  it('passes a name alone', () => {
    expect(clientFaults(draft, marta().clients)).toEqual({})
  })
  it('refuses an empty name and a bad address', () => {
    expect(clientFaults({ ...draft, name: ' ', email: 'x@' }, [])).toEqual({
      name: words.editor.name.missing,
      email: words.editor.email.invalid,
    })
  })
})
