import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { THEMES } from '../theme'

const root = document.documentElement

describe('Settings', () => {
  it('links its four pages, with the open one marked', async () => {
    const { container } = open('/settings')
    const sections = screen.getByRole('navigation', { name: 'Settings sections' })
    expect(
      within(sections)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Appearance', 'Studio', 'Team', 'Your data'])
    expect(
      within(sections).getByRole('link', { name: 'Appearance' }).getAttribute('aria-current'),
    ).toBe('page')
    expect(await faults(container)).toEqual([])
    await userEvent.click(within(sections).getByRole('link', { name: 'Team' }))
    expect(await screen.findByText('Sign out and pick another stand-in account.')).toBeTruthy()
    expect(screen.getAllByRole('article')).toHaveLength(5)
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

  it('switches the mode and the spacing on the whole document', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    await vi.waitFor(() => expect(root.getAttribute('data-mode')).toBe('dark'))
    await userEvent.click(screen.getByRole('radio', { name: 'Light' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Tight' }))
    await vi.waitFor(() => expect(root.getAttribute('data-density')).toBe('compact'))
    const spacing = screen.getByRole('radiogroup', { name: 'Spacing' })
    await userEvent.click(within(spacing).getByRole('radio', { name: 'Device' }))
    await vi.waitFor(() => expect(root.getAttribute('data-density')).not.toBe('compact'))
  })

  it('changes how many pictures the library shows on a page', async () => {
    const { container } = open('/settings/studio')
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('combobox', { name: 'Pictures on a page' }))
    await userEvent.click(await screen.findByRole('option', { name: '12 pictures' }))
    await userEvent.click(await screen.findByRole('link', { name: /^Library/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Library' })).toBeTruthy()
    expect(screen.getAllByRole('article')).toHaveLength(12)
  })

  it('resets the demo data after a confirmation', async () => {
    const { container } = open('/settings/data')
    expect(await faults(container)).toEqual([])
    expect(screen.getByRole('meter', { name: 'Room used by added files' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reset the demo data' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the demo data?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset' }))
    expect(await screen.findByText('The studio is back as it started.')).toBeTruthy()
  })
})
