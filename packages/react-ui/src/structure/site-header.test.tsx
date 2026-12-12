import { cleanup, render, screen, within } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { TAB_PASSES_BUTTONS } from '@polymorph/conformance/engines'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { Button } from '../controls/Button'
import { SiteHeader, type SiteHeaderLink, type SiteHeaderProps } from './SiteHeader'

/**
 * SiteHeader, in a real browser.
 *
 * The claims here are the ones a hand-built site header gets wrong: a group is a disclosure
 * that every way out closes, the links reach the app's router, the bar gives its links to a
 * menu by its own width with no script measuring it, and the drawer that holds them closes
 * when it is no longer the bar's form.
 */

beforeAll(installTestTheme)
afterEach(cleanup)

const LINKS: SiteHeaderLink[] = [
  {
    id: 'product',
    label: 'Product',
    items: [
      { id: 'analytics', label: 'Analytics', href: '#analytics', description: 'Visits.' },
      { id: 'automation', label: 'Automation', href: '#automation' },
    ],
  },
  {
    id: 'resources',
    label: 'Resources',
    items: [
      { id: 'guides', label: 'Guides', href: '#guides' },
      { id: 'changelog', label: 'Changelog', href: '#changelog' },
    ],
  },
  { id: 'docs', label: 'Docs', href: '#docs' },
  { id: 'pricing', label: 'Pricing', href: '#pricing' },
]

const nav = () => screen.getByRole('navigation', { name: 'Primary' })
const trigger = (name: string) => within(nav()).getByRole('button', { name })
const panelOf = (button: HTMLElement) =>
  document.getElementById(button.getAttribute('aria-controls') ?? '') as HTMLElement

/** The header in a box of a given width, which is the width its container queries read. */
function boxed(width: number, props: Partial<SiteHeaderProps> = {}) {
  return render(
    <div data-testid="box" style={{ inlineSize: `${width}px` }}>
      <SiteHeader name="Lumen" links={LINKS} {...props} />
    </div>,
  )
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<SiteHeaderProps>(true)
  })
})

describe('the bar', () => {
  it('is a banner holding a navigation named by the seam, around a list of links', () => {
    render(<SiteHeader name="Lumen" links={LINKS} />)
    expect(screen.getByRole('banner')).toBeTruthy()
    expect(nav().querySelectorAll(':scope > ul > li')).toHaveLength(4)
    expect(within(nav()).getByRole('link', { name: 'Docs' }).getAttribute('href')).toBe('#docs')
  })

  it('links the brand home by the site’s name, and hides the mark from assistive technology', () => {
    render(
      <SiteHeader name="Lumen" home="/start" mark={<span data-testid="mark">L</span>} links={[]} />,
    )
    const brand = screen.getByRole('link', { name: 'Lumen' })
    expect(brand.getAttribute('href')).toBe('/start')
    expect(screen.getByTestId('mark').closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('marks the current link, and a group whose item is current', () => {
    const { rerender } = render(<SiteHeader name="Lumen" links={LINKS} current="docs" />)
    expect(within(nav()).getByRole('link', { name: 'Docs' }).getAttribute('aria-current')).toBe(
      'page',
    )
    expect(nav().querySelectorAll('[aria-current]')).toHaveLength(1)
    rerender(<SiteHeader name="Lumen" links={LINKS} current="automation" />)
    expect(trigger('Product').getAttribute('aria-current')).toBe('true')
    expect(
      within(panelOf(trigger('Product')))
        .getByRole('link', { name: 'Automation', hidden: true })
        .getAttribute('aria-current'),
    ).toBe('page')
    rerender(<SiteHeader name="Lumen" links={LINKS} current="elsewhere" />)
    expect(nav().querySelectorAll('[aria-current]')).toHaveLength(0)
  })

  it.each([
    ['solid', '--pm-accent-bg', '--pm-accent-contrast', '--pm-accent-contrast'],
    ['neutral', '--pm-neutral-subtle', '--pm-text-primary', '--pm-text-secondary'],
  ])(
    'fills the current link, group and entry as a system that chooses `nav.current: %s` says',
    async (choice, fill, text, described) => {
      // The flag a system's `overrides.nav.current` is written as, set on an ancestor as the
      // theme sets it on the root, beside probes that draw the roles the recipe names.
      const drawn = (current: string) => (
        <div style={{ ['--pm-nav-current' as string]: choice }}>
          <SiteHeader name="Lumen" links={LINKS} current={current} />
          <span data-testid="probe" style={{ color: `var(${text})`, background: `var(${fill})` }} />
          <span data-testid="described" style={{ color: `var(${described})` }} />
        </div>
      )
      const { rerender } = render(drawn('docs'))
      const probe = getComputedStyle(screen.getByTestId('probe'))
      const docs = getComputedStyle(within(nav()).getByRole('link', { name: 'Docs' }))
      expect(docs.backgroundColor).toBe(probe.backgroundColor)
      expect(docs.color).toBe(probe.color)
      // The current link is the only filled one.
      expect(
        getComputedStyle(within(nav()).getByRole('link', { name: 'Pricing' })).backgroundColor,
      ).toBe('rgba(0, 0, 0, 0)')

      // A group and an entry that become current run the colour feedback's transition first.
      rerender(drawn('analytics'))
      const group = trigger('Product')
      await expect.poll(() => getComputedStyle(group).backgroundColor).toBe(probe.backgroundColor)
      await expect.poll(() => getComputedStyle(group).color).toBe(probe.color)
      const entry = within(panelOf(group)).getByRole('link', { name: /Analytics/, hidden: true })
      await expect.poll(() => getComputedStyle(entry).backgroundColor).toBe(probe.backgroundColor)
      await expect.poll(() => getComputedStyle(entry).color).toBe(probe.color)
      // The description takes the one text the law holds on the fill: the accent's contrast
      // colour on the accent, and its own secondary text on the neutral wash.
      const description = entry.lastElementChild as HTMLElement
      expect(description.textContent).toBe('Visits.')
      await expect
        .poll(() => getComputedStyle(description).color)
        .toBe(getComputedStyle(screen.getByTestId('described')).color)
    },
  )

  it('takes the localized names', () => {
    render(
      <SiteHeader
        name="Lumen"
        links={LINKS}
        messages={{
          primaryNavigation: 'Principal',
          openNavigation: 'Ouvrir la navigation',
          closeNavigation: 'Fermer la navigation',
        }}
      />,
    )
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeTruthy()
  })

  it('sticks to the top of the window with `sticky`', () => {
    render(<SiteHeader name="Lumen" links={LINKS} sticky />)
    const header = screen.getByRole('banner')
    expect(getComputedStyle(header).position).toBe('sticky')
    expect(getComputedStyle(header).top).toBe('0px')
  })

  it('wraps links wider than the bar onto a further line, and does not scroll sideways', () => {
    const many = Array.from({ length: 14 }, (_, at) => ({
      id: `page-${at}`,
      label: `Section ${at + 1}`,
      href: `#page-${at}`,
    }))
    boxed(800, { links: many })
    const box = screen.getByTestId('box')
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
    const tops = new Set(
      [...nav().querySelectorAll('a')].map((link) => link.getBoundingClientRect().top),
    )
    expect(tops.size).toBeGreaterThan(1)
  })
})

describe('a group', () => {
  it('is a button that shows and hides its panel, and the panel follows it', async () => {
    render(<SiteHeader name="Lumen" links={LINKS} />)
    const button = trigger('Product')
    const panel = panelOf(button)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(panel.hidden).toBe(true)
    expect(button.nextElementSibling).toBe(panel)
    expect(panel.getAttribute('role')).toBeNull()
    // Opened from the keyboard, with focus on the button. WebKit on macOS gives a button no
    // focus when a mouse presses it, so only the keyboard shows where focus stays.
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(panel.hidden).toBe(false)
    expect(within(panel).getAllByRole('link')).toHaveLength(2)
    // Focus stays on the button: the panel is not a menu that takes it.
    expect(document.activeElement).toBe(button)
    await userEvent.click(button)
    expect(panel.hidden).toBe(true)
  })

  it('opens one at a time', async () => {
    render(<SiteHeader name="Lumen" links={LINKS} />)
    await userEvent.click(trigger('Product'))
    await userEvent.click(trigger('Resources'))
    expect(trigger('Product').getAttribute('aria-expanded')).toBe('false')
    expect(trigger('Resources').getAttribute('aria-expanded')).toBe('true')
  })

  it('closes on Escape from the button, and from a link in the panel with focus back on the button', async () => {
    render(<SiteHeader name="Lumen" links={LINKS} />)
    const button = trigger('Product')
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    await userEvent.keyboard('{Escape}')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    await userEvent.keyboard(' ')
    const link = within(panelOf(button)).getByRole('link', { name: /Analytics/ })
    link.focus()
    await vi.waitFor(() => expect(document.activeElement).toBe(link))
    await userEvent.keyboard('{Escape}')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    await vi.waitFor(() => expect(document.activeElement).toBe(button))
  })

  it.skipIf(TAB_PASSES_BUTTONS)(
    'moves Tab from the button through its links, and closes when focus leaves the group',
    async () => {
      render(<SiteHeader name="Lumen" links={LINKS} />)
      const button = trigger('Product')
      await userEvent.click(button)
      await userEvent.tab()
      expect(document.activeElement?.textContent).toContain('Analytics')
      await userEvent.tab()
      expect(document.activeElement?.textContent).toContain('Automation')
      expect(button.getAttribute('aria-expanded')).toBe('true')
      await userEvent.tab()
      expect(document.activeElement).toBe(trigger('Resources'))
      expect(button.getAttribute('aria-expanded')).toBe('false')
    },
  )

  it('closes on a press outside the group, and stays open for a press inside its panel', async () => {
    render(
      <>
        <SiteHeader name="Lumen" links={LINKS} />
        <p data-testid="page">The page.</p>
      </>,
    )
    const button = trigger('Product')
    await userEvent.click(button)
    const panel = panelOf(button)
    panel.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(button.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(screen.getByTestId('page'))
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes when one of its links is followed, and the router takes the link', async () => {
    const onNavigate = vi.fn()
    render(<SiteHeader name="Lumen" links={LINKS} onNavigate={onNavigate} />)
    const button = trigger('Product')
    await userEvent.click(button)
    await userEvent.click(within(panelOf(button)).getByRole('link', { name: /Analytics/ }))
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#analytics')
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })

  it('draws its panel over the page, inside the header’s width', async () => {
    boxed(900)
    const button = trigger('Resources')
    await userEvent.click(button)
    const panel = panelOf(button).getBoundingClientRect()
    const box = screen.getByTestId('box').getBoundingClientRect()
    expect(panel.top).toBeGreaterThanOrEqual(button.getBoundingClientRect().bottom)
    expect(panel.left).toBeGreaterThanOrEqual(box.left)
    expect(panel.right).toBeLessThanOrEqual(box.right)
  })
})

describe('routing', () => {
  it('hands the brand’s and a link’s click to `onNavigate`, and stops the browser', async () => {
    const onNavigate = vi.fn()
    const before = window.location.hash
    render(<SiteHeader name="Lumen" home="#home" links={LINKS} onNavigate={onNavigate} />)
    await userEvent.click(within(nav()).getByRole('link', { name: 'Pricing' }))
    await userEvent.click(screen.getByRole('link', { name: 'Lumen' }))
    expect(onNavigate.mock.calls).toEqual([['#pricing'], ['#home']])
    expect(window.location.hash).toBe(before)
  })

  it('leaves a click with a modifier key to the browser', () => {
    const onNavigate = vi.fn()
    render(<SiteHeader name="Lumen" links={LINKS} onNavigate={onNavigate} />)
    const link = within(nav()).getByRole('link', { name: 'Docs' })
    let prevented = true
    const watch = (event: MouseEvent) => {
      prevented = event.defaultPrevented
      event.preventDefault()
    }
    document.addEventListener('click', watch)
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }))
    document.removeEventListener('click', watch)
    expect(prevented).toBe(false)
    expect(onNavigate).not.toHaveBeenCalled()
  })
})

describe('the menu on a phone', () => {
  it('draws the links in the bar from 48rem of its own width, and the menu button below it', () => {
    boxed(900)
    const menu = screen.getByRole('button', { name: 'Open navigation', hidden: true })
    expect(menu.getClientRects()).toHaveLength(0)
    expect(nav().getClientRects().length).toBeGreaterThan(0)
    cleanup()
    boxed(600)
    expect(screen.getByRole('button', { name: 'Open navigation' }).getClientRects().length).toBe(1)
    expect(
      screen.queryByRole('navigation', { name: 'Primary' }),
      'the bar’s navigation is not drawn',
    ).toBeNull()
  })

  it('opens every link in a drawer from the start edge, each group under its name', async () => {
    const onNavigate = vi.fn()
    boxed(600, { current: 'guides', onNavigate })
    const menu = screen.getByRole('button', { name: 'Open navigation' })
    await userEvent.click(menu)
    const drawer = await screen.findByRole('dialog', { name: 'Lumen' })
    const drawn = within(drawer).getByRole('navigation', { name: 'Primary' })
    expect(within(drawn).getAllByRole('link')).toHaveLength(6)
    expect(within(drawn).getByRole('list', { name: 'Resources' })).toBeTruthy()
    expect(within(drawn).getByRole('link', { name: 'Guides' }).getAttribute('aria-current')).toBe(
      'page',
    )
    expect(menu.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(within(drawn).getByRole('link', { name: 'Changelog' }))
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#changelog')
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('closes the drawer when the header grows past the breakpoint', async () => {
    boxed(600)
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    await screen.findByRole('dialog', { name: 'Lumen' })
    screen.getByTestId('box').style.inlineSize = '900px'
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('below 30rem draws a brand with a mark as the mark alone, still named by the site', () => {
    boxed(360, { mark: <span data-testid="mark">L</span>, actions: <Button label="Start" /> })
    const brand = screen.getByRole('link', { name: 'Lumen' })
    const name = within(brand).getByText('Lumen')
    expect(name.getBoundingClientRect().width).toBeLessThanOrEqual(1)
    const box = screen.getByTestId('box')
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
  })

  it('ends a long name without a mark in an ellipsis before the actions', () => {
    boxed(360, {
      name: 'Lumen Analytics for Distributed Teams',
      actions: <Button label="Get started" />,
    })
    const name = screen.getByText('Lumen Analytics for Distributed Teams')
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth)
    const start = screen.getByRole('button', { name: 'Get started' }).getBoundingClientRect()
    expect(start.right).toBeLessThanOrEqual(screen.getByTestId('box').getBoundingClientRect().right)
  })
})

describe('an agent', () => {
  it('reads the pages and the groups, follows a page in a group, and opens a group', async () => {
    const bridge = createAgentBridge()
    try {
      const onNavigate = vi.fn()
      render(<SiteHeader name="Lumen" links={LINKS} current="docs" onNavigate={onNavigate} />)
      const header = bridge.snapshot().members.find((member) => member.member === 'SiteHeader')
      expect(header).toMatchObject({
        name: 'Primary',
        state: {
          current: 'docs',
          open: null,
          groups: [
            { id: 'product', label: 'Product' },
            { id: 'resources', label: 'Resources' },
          ],
          links: [
            { id: 'analytics', label: 'Analytics' },
            { id: 'automation', label: 'Automation' },
            { id: 'guides', label: 'Guides' },
            { id: 'changelog', label: 'Changelog' },
            { id: 'docs', label: 'Docs' },
            { id: 'pricing', label: 'Pricing' },
          ],
        },
      })
      const followed = await bridge.act([{ id: header?.id, action: 'choose', value: 'guides' }])
      expect(followed.results[0]).toMatchObject({ ok: true })
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#guides')
      const opened = await bridge.act([{ id: header?.id, action: 'open', value: 'resources' }])
      expect(opened.results[0]).toMatchObject({ ok: true })
      expect(trigger('Resources').getAttribute('aria-expanded')).toBe('true')
    } finally {
      bridge.dispose()
    }
  })

  it('refuses to open a group below the breakpoint, where the groups are in the drawer', async () => {
    const bridge = createAgentBridge()
    try {
      boxed(600)
      const header = bridge.snapshot().members.find((member) => member.member === 'SiteHeader')
      const { results } = await bridge.act([{ id: header?.id, action: 'open', value: 'product' }])
      expect(results[0]).toMatchObject({ ok: false })
    } finally {
      bridge.dispose()
    }
  })
})
