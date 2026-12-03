import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

const STORED = 'brindle:wiki:1'
const stored = () =>
  JSON.parse(window.localStorage.getItem(STORED) ?? '{}') as {
    accounts: { personId: string; drafts: Record<string, { title: string }> }[]
  }

describe('editing a page', () => {
  it('opens with the published page and cannot publish what has not changed', async () => {
    const { container } = open('/pages/des-icons/edit')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Edit “Icons and route symbols”' }),
    ).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe(
      'Icons and route symbols',
    )
    expect(await screen.findByRole('textbox', { name: 'The page' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Publish…' }).hasAttribute('disabled')).toBe(true)
    expect(await faults(container)).toEqual([])
  })

  it('keeps a draft a moment after a change', async () => {
    open('/pages/des-icons/edit')
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), ', drawn')
    expect(await screen.findByText('Draft kept')).toBeTruthy()
    await vi.waitFor(() => {
      const mine = stored().accounts.find((account) => account.personId === 'priya')
      expect(mine?.drafts['des-icons']?.title).toBe('Icons and route symbols, drawn')
    })
    expect(screen.getByRole('button', { name: 'Discard the draft' })).toBeTruthy()
  })

  it('publishes a new version with a note, and the history holds it', async () => {
    open('/pages/des-icons/edit')
    await userEvent.click(await screen.findByRole('textbox', { name: 'The page' }))
    await userEvent.keyboard('A new opening line. ')
    await userEvent.click(screen.getByRole('button', { name: 'Publish…' }))
    const dialog = await screen.findByRole('dialog', { name: 'Publish this version' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }))
    expect(await within(dialog).findByText('Say what changed, in a few words.')).toBeTruthy()
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: /What changed/ }),
      'Added an opening line',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }))
    expect(await screen.findByText('“Icons and route symbols” is published')).toBeTruthy()
    expect(await screen.findByRole('link', { name: /^Version \d+$/ })).toBeTruthy()
    expect(screen.getByText(/A new opening line\./)).toBeTruthy()
  })

  it('previews the page as it will read', async () => {
    open('/pages/des-language/edit')
    await userEvent.click(screen.getByRole('tab', { name: 'Preview' }))
    const panel = await screen.findByRole('tabpanel', { name: 'Preview' })
    expect(within(panel).getAllByRole('table').length).toBe(2)
    expect(within(panel).getByRole('heading', { name: 'Voice' })).toBeTruthy()
  })

  it('adds a source to cite', async () => {
    open('/pages/des-icons/edit')
    await userEvent.click(screen.getByRole('button', { name: 'Add a source' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add a source' })
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: /What it is called/ }),
      'Icon audit',
    )
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: /Where it is kept/ }),
      'Design drive',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add the source' }))
    const list = await screen.findByRole('list', { name: 'The sources of this page' })
    expect(within(list).getByText('1. Icon audit')).toBeTruthy()
  })

  it('discards a draft after a confirmation', async () => {
    open('/pages/eng-runbook-db/edit')
    await userEvent.click(screen.getByRole('button', { name: 'Discard the draft' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Discard the draft' }))
    expect(await screen.findByText('Draft discarded')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeTruthy()
  })
})

describe('a new page', () => {
  it('asks for a title and words before it publishes', async () => {
    const { container } = open('/new')
    await userEvent.click(screen.getByRole('button', { name: 'Publish the page' }))
    expect(await screen.findByText('Give the page a title before you publish.')).toBeTruthy()
    expect(screen.getByText('Write something before you publish.')).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('starts from a template and lands in the space that was asked for', async () => {
    open('/new?space=sandbox&template=decision')
    const title = screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement
    expect(title.value).not.toBe('')
    await userEvent.clear(title)
    await userEvent.type(title, 'Keep the night bus')
    await userEvent.click(screen.getByRole('button', { name: 'Publish the page' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Keep the night bus' }),
    ).toBeTruthy()
    const crumbs = screen.getByRole('navigation', { name: 'Where this page sits' })
    expect(within(crumbs).getByRole('link', { name: 'Sandbox' })).toBeTruthy()
  })
})
