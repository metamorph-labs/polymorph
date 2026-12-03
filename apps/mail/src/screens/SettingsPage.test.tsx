import { screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { open } from '../test/open'
import { THEMES } from '../theme'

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

const root = document.documentElement

describe('General settings', () => {
  it('holds the profile, the appearance, the mail, the demo and the session', () => {
    open('/settings')
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeTruthy()
    for (const group of ['Profile', 'Appearance', 'Mail', 'Demo', 'Session']) {
      expect(screen.getByRole('heading', { level: 2, name: group })).toBeTruthy()
    }
  })

  it('links the four settings pages, with this one marked', () => {
    open('/settings')
    const sections = screen.getByRole('navigation', { name: 'Settings sections' })
    const links = within(sections).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'General',
      'Labels',
      'Signatures and replies',
      'Filters',
    ])
    expect(
      within(sections).getByRole('link', { name: 'General' }).getAttribute('aria-current'),
    ).toBe('page')
  })

  it('renames the person', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Change your display name' }))
    const field = await screen.findByRole('textbox', { name: 'Display name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Maya O.{Enter}')
    expect(await screen.findByText('Display name saved')).toBeTruthy()
    expect(screen.getByText('Signed in as Maya O.')).toBeTruthy()
  })

  it('shows both addresses, each with a way to copy it', () => {
    open('/settings')
    expect(screen.getByRole('button', { name: 'Copy your work address' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy your personal address' })).toBeTruthy()
  })

  it('offers each theme the build compiled', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('combobox', { name: 'Theme' }))
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual(
      expect.arrayContaining(THEMES.map((theme) => theme.label)),
    )
    await userEvent.keyboard('{Escape}')
  })

  it('switches the mode on the whole document', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(root.getAttribute('data-mode')).toBe('dark')
    await userEvent.click(screen.getByRole('radio', { name: 'System' }))
  })

  it('sets the density on the whole document, and Default gives it back to the theme', async () => {
    open('/settings')
    const density = screen.getByRole('radiogroup', { name: 'Density' })
    await userEvent.click(within(density).getByRole('radio', { name: 'Compact' }))
    await vi.waitFor(() => expect(root.getAttribute('data-density')).toBe('compact'))
    await userEvent.click(within(density).getByRole('radio', { name: 'Default' }))
    await vi.waitFor(() => expect(root.getAttribute('data-density')).toBeNull())
  })

  it('changes how long a sent message waits', async () => {
    open('/settings')
    const undo = screen.getByRole('combobox', { name: 'Undo send' })
    await userEvent.click(undo)
    await userEvent.click(await screen.findByRole('option', { name: '20 seconds' }))
    await vi.waitFor(() => expect(undo.textContent).toContain('20 seconds'))
  })

  it('switches marking as read and the correspondents’ answers', async () => {
    open('/settings')
    for (const name of ['Mark as read when opened', 'Correspondents answer']) {
      const control = screen.getByRole('switch', { name })
      const before = control.getAttribute('aria-checked')
      await userEvent.click(control)
      expect(control.getAttribute('aria-checked')).not.toBe(before)
    }
  })

  it('resets the mailbox after asking', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Change your display name' }))
    const field = await screen.findByRole('textbox', { name: 'Display name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Somebody{Enter}')
    expect(await screen.findByText('Signed in as Somebody')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Reset the mailbox' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the mailbox?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset the mailbox' }))
    expect(await screen.findByText('Your mailbox is back as it started')).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByText('Signed in as Somebody')).toBeNull())
  })

  it('keeps the mailbox when the person says so, and gives focus back', async () => {
    open('/settings')
    const reset = screen.getByRole('button', { name: 'Reset the mailbox' })
    await userEvent.click(reset)
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the mailbox?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep my changes' }))
    await vi.waitFor(() => expect(document.activeElement).toBe(reset))
  })

  it('signs out after asking, and shows the sign-in page', async () => {
    open('/settings')
    const signOuts = screen.getAllByRole('button', { name: 'Sign out' })
    await userEvent.click(signOuts[signOuts.length - 1] as HTMLElement)
    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out of Sorrel?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    await vi.waitFor(() => expect(window.location.pathname).toBe('/sign-in'))
  })

  it('stays signed in when the person says so', async () => {
    open('/settings')
    const signOuts = screen.getAllByRole('button', { name: 'Sign out' })
    await userEvent.click(signOuts[signOuts.length - 1] as HTMLElement)
    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out of Sorrel?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stay signed in' }))
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(window.location.pathname).toBe('/settings')
  })

  it('has no serious accessibility faults', async () => {
    const { container } = open('/settings')
    expect(await faults(container)).toEqual([])
  })
})
