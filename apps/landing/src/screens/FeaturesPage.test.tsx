import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { FEATURES } from '../content/site'
import { FEATURES_PAGE } from '../words/site'

describe('Features', () => {
  it('draws each feature as a section the table of contents points at', async () => {
    const { container } = open('/features')
    expect(screen.getByRole('heading', { level: 1, name: FEATURES_PAGE.title })).toBeTruthy()
    const toc = screen.getByRole('navigation', { name: FEATURES_PAGE.toc })
    for (const feature of FEATURES) {
      expect(screen.getByRole('heading', { level: 2, name: feature.title })).toBeTruthy()
      expect(within(toc).getByRole('link', { name: feature.name })).toBeTruthy()
    }
    expect(await faults(container)).toEqual([])
  })

  it('jumps to a section from the table of contents', async () => {
    open('/features')
    const toc = screen.getByRole('navigation', { name: FEATURES_PAGE.toc })
    const last = FEATURES.at(-1)!
    await userEvent.click(within(toc).getByRole('link', { name: last.name }))
    await vi.waitFor(() => expect(window.location.hash).toBe(`#${last.id}`))
  })

  it('opens what Fennel leaves to others', async () => {
    open('/features')
    await userEvent.click(screen.getByRole('button', { name: FEATURES_PAGE.not.label }))
    expect(await screen.findByText(FEATURES_PAGE.not.body)).toBeTruthy()
  })
})
