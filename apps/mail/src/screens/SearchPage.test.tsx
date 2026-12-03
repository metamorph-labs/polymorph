import { richTextFromText } from '@polymorph/engine/rich-text'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { OMAR, conversation, message } from '../test/make'
import { open } from '../test/open'

const MAIL = [
  conversation('drawings'),
  conversation('site', {
    subject: 'Site visit notes',
    messages: [
      message('m2', {
        from: OMAR,
        at: '2026-03-03T09:00:00.000Z',
        body: richTextFromText('The scaffold comes down next week.'),
        attachments: [{ id: 'f', name: 'wall.pdf', kind: 'pdf', size: 10 }],
      }),
    ],
  }),
]

const openSearch = (query = '', conversations = MAIL) =>
  open(`/search${query}`, {
    initial: {
      conversations,
      arrivals: [],
      recentSearches: ['glazing'],
      contacts: [
        {
          id: 'omar',
          name: OMAR.name,
          email: OMAR.email,
          company: 'Northlight',
          role: 'Engineer',
          phone: '',
          notes: '',
          favourite: false,
          kind: 'work',
        },
      ],
    },
  })

const results = () =>
  screen
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
    .filter((href) => href?.startsWith('/thread/'))
const marks = (container: HTMLElement) =>
  [...container.querySelectorAll('mark')].map((mark) => mark.textContent)

describe('Search', () => {
  it('starts with the recent searches, and passes axe', async () => {
    const { container } = openSearch()
    expect(screen.getByRole('heading', { level: 1, name: 'Search' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'glazing' }).getAttribute('href')).toBe(
      '/search?q=glazing',
    )
    expect(await faults(container)).toEqual([])
  })

  it('finds as the person types, marks the words and keeps the query in the address', async () => {
    const { container } = openSearch()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search mail' }), 'scaffold')
    await vi.waitFor(() => expect(results()).toEqual(['/thread/site']))
    expect(window.location.search).toBe('?q=scaffold')
    expect(screen.getByText('1 conversation found')).toBeTruthy()
    expect(marks(container)).toEqual(['scaffold'])
  })

  it('reads a search from the address, newest first', () => {
    const { container } = openSearch('?q=site')
    expect(results()).toEqual(['/thread/site', '/thread/drawings'])
    expect(marks(container)).toContain('Site')
  })

  it('narrows to conversations with an attachment, and clears the filters', async () => {
    openSearch('?q=site')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Has an attachment' }))
    await vi.waitFor(() => expect(results()).toEqual(['/thread/site']))
    expect(window.location.search).toBe('?q=site&has=attachment')
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await vi.waitFor(() => expect(results()).toHaveLength(2))
  })

  it('narrows to one sender', async () => {
    openSearch('?q=site')
    await userEvent.click(screen.getByRole('combobox', { name: 'From' }))
    // The open list is not reached by role: its wrapper is hidden from the accessibility tree.
    await userEvent.keyboard('Omar{ArrowDown}{Enter}')
    await vi.waitFor(() => expect(results()).toEqual(['/thread/site']))
  })

  it('says when nothing is found', () => {
    openSearch('?q=zzz')
    expect(screen.getByRole('heading', { name: 'Nothing found' })).toBeTruthy()
  })

  it('shows twenty results a page', async () => {
    const many = Array.from({ length: 25 }, (_, index) =>
      conversation(`c${index}`, { subject: `Site ${index}` }),
    )
    openSearch('?q=site', many)
    expect(results()).toHaveLength(20)
    const pages = screen.getByRole('navigation', { name: 'Pages of results' })
    await userEvent.click(pages.querySelector('a[href$="page=2"]') as HTMLElement)
    await vi.waitFor(() => expect(results()).toHaveLength(5))
    expect(window.location.search).toBe('?q=site&page=2')
  })
})
