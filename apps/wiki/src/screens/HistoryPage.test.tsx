import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('a page’s history', () => {
  it('lists every version, newest first, and asks for a pick', async () => {
    const { container } = open('/pages/eng-incident/history')
    expect(
      screen.getByRole('heading', { level: 1, name: 'History of “Incident response”' }),
    ).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Versions, newest first' })
    const links = within(list).getAllByRole('link')
    expect(links.length).toBe(5)
    expect(links[0]?.textContent).toContain('Version 5')
    expect(screen.getByRole('heading', { name: 'Pick a version' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('shows what a version changed against the one before, or any other', async () => {
    const { container } = open('/pages/eng-incident/history/3')
    expect(screen.getByRole('heading', { level: 2, name: 'Version 3' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Compare with' }).textContent).toContain(
      'Version 2',
    )
    expect(screen.getByRole('region', { name: 'Changes from Version 2 to Version 3' })).toBeTruthy()
    await userEvent.click(screen.getByRole('combobox', { name: 'Compare with' }))
    await userEvent.click(await screen.findByRole('option', { name: /^Version 5/ }))
    expect(
      await screen.findByRole('region', { name: 'Changes from Version 3 to Version 5' }),
    ).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('restores an old version as a new one, after a confirmation', async () => {
    open('/pages/eng-incident/history/2')
    await userEvent.click(screen.getByRole('button', { name: 'Restore this version' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Restore it' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Version 6' })).toBeTruthy()
    expect(screen.getAllByText('Restored version 2.').length).toBe(2)
    expect(screen.getByText('This is what the page shows now.')).toBeTruthy()
  })

  it('reads an old version from its entry', async () => {
    open('/pages/eng-incident/history/2')
    await userEvent.click(screen.getByRole('link', { name: 'Read this version' }))
    expect(await screen.findByText(/You are reading version 2 of 5/)).toBeTruthy()
  })
})
