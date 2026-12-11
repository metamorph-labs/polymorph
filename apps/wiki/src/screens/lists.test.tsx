import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('Recent changes', () => {
  it('lists what happened, a page at a time', async () => {
    const { container } = open('/activity')
    expect(screen.getByRole('heading', { level: 1, name: 'Recent changes' })).toBeTruthy()
    const table = screen.getByRole('grid', { name: 'What changed in the wiki' })
    expect(within(table).getAllByRole('row').length).toBe(16)
    expect(screen.getByRole('navigation', { name: 'Pages of changes' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('filters by the kind of change and by person, in the address', async () => {
    open('/activity')
    await userEvent.click(screen.getByRole('combobox', { name: 'Kind of change' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Comments' }))
    await vi.waitFor(() => expect(window.location.search).toBe('?kind=commented'))
    const table = await screen.findByRole('grid', { name: 'What changed in the wiki' })
    expect(within(table).getAllByText('Commented on').length).toBe(
      within(table).getAllByRole('row').length - 1,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Clear the filters' }))
    await vi.waitFor(() => expect(window.location.search).toBe(''))
  })

  it('says so when no change fits', () => {
    open('/activity?kind=resolved&by=ines')
    expect(screen.getByRole('heading', { name: 'Nothing matches' })).toBeTruthy()
  })
})

describe('the archive', () => {
  it('lists archived pages and restores one', async () => {
    const { container } = open('/archive')
    const table = screen.getByRole('grid', { name: 'Archived pages' })
    const rows = within(table).getAllByRole('row').length
    expect(rows).toBeGreaterThan(3)
    expect(await faults(container)).toEqual([])
    await userEvent.click(within(table).getAllByRole('button', { name: /^Restore “/ })[0]!)
    expect((await screen.findAllByText(/is back in its space$/)).length).toBeGreaterThan(0)
    expect(
      within(screen.getByRole('grid', { name: 'Archived pages' })).getAllByRole('row').length,
    ).toBe(rows - 1)
  })

  it('deletes for good after a confirmation, and Undo brings the page back', async () => {
    open('/archive')
    const table = screen.getByRole('grid', { name: 'Archived pages' })
    const rows = within(table).getAllByRole('row').length
    await userEvent.click(within(table).getAllByRole('button', { name: /^Delete “/ })[0]!)
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete the page' }))
    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('grid', { name: 'Archived pages' })).getAllByRole('row').length,
      ).toBe(rows - 1),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('grid', { name: 'Archived pages' })).getAllByRole('row').length,
      ).toBe(rows),
    )
  })
})

describe('People', () => {
  it('lists everyone and finds a person by role', async () => {
    const { container } = open('/people')
    expect(screen.getAllByRole('link', { name: /^Open .* profile$/ }).length).toBe(13)
    expect(await faults(container)).toEqual([])
    await userEvent.fill(screen.getByRole('searchbox', { name: 'Find a person' }), 'support lead')
    await vi.waitFor(() =>
      expect(screen.getAllByRole('link', { name: /^Open .* profile$/ }).length).toBe(1),
    )
    await userEvent.fill(
      screen.getByRole('searchbox', { name: 'Find a person' }),
      'support leadzzz',
    )
    expect(await screen.findByRole('heading', { name: 'Nobody by that name' })).toBeTruthy()
  })

  it('opens a profile with what the person wrote and did', async () => {
    const { container } = open('/people/noor')
    expect(screen.getByRole('heading', { level: 1, name: 'Noor Haddad' })).toBeTruthy()
    const pages = screen.getByRole('list', { name: 'Pages Noor Haddad wrote in' })
    expect(within(pages).getAllByRole('link').length).toBeGreaterThan(2)
    await userEvent.click(screen.getByRole('tab', { name: 'Recent activity' }))
    expect(await screen.findByRole('list', { name: 'What Noor Haddad did lately' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('says so when nobody has that address', () => {
    open('/people/nobody')
    expect(screen.getByRole('heading', { level: 1, name: 'Nobody here' })).toBeTruthy()
  })
})

describe('Templates', () => {
  it('lists the templates and starts a page from one', async () => {
    const { container } = open('/templates')
    expect(screen.getByRole('heading', { level: 1, name: 'Templates' })).toBeTruthy()
    expect(screen.getAllByRole('button', { expanded: false }).length).toBeGreaterThan(3)
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('link', { name: 'Use this template' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'New page' })).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).not.toBe('')
  })
})

describe('Help', () => {
  it('holds the keys, the questions and how a page is written', async () => {
    const { container } = open('/help')
    for (const name of ['Keys', 'Questions', 'Writing a page', 'About this demo']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy()
    }
    expect(screen.getByRole('table', { name: 'Keyboard shortcuts' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Where do my drafts go?' }))
    expect(await screen.findByText(/A draft is kept a moment after each change/)).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })
})
