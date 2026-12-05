import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { open } from '../test/open'

describe('the shell', () => {
  it('draws the product name’s first letter as the brand while the rail is collapsed', async () => {
    open('/settings')
    const hide = await screen.findByRole('button', { name: 'Collapse the sidebar' })
    const rail = hide.closest('nav')!
    // The brand is the first solid Badge in the rail.
    const brand = () => rail.querySelector('[data-variant="solid"]')!
    expect(brand().textContent).toBe('Linden Desk')
    await userEvent.click(hide)
    expect(brand().textContent).toBe('L')
    // The rail narrows over a transition, so the measure waits for it.
    await vi.waitFor(() => {
      const [mark, edge] = [brand().getBoundingClientRect(), rail.getBoundingClientRect()]
      expect(edge.width).toBeLessThan(100)
      expect(mark.left).toBeGreaterThanOrEqual(edge.left)
      expect(mark.right).toBeLessThanOrEqual(edge.right)
    })
    await userEvent.click(screen.getByRole('button', { name: 'Expand the sidebar' }))
    expect(brand().textContent).toBe('Linden Desk')
  })
})
