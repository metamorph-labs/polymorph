import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

const cards = () => screen.getAllByRole('article')

describe('The library', () => {
  it('shows a page of pictures and steps to the next', async () => {
    const { container } = open('/library')
    expect(screen.getByRole('heading', { level: 1, name: 'Library' })).toBeTruthy()
    expect(screen.getByText('47 pictures')).toBeTruthy()
    expect(cards()).toHaveLength(24)
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('Saltmarsh at first light')
    expect(cards()).toHaveLength(23)
  })

  it('searches by name and tag, and says so when nothing matches', async () => {
    open('/library')
    const search = screen.getByRole('searchbox', { name: 'Search the library' })
    await userEvent.fill(search, 'lighthouse gull')
    expect(await screen.findByText('1 picture')).toBeTruthy()
    expect(cards()).toHaveLength(1)
    await userEvent.fill(search, 'lighthouse gull zebra')
    expect(await screen.findByRole('heading', { name: 'No picture matches' })).toBeTruthy()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement,
    )
    expect(await screen.findByText('47 pictures')).toBeTruthy()
  })

  it('reads its filter from the address', () => {
    open('/library?album=high-ground&sort=name')
    const names = cards().map((card) => within(card).getAllByRole('link')[0]?.textContent)
    expect(names).toEqual([...names].sort((a, b) => (a ?? '').localeCompare(b ?? '', 'en')))
    expect(names).toContain('Three ridges in haze')
    expect(screen.queryByText('Lighthouse at Gull Point')).toBeNull()
  })

  it('stars and deletes several pictures together, with a way back', async () => {
    open('/library')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Shingle, close' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Chart contours' }))
    expect(screen.getByText('2 pictures selected')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Star' }))
    expect(await screen.findByText('2 pictures starred.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('2 pictures moved to Recently deleted.')).toBeTruthy()
    expect(screen.getByText('45 pictures')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('47 pictures')).toBeTruthy()
  })

  it('opens the pictures large and steps through them', async () => {
    open('/library')
    await userEvent.click(screen.getByRole('button', { name: 'See Shingle, close large' }))
    const large = await screen.findByRole('dialog', { name: 'Pictures, large' })
    expect(within(large).getByText('1 of 47')).toBeTruthy()
    await userEvent.keyboard('{ArrowRight}')
    expect(await within(large).findByText('2 of 47')).toBeTruthy()
    await userEvent.click(within(large).getByRole('button', { name: 'Next picture' }))
    expect(await within(large).findByText('3 of 47')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
  })

  it('offers a picture’s commands on its context menu', async () => {
    open('/library')
    fireEvent.contextMenu(cards()[0] as HTMLElement)
    expect(await screen.findByRole('menuitem', { name: 'Move to an album' })).toBeTruthy()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Star' }))
    expect(await screen.findByText('Starred.')).toBeTruthy()
  })

  it('moves a picture to another album from its menu', async () => {
    open('/library')
    await userEvent.click(screen.getByRole('button', { name: 'More for Shingle, close' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to an album' }))
    const dialog = await screen.findByRole('dialog', { name: 'Move this picture' })
    await userEvent.click(within(dialog).getByRole('combobox'))
    await userEvent.click(await screen.findByRole('option', { name: /^Kit bag/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }))
    expect(await screen.findByText('Moved to Kit bag.')).toBeTruthy()
  })

  it('keeps deleted pictures apart, and restores one', async () => {
    open('/library?view=deleted')
    expect(cards()).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'More for Oilcloth check' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Restore' }))
    expect(await screen.findByText('Picture restored.')).toBeTruthy()
    expect(cards()).toHaveLength(1)
  })

  it('holds the grid back while the studio loads', async () => {
    open('/library', { initial: { loaded: false }, pace: { loadMs: 400, fileMs: 0, soundMs: 0 } })
    expect(screen.getAllByLabelText('Loading the library').length).toBeGreaterThan(0)
    expect(await screen.findByText('47 pictures')).toBeTruthy()
  })

  it('says how to begin when the library is empty', () => {
    open('/library', { initial: { pictures: [] } })
    expect(screen.getByRole('heading', { name: 'The library is empty' })).toBeTruthy()
  })
})
