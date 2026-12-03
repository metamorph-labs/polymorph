import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { THEMES } from '../theme'

const root = document.documentElement

describe('Settings', () => {
  it('links its three pages, with the open one marked', async () => {
    const { container } = open('/settings')
    const sections = screen.getByRole('navigation', { name: 'Settings sections' })
    expect(
      within(sections)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['General', 'Reading and writing', 'Your data'])
    expect(
      within(sections).getByRole('link', { name: 'General' }).getAttribute('aria-current'),
    ).toBe('page')
    expect(await faults(container)).toEqual([])
    await userEvent.click(within(sections).getByRole('link', { name: 'Reading and writing' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Reading' })).toBeTruthy()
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

  it('switches the mode and the density on the whole document', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(root.getAttribute('data-mode')).toBe('dark')
    await userEvent.click(screen.getByRole('radio', { name: 'System' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Tight' }))
    await vi.waitFor(() => expect(root.getAttribute('data-density')).toBe('compact'))
    await userEvent.click(screen.getByRole('radio', { name: 'Device' }))
    await vi.waitFor(() => expect(root.getAttribute('data-density')).not.toBe('compact'))
  })

  it('hides the table of contents when the person turns it off', async () => {
    const { container } = open('/settings/reading')
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('switch', { name: 'Show the table of contents' }))
    await userEvent.click(screen.getByRole('link', { name: 'Engineering' }))
    await userEvent.click(await screen.findByText('Incident response'))
    await userEvent.click(await screen.findByRole('link', { name: 'Open the page' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Incident response' })).toBeTruthy()
    expect(screen.queryByRole('navigation', { name: 'On this page' })).toBeNull()
  })

  it('resets the demo data after a confirmation', async () => {
    const { container } = open('/archive')
    const table = screen.getByRole('table', { name: 'Archived pages' })
    const rows = within(table).getAllByRole('row').length
    await userEvent.click(within(table).getAllByRole('button', { name: /^Restore “/ })[0]!)
    await userEvent.click(screen.getByRole('link', { name: 'Settings' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Your data' }))
    expect(await faults(container)).toEqual([])
    await userEvent.click(await screen.findByRole('button', { name: 'Reset the demo data' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset everything' }))
    expect(await screen.findByText('The demo is as it started')).toBeTruthy()
    await userEvent.click(await screen.findByRole('link', { name: /^Archive/ }))
    const again = await screen.findByRole('table', { name: 'Archived pages' })
    expect(within(again).getAllByRole('row').length).toBe(rows)
  })
})
