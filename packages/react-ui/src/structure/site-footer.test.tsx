import { cleanup, render, screen, within } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { SiteFooter, type SiteFooterColumn, type SiteFooterProps } from './SiteFooter'

/**
 * SiteFooter, in a real browser.
 *
 * The claims here are the ones a hand-built footer gets wrong: each column is a navigation a
 * screen reader lists by its heading, the columns reflow by the footer's own width, every link
 * is a target at the floor, and a click reaches the app's router.
 */

beforeAll(installTestTheme)
afterEach(cleanup)

const COLUMNS: SiteFooterColumn[] = [
  {
    id: 'product',
    title: 'Product',
    links: [
      { id: 'analytics', label: 'Analytics', href: '#analytics' },
      { id: 'pricing', label: 'Pricing', href: '#pricing' },
    ],
  },
  {
    id: 'resources',
    title: 'Resources',
    links: [{ id: 'docs', label: 'Docs', href: '#docs' }],
  },
  {
    id: 'company',
    title: 'Company',
    links: [{ id: 'about', label: 'About', href: '#about' }],
  },
  {
    id: 'help',
    title: 'Help',
    links: [{ id: 'status', label: 'Status', href: '#status' }],
  },
]

const LEGAL = [
  { id: 'privacy', label: 'Privacy', href: '#privacy' },
  { id: 'terms', label: 'Terms', href: '#terms' },
]

const FULL: SiteFooterProps = {
  name: 'Lumen',
  tagline: 'Analytics for teams.',
  columns: COLUMNS,
  note: '© 2026 Lumen Labs',
  legal: LEGAL,
}

/** The footer in a box of a given width, which is the width its container queries read. */
function boxed(width: number, props: SiteFooterProps = FULL) {
  return render(
    <div data-testid="box" style={{ inlineSize: `${width}px` }}>
      <SiteFooter {...props} />
    </div>,
  )
}

/** How many distinct rows the columns are laid in. */
function rows(): number {
  const navs = screen.getAllByRole('navigation')
  return new Set(navs.map((nav) => Math.round(nav.getBoundingClientRect().top))).size
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<SiteFooterProps>(true)
  })
})

describe('the footer', () => {
  it('is a contentinfo landmark whose columns are navigations named by their headings', () => {
    render(<SiteFooter {...FULL} />)
    expect(screen.getByRole('contentinfo')).toBeTruthy()
    const product = screen.getByRole('navigation', { name: 'Product' })
    expect(within(product).getByRole('heading', { level: 2, name: 'Product' })).toBeTruthy()
    expect(within(product).getAllByRole('link')).toHaveLength(2)
    expect(screen.getAllByRole('navigation')).toHaveLength(4)
  })

  it('sets the headings’ level and not their look', () => {
    const { rerender } = render(<SiteFooter columns={COLUMNS} />)
    const size = getComputedStyle(screen.getByRole('heading', { name: 'Product' })).fontSize
    rerender(<SiteFooter columns={COLUMNS} headingLevel={3} />)
    const deeper = screen.getByRole('heading', { level: 3, name: 'Product' })
    expect(getComputedStyle(deeper).fontSize).toBe(size)
  })

  it('links the brand home by the site’s name, with its line under it', () => {
    render(<SiteFooter {...FULL} home="/start" mark={<span data-testid="mark">L</span>} />)
    expect(screen.getByRole('link', { name: 'Lumen' }).getAttribute('href')).toBe('/start')
    expect(screen.getByTestId('mark').closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getByText('Analytics for teams.').tagName).toBe('P')
  })

  it('draws no brand without a name, and no empty rows', () => {
    render(<SiteFooter note="Free and open source." legal={LEGAL} />)
    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getAllByRole('link')).toHaveLength(2)
    expect(within(footer).queryByRole('navigation')).toBeNull()
    expect(within(footer).queryByRole('heading')).toBeNull()
  })

  it('makes every link a target at the floor', () => {
    render(<SiteFooter {...FULL} />)
    for (const link of within(screen.getByRole('contentinfo')).getAllByRole('link')) {
      expect(link.getBoundingClientRect().height, link.textContent ?? '').toBeGreaterThanOrEqual(24)
    }
  })
})

describe('the columns', () => {
  it('lie in one row from 48rem, two below it, and one below 30rem', () => {
    boxed(1100)
    expect(rows()).toBe(1)
    cleanup()
    boxed(600)
    expect(rows()).toBe(2)
    cleanup()
    boxed(360)
    expect(rows()).toBe(4)
    const box = screen.getByTestId('box')
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
  })

  it('put the brand beside the columns from 64rem, and above them below it', () => {
    boxed(1100)
    const brand = screen.getByRole('link', { name: 'Lumen' }).getBoundingClientRect()
    const first = screen.getByRole('navigation', { name: 'Product' }).getBoundingClientRect()
    expect(Math.round(brand.top)).toBe(Math.round(first.top))
    cleanup()
    boxed(900)
    const above = screen.getByRole('link', { name: 'Lumen' }).getBoundingClientRect()
    const under = screen.getByRole('navigation', { name: 'Product' }).getBoundingClientRect()
    expect(under.top).toBeGreaterThan(above.bottom)
  })
})

describe('routing', () => {
  it('hands a click to `onNavigate` with the href, and stops the browser', async () => {
    const onNavigate = vi.fn()
    const before = window.location.hash
    render(<SiteFooter {...FULL} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('link', { name: 'Docs' }))
    await userEvent.click(screen.getByRole('link', { name: 'Terms' }))
    expect(onNavigate.mock.calls).toEqual([['#docs'], ['#terms']])
    expect(window.location.hash).toBe(before)
  })
})

describe('an agent', () => {
  it('reads the links in the order drawn and follows one through onNavigate', async () => {
    const bridge = createAgentBridge()
    try {
      const onNavigate = vi.fn()
      render(<SiteFooter {...FULL} onNavigate={onNavigate} />)
      const footer = bridge.snapshot().members.find((member) => member.member === 'SiteFooter')
      expect(footer?.state.links).toEqual([
        { id: 'analytics', label: 'Analytics' },
        { id: 'pricing', label: 'Pricing' },
        { id: 'docs', label: 'Docs' },
        { id: 'about', label: 'About' },
        { id: 'status', label: 'Status' },
        { id: 'privacy', label: 'Privacy' },
        { id: 'terms', label: 'Terms' },
      ])
      const { results } = await bridge.act([{ id: footer?.id, action: 'choose', value: 'terms' }])
      expect(results[0]).toMatchObject({ ok: true })
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#terms')
    } finally {
      bridge.dispose()
    }
  })
})
