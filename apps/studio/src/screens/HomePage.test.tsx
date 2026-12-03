import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('Home', () => {
  it('shows the library and the show in numbers, the next release and the team', async () => {
    const { container } = open('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Hello, Mara' })).toBeTruthy()
    expect(screen.getByText('28,061 plays')).toBeTruthy()
    expect(screen.getByRole('link', { name: '8. Terns over the saltmarsh' })).toBeTruthy()
    expect(screen.getByRole('timer', { name: 'Time until the next episode goes out' })).toBeTruthy()
    expect(screen.getByRole('meter', { name: 'Room used by added files' })).toBeTruthy()
    for (const name of ['Jun Ibarra', 'Tessa Lindqvist', 'Dev Rahman', 'Wren Castellano']) {
      expect(screen.getAllByRole('link', { name }).length).toBeGreaterThan(0)
    }
    expect(await faults(container)).toEqual([])
  })

  it('steps through the newest pictures and opens one', async () => {
    open('/')
    const carousel = screen.getByRole('region', { name: 'The newest pictures' })
    const first = within(carousel).getAllByRole('link')[0]?.textContent
    expect(screen.getByRole('button', { name: 'Newer picture' }).hasAttribute('disabled')).toBe(
      true,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Older picture' }))
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Newer picture' }).hasAttribute('disabled')).toBe(
        false,
      ),
    )
    await userEvent.click(screen.getByRole('link', { name: 'Open the library' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Library' })).toBeTruthy()
    expect(first).toBeTruthy()
  })

  it('shows earlier activity when asked', async () => {
    open('/')
    const list = screen.getByRole('list', { name: 'What the team did, newest first' })
    const before = within(list).getAllByRole('listitem').length
    await userEvent.click(screen.getByRole('button', { name: 'Show earlier' }))
    expect(within(list).getAllByRole('listitem').length).toBeGreaterThan(before)
  })

  it('holds its numbers back while the studio loads', async () => {
    open('/', { initial: { loaded: false }, pace: { loadMs: 400, fileMs: 0, soundMs: 0 } })
    expect(screen.getAllByLabelText('Loading the studio').length).toBeGreaterThan(0)
    expect(await screen.findByRole('region', { name: 'The newest pictures' })).toBeTruthy()
  })

  it('offers a way to add pictures when the library is empty', () => {
    open('/', { initial: { pictures: [] } })
    expect(screen.getByRole('heading', { name: 'The library is empty' })).toBeTruthy()
  })
})
