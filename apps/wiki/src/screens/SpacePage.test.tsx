import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

/** The pages with none under them, in the order the tree draws them. */
const names = (tree: HTMLElement) =>
  within(tree)
    .getAllByRole('treeitem')
    .filter((item) => !item.hasAttribute('aria-expanded'))
    .map((item) => item.textContent ?? '')

describe('a space', () => {
  it('draws its pages as a tree and asks for a pick', async () => {
    const { container } = open('/spaces/engineering')
    expect(screen.getByRole('heading', { level: 1, name: 'Engineering' })).toBeTruthy()
    const tree = screen.getByRole('tree', { name: 'The pages of Engineering' })
    expect(within(tree).getAllByRole('treeitem').length).toBeGreaterThan(10)
    expect(screen.getByRole('heading', { name: 'Pick a page' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('shows what a picked page holds, and opens it', async () => {
    open('/spaces/engineering')
    const tree = screen.getByRole('tree', { name: 'The pages of Engineering' })
    await userEvent.click(within(tree).getByText('Incident response'))
    expect(await screen.findByRole('heading', { level: 2, name: 'Incident response' })).toBeTruthy()
    expect(screen.getByText('How it starts')).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'Open the page' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Incident response' })).toBeTruthy()
  })

  it('moves a page down among its siblings', async () => {
    open('/spaces/engineering/eng-incident')
    const tree = screen.getByRole('tree', { name: 'The pages of Engineering' })
    const before = names(tree)
    const at = before.indexOf('Incident response')
    expect(screen.getByRole('button', { name: 'Move up' }).hasAttribute('disabled')).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Move down' }))
    expect(await screen.findByText('“Incident response” moved down')).toBeTruthy()
    const after = names(screen.getByRole('tree', { name: 'The pages of Engineering' }))
    expect(after[at + 1]).toBe('Incident response')
    expect(after[at]).toBe(before[at + 1])
  })

  it('says an empty space is empty and offers the first page', async () => {
    open('/spaces/sandbox')
    expect(screen.getByRole('heading', { name: 'This space has no pages yet' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Write the first page' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'New page' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Space' }).textContent).toContain('Sandbox')
  })

  it('says so when no space has that address', () => {
    open('/spaces/nowhere')
    expect(screen.getByRole('heading', { level: 1, name: 'No space here' })).toBeTruthy()
  })
})
