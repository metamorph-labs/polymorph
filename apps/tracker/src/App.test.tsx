import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { DEFAULT_PREFS as PREFS } from './state/reduce'
import { expectAccessible } from './test/axe'
import { issueTitled } from './test/fixtures'
import { open } from './test/open'

const nav = () => screen.getByRole('navigation', { name: 'Cairn' })

describe('the shell', () => {
  it('holds the eight destinations, the saved views and the projects', () => {
    open('/issues')
    const links = within(nav())
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'))
    expect(links.slice(0, 8)).toEqual([
      '/my-work',
      '/inbox',
      '/issues',
      '/board',
      '/cycles',
      '/projects',
      '/team',
      '/settings',
    ])
    expect(links).toContain('/projects/heat')
    expect(within(nav()).getByRole('button', { name: 'Urgent bugs' })).toBeTruthy()
  })

  it('marks the destination the screen belongs to', () => {
    open(`/issues/${issueTitled('Rework onboarding').id}`)
    expect(within(nav()).getByRole('link', { name: 'Issues' }).getAttribute('aria-current')).toBe(
      'page',
    )
  })

  it('opens the start page at the root address', async () => {
    open('/')
    expect(await screen.findByRole('heading', { name: 'Good to see you, Ines' })).toBeTruthy()
    expect(window.location.pathname).toBe('/my-work')
  })

  it('says so at an address that names nothing, with a way on', async () => {
    open('/nowhere/at/all')
    expect(screen.getByRole('heading', { name: 'Nothing at this address' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Go to My work' }).getAttribute('href')).toBe(
      '/my-work',
    )
    await expectAccessible()
  })

  it('applies a saved view from the rail', async () => {
    open('/my-work')
    await userEvent.click(within(nav()).getByRole('button', { name: 'Urgent bugs' }))
    expect(await screen.findByRole('heading', { name: 'Urgent bugs', level: 1 })).toBeTruthy()
    expect(window.location.pathname).toBe('/issues')
  })

  it('draws the product name’s first letter as the brand while the rail is collapsed', async () => {
    open('/issues')
    const hide = await screen.findByRole('button', { name: 'Hide the sidebar' })
    const rail = hide.closest('nav')!
    // The brand is the first solid Badge in the rail.
    const brand = () => rail.querySelector('[data-variant="solid"]')!
    expect(brand().textContent).toBe('Cairn')
    await userEvent.click(hide)
    expect(brand().textContent).toBe('C')
    // The rail narrows over a transition, so the measure waits for it.
    await vi.waitFor(() => {
      const [mark, edge] = [brand().getBoundingClientRect(), rail.getBoundingClientRect()]
      expect(edge.width).toBeLessThan(100)
      expect(mark.left).toBeGreaterThanOrEqual(edge.left)
      expect(mark.right).toBeLessThanOrEqual(edge.right)
    })
    await userEvent.click(screen.getByRole('button', { name: 'Show the sidebar' }))
    expect(brand().textContent).toBe('Cairn')
  })
})

describe('the keyboard', () => {
  it('opens the palette on Mod+K, finds an issue by its key and opens it', async () => {
    const issue = issueTitled('Rework onboarding')
    open('/my-work')
    await userEvent.keyboard('{Control>}k{/Control}')
    const palette = await screen.findByRole('dialog', { name: 'Search and commands' })
    await userEvent.keyboard(issue.id)
    await userEvent.click(
      await within(palette).findByRole('option', { name: new RegExp(issue.id) }),
    )
    expect(await screen.findByRole('heading', { name: issue.title })).toBeTruthy()
    expect(window.location.pathname).toBe(`/issues/${issue.id}`)
  })

  it('runs what the typed words leave on Enter', async () => {
    open('/issues')
    await userEvent.keyboard('{Control>}k{/Control}')
    const palette = await screen.findByRole('dialog', { name: 'Search and commands' })
    await userEvent.keyboard('team')
    await vi.waitFor(() =>
      expect(within(palette).getAllByRole('option')[0]?.textContent).toContain('Team'),
    )
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Team', level: 1 })).toBeTruthy()
  })

  it('goes to a destination on G then its letter', async () => {
    open('/my-work')
    // G waits 1.2 seconds for its second key. One command sends both keys, so the time between
    // them is the browser's and not a round trip through the test runner.
    await userEvent.keyboard('gt')
    expect(await screen.findByRole('heading', { name: 'Team' })).toBeTruthy()
    expect(window.location.pathname).toBe('/team')
  })

  it('lists every shortcut on ?', async () => {
    open('/my-work')
    await userEvent.keyboard('?')
    const list = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(within(list).getByText('Search issues and run a command')).toBeTruthy()
    await userEvent.click(within(list).getByRole('tab', { name: 'On an issue' }))
    expect(await within(list).findByText('Change status')).toBeTruthy()
    await expectAccessible()
  })

  it('starts an issue on C and creates it from the short form', async () => {
    open('/issues')
    await userEvent.keyboard('c')
    const form = await screen.findByRole('dialog', { name: 'New issue' })
    // The short form puts the cursor in its title, so typing goes there.
    const title = within(form).getByRole('textbox', { name: /Title/ })
    await vi.waitFor(() => expect(document.activeElement).toBe(title))
    await userEvent.fill(title, 'Charts flicker when the window is resized')
    await userEvent.click(within(form).getByRole('button', { name: 'Create issue' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'New issue' })).toBeNull())
    expect(await screen.findByText(/created$/)).toBeTruthy()
    expect(
      await screen.findByRole('link', { name: 'Charts flicker when the window is resized' }),
    ).toBeTruthy()
  })

  it('leaves single keys alone when the person turned them off', async () => {
    open('/my-work', { initial: { prefs: { ...PREFS, shortcuts: false } } })
    await userEvent.keyboard('?')
    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).toBeNull()
  })
})
