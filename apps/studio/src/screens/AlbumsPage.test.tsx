import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('Albums', () => {
  it('lists the albums, and opens one beside the list', async () => {
    const { container } = open('/albums')
    const list = screen.getByRole('list', { name: 'Albums' })
    expect(within(list).getAllByRole('link')).toHaveLength(12)
    expect(screen.getByRole('heading', { name: 'Pick an album' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(within(list).getByRole('link', { name: /^High ground/ }))
    expect(await screen.findByRole('heading', { name: 'High ground' })).toBeTruthy()
    expect(screen.getAllByRole('article')).toHaveLength(4)
    expect(await faults(container)).toEqual([])
  })

  it('finds an album by name', async () => {
    open('/albums')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Find an album' }), 'kit')
    const list = screen.getByRole('list', { name: 'Albums' })
    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([expect.stringContaining('Kit bag'), expect.stringContaining('Press kit')])
  })

  it('makes an album with a name and an accent colour', async () => {
    open('/albums')
    await userEvent.click(screen.getByRole('button', { name: 'New album' }))
    const drawer = await screen.findByRole('dialog', { name: 'New album' })
    await userEvent.click(within(drawer).getByRole('button', { name: 'Make the album' }))
    expect(await within(drawer).findByText('Give the album a name.')).toBeTruthy()
    expect(await faults(drawer)).toEqual([])
    await userEvent.type(within(drawer).getByRole('textbox', { name: /^Name/ }), 'Winter swims')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Make the album' }))
    expect(await screen.findByText('“Winter swims” is ready.')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Winter swims' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'No pictures in this album yet' })).toBeTruthy()
  })

  it('shows an album with no pictures as empty', () => {
    open('/albums/scans')
    expect(screen.getByRole('heading', { name: 'No pictures in this album yet' })).toBeTruthy()
  })

  it('deletes an album, leaves its pictures, and brings it back on Undo', async () => {
    open('/albums/high-ground')
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete the album' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete “High ground”?' })
    expect(within(dialog).getByText(/Its 4 pictures stay in the library/)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete the album' }))
    expect(await screen.findByText('“High ground” deleted.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    const list = screen.getByRole('list', { name: 'Albums' })
    expect(await within(list).findByRole('link', { name: /^High ground/ })).toBeTruthy()
  })

  it('says so when the address names no album', () => {
    open('/albums/nope')
    expect(screen.getByRole('heading', { name: 'No album here' })).toBeTruthy()
  })
})
