import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('a page being read', () => {
  it('shows where it sits, who wrote it, its words and what it cites', async () => {
    const { container } = open('/pages/eng-incident')
    expect(screen.getByRole('heading', { level: 1, name: 'Incident response' })).toBeTruthy()
    const crumbs = screen.getByRole('navigation', { name: 'Where this page sits' })
    expect(within(crumbs).getByRole('link', { name: 'Engineering' })).toBeTruthy()
    expect(within(crumbs).getByRole('link', { name: 'Operations' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Severity' })).toBeTruthy()
    expect(screen.getAllByRole('table').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { level: 2, name: 'Sources' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('lists the page’s headings beside it', () => {
    open('/pages/eng-incident')
    const contents = screen.getByRole('navigation', { name: 'On this page' })
    const links = within(contents).getAllByRole('link')
    expect(links.length).toBeGreaterThan(3)
    expect(links[0]?.getAttribute('href')).toBe('#declare-early')
  })

  it('stars and follows, and says what that does', async () => {
    open('/pages/des-maps')
    const star = screen.getByRole('button', { name: 'Star' })
    expect(star.getAttribute('aria-pressed')).toBe('false')
    await userEvent.click(star)
    expect(await screen.findByText('Starred. It is on your home page.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Star' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'Follow' }))
    expect(screen.getByRole('button', { name: 'Follow' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('opens the comments, takes a reply and resolves the thread with a way back', async () => {
    open('/pages/eng-incident')
    await userEvent.click(screen.getByRole('button', { name: /^Comments/ }))
    const drawer = await screen.findByRole('dialog', { name: 'Comments' })
    expect(within(drawer).getByText(/Is five minutes realistic/)).toBeTruthy()
    await userEvent.click(within(drawer).getAllByRole('button', { name: 'Reply' })[0]!)
    await userEvent.click(await within(drawer).findByRole('textbox', { name: 'Your reply' }))
    await userEvent.keyboard('Seven is fine with a reason.')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Send reply' }))
    expect(await within(drawer).findByText('Seven is fine with a reason.')).toBeTruthy()
    await userEvent.click(within(drawer).getAllByRole('button', { name: 'Resolve' })[0]!)
    expect(await screen.findByText('Thread resolved')).toBeTruthy()
    expect(within(drawer).getByRole('button', { name: /Resolved threads \(2\)/ })).toBeTruthy()
    // The drawer is modal, so the toast beside it is hidden from the roles a reader's tools see.
    await userEvent.click(await screen.findByRole('button', { name: 'Undo', hidden: true }))
    expect(
      await within(drawer).findByRole('button', { name: /Resolved threads \(1\)/ }),
    ).toBeTruthy()
  })

  it('opens the thread of the words a reader presses', async () => {
    open('/pages/eng-incident')
    await userEvent.click(screen.getByText('acknowledge the page within five minutes'))
    const drawer = await screen.findByRole('dialog', { name: 'Comments' })
    expect(within(drawer).getByText('The one you opened')).toBeTruthy()
  })

  it('moves a page to the archive, and Undo puts it back', async () => {
    open('/pages/des-icons')
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to the archive' }))
    expect(await screen.findByText(/This page was moved to the archive/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeTruthy()
  })

  it('deletes a page only after a confirmation, and leaves for its space', async () => {
    open('/pages/des-icons')
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete for good…' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete the page' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Design' })).toBeTruthy()
    expect(screen.queryByRole('treeitem', { name: /Icons/ })).toBeNull()
  })

  it('moves a page under another through the dialog', async () => {
    open('/pages/des-icons')
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move…' }))
    const dialog = await screen.findByRole('dialog', { name: /^Move/ })
    expect(
      within(dialog).getByRole('button', { name: 'Move the page' }).hasAttribute('disabled'),
    ).toBe(true)
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Space' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Sandbox' }))
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Move the page' }))
    const crumbs = await screen.findByRole('navigation', { name: 'Where this page sits' })
    await vi.waitFor(() =>
      expect(within(crumbs).getByRole('link', { name: 'Sandbox' })).toBeTruthy(),
    )
  })

  it('says a page failed to load, and loads it on a second try', async () => {
    open('/pages/hb-vendors')
    expect(screen.getByText('This page did not load')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('navigation', { name: 'Where this page sits' })).toBeTruthy()
    expect(screen.queryByText('This page did not load')).toBeNull()
  })

  it('reads an old version under a notice, with the way to the current one', async () => {
    open('/pages/eng-incident?v=1')
    expect(screen.getByText(/You are reading version 1 of/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Read the current version' }))
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeTruthy()
  })

  it('says so when no page has that address', () => {
    open('/pages/no-such-page')
    expect(screen.getByRole('heading', { level: 1, name: 'No page here' })).toBeTruthy()
  })
})
