import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('Search', () => {
  it('starts with what to look for', async () => {
    const { container } = open('/search')
    expect(screen.getByRole('heading', { level: 1, name: 'Search' })).toBeTruthy()
    expect(screen.getByText('What are you looking for?')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'incident' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('finds pages as the person types and marks the words', async () => {
    const { container } = open('/search')
    await userEvent.fill(screen.getByRole('searchbox', { name: 'Search the wiki' }), 'severity')
    expect(await screen.findByRole('link', { name: 'Open “Incident response”' })).toBeTruthy()
    expect(container.querySelectorAll('mark').length).toBeGreaterThan(0)
    await vi.waitFor(() => expect(window.location.search).toBe('?q=severity'))
    expect(await faults(container)).toEqual([])
  })

  it('reads the query and the filters from the address', () => {
    open('/search?q=the&space=handbook')
    expect(
      (screen.getByRole('searchbox', { name: 'Search the wiki' }) as HTMLInputElement).value,
    ).toBe('the')
    expect(screen.getByRole('combobox', { name: 'Space' }).textContent).toContain('Handbook')
    expect(screen.getByRole('button', { name: 'Clear the filters' })).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Pages of results' })).toBeTruthy()
  })

  it('narrows by a filter and clears it', async () => {
    open('/search?q=the')
    const all = screen.getByText(/pages for “the”/).textContent
    await userEvent.click(screen.getByRole('combobox', { name: 'Written by' }))
    await userEvent.click(await screen.findByRole('option', { name: /Noor Haddad/ }))
    await vi.waitFor(() => expect(screen.getByText(/pages? for “the”/).textContent).not.toBe(all))
    await userEvent.click(await screen.findByRole('button', { name: 'Clear the filters' }))
    await vi.waitFor(() => expect(screen.getByText(/pages for “the”/).textContent).toBe(all))
  })

  it('says so when nothing matches', () => {
    open('/search?q=zeppelin')
    expect(screen.getByRole('heading', { name: 'No page says that' })).toBeTruthy()
  })
})
