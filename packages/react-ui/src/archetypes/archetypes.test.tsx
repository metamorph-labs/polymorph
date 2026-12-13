import { cleanup, render, screen, within } from '@testing-library/react'
import { useState, type CSSProperties } from 'react'
import { page, userEvent } from 'vitest/browser'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { appShellBarLaw } from '@polymorph/conformance/app-shell-bar'
import { appShellFoldLaw } from '@polymorph/conformance/app-shell-fold'
import { appShellResizeLaw } from '@polymorph/conformance/app-shell-resize'
import { appShellTopLaw } from '@polymorph/conformance/app-shell-top'
import {
  assertGoverned,
  composeTheme,
  DATA_ATTRS,
  emitThemesCSS,
  exampleQuietSystem,
  exampleVioletPalette,
  installThemeCSS,
  resolveTheme,
} from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { Button } from '../controls/Button'
import { Input } from '../controls/Input'
import { Stack } from '../layout/Stack'
import { Menu } from '../overlays/Menu'

import { Table } from '../structure/Table'
import { Breadcrumbs } from '../structure/Breadcrumbs'
import { agentRegistrations, fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { Grid } from '../layout/Grid'
import { Card } from '../structure/Card'
import { Stat } from '../structure/Stat'
import {
  AppShell,
  type AppShellProps,
  type NavGroupProps,
  type NavItemProps,
  type UserCardProps,
} from './AppShell'
import { reactAdapter } from '../conformance/react'
import { PageTransitions } from '../conventions/PageTransitions'
import { states as appShellStates } from './app-shell.states'
import { ListPage, type ListPageProps } from './ListPage'
import { DensityScope } from '../exceptions/Scopes'
import { FormPage } from './FormPage'

/**
 * The archetypes, which own the pattern-scoped tokens. These tests check two
 * things. The tokens are declared on the root, so they exist only while the
 * pattern is mounted and a change is a one-line edit. And the hierarchy the
 * slots define is actually enforced.
 */

beforeAll(installTestTheme)

const EMPTY = { title: 'No tickets yet', description: 'Nothing has arrived.' }

function Tickets() {
  return (
    <Table label="Tickets">
      <Table.Body>
        <Table.Row>
          <Table.Cell>T-1041</Table.Cell>
        </Table.Row>
      </Table.Body>
    </Table>
  )
}

function shell(props?: Partial<AppShellProps>) {
  const { container } = render(
    <AppShell sidebar={<Button variant="ghost" tone="neutral" label="Inbox" />} {...props}>
      <Stack p={6}>
        <p>page</p>
      </Stack>
    </AppShell>,
  )
  return container.firstElementChild as HTMLElement
}

function readVar(node: Element, name: string): string {
  return getComputedStyle(node).getPropertyValue(name).trim()
}

/**
 * The value of a pattern token inside its own scope, in pixels.
 *
 * `getPropertyValue` returns the declaration text, which is a `calc()` because
 * these tokens are computed from space tokens. To get the number, the browser
 * must evaluate it, which needs a probe element inside the scope. That is also
 * the only place a scoped token has a value.
 */
function scopedLength(scope: Element, name: string): number {
  const probe = document.createElement('div')
  probe.style.inlineSize = `var(${name})`
  scope.append(probe)
  const value = Number.parseFloat(getComputedStyle(probe).inlineSize)
  probe.remove()
  return value
}

/** The horizontal centre of a box, in the viewport. */
function middle(node: Element): number {
  const box = node.getBoundingClientRect()
  return box.left + box.width / 2
}

/**
 * The horizontal centre of the rail inside its end border, in the viewport. The border is drawn
 * at the rail's end only, so the box inside it starts at the rail's start and is `clientWidth`
 * wide.
 */
function railMiddle(rail: HTMLElement): number {
  return rail.getBoundingClientRect().left + rail.clientLeft + rail.clientWidth / 2
}

describe('the closed surfaces', () => {
  it('leave no way to style either archetype from a call site', () => {
    assertGoverned<AppShellProps>(true)
    assertGoverned<ListPageProps>(true)
  })
})

describe('AppShell — the pattern scope', () => {
  it('declares its tokens on its own root, and nowhere above it', () => {
    const root = shell()
    for (const token of [
      '--pm-shell-topbar-height',
      '--pm-shell-sidebar-width',
      '--pm-shell-sidebar-width-collapsed',
    ]) {
      expect(readVar(root, token), token).not.toBe('')
      // This is what makes them pattern-scoped: they do not exist on a page with
      // no shell.
      expect(readVar(document.documentElement, token), token).toBe('')
    }
  })

  it('builds the frame from them, so a change is a one-line edit', () => {
    const root = shell({ topbar: { trailing: <Button size="sm" label="New" /> } })
    const topbar = root.querySelector('header') as HTMLElement
    expect(topbar.getBoundingClientRect().height).toBeCloseTo(
      scopedLength(root, '--pm-shell-topbar-height'),
      0,
    )
    const sidebar = screen.getByRole('navigation', { name: 'Primary' })
    expect(sidebar.getBoundingClientRect().width).toBeCloseTo(
      scopedLength(root, '--pm-shell-sidebar-width'),
      0,
    )
  })

  it('scales them with density, because they are computed from space tokens', () => {
    const root = shell()
    const standard = scopedLength(root, '--pm-shell-sidebar-width')

    root.setAttribute('data-density', 'compact')
    const compact = scopedLength(root, '--pm-shell-sidebar-width')
    expect(compact).toBeLessThan(standard)
    root.removeAttribute('data-density')
  })
})

describe('AppShell — the frame', () => {
  it('puts the landmarks where a reader expects them', () => {
    shell({ topbar: { trailing: <Button size="sm" label="New" /> } })
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeTruthy()
    expect(screen.getByRole('banner')).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
  })

  it('contains no h1, because the page inside it has the only one', () => {
    const root = shell()
    expect(root.querySelector('h1')).toBeNull()
  })

  it('draws no topbar that holds nothing at frame widths, so the page starts at the top', () => {
    const bare = shell()
    const header = bare.querySelector('header') as HTMLElement
    expect(getComputedStyle(header).display).toBe('none')
    expect(screen.getByRole('main').getBoundingClientRect().top).toBeCloseTo(
      bare.getBoundingClientRect().top,
      0,
    )
  })

  it('draws the topbar that holds a slot, at the topbar’s height', () => {
    const root = shell({ topbar: { trailing: <Button size="sm" label="New" /> } })
    const header = root.querySelector('header') as HTMLElement
    expect(header.getBoundingClientRect().height).toBeCloseTo(
      scopedLength(root, '--pm-shell-topbar-height'),
      0,
    )
  })

  it('draws the topbar along the top, with the navigation on top, whatever it holds', () => {
    const root = shell({ navigation: 'top' })
    expect(
      (root.querySelector('header') as HTMLElement).getBoundingClientRect().height,
    ).toBeGreaterThan(0)
  })

  it('draws the topbar on a phone with the drawer, for its menu button', async () => {
    await page.viewport(375, 740)
    try {
      shell()
      await vi.waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Open navigation' }).getBoundingClientRect().width,
        ).toBeGreaterThan(0),
      )
    } finally {
      await page.viewport(1280, 800)
    }
  })

  it('draws no topbar on a phone with the bar when it holds nothing', async () => {
    await page.viewport(375, 740)
    try {
      const root = shell({
        compactNavigation: 'bar',
        sidebar: <AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" current />,
      })
      const header = root.querySelector('header') as HTMLElement
      await vi.waitFor(() => expect(getComputedStyle(header).display).toBe('none'))
    } finally {
      await page.viewport(1280, 800)
    }
  })

  it('starts with a skip link that stays hidden until it is focused', async () => {
    const root = shell()
    const skip = root.querySelector('a') as HTMLAnchorElement
    expect(root.firstElementChild).toBe(skip)
    expect(skip.getAttribute('href')).toBe('#content')
    expect(skip.getBoundingClientRect().top).toBeLessThan(0)

    skip.focus({ focusVisible: true } as FocusOptions)
    await vi.waitFor(() => expect(skip.getBoundingClientRect().top).toBeGreaterThanOrEqual(0))
    expect(getComputedStyle(skip).outlineStyle).toBe('solid')
  })

  it('contains what it scrolls, so a hidden caption far down the page does not scroll the document', () => {
    render(
      <AppShell sidebar={<Button variant="ghost" tone="neutral" label="Inbox" />}>
        <Stack p={6}>
          <Grid columns={1} gap={10}>
            {Array.from({ length: 40 }, (_, index) => (
              <Card key={index}>
                <Stat label="Open" value="12" />
              </Card>
            ))}
            <Table label="Tickets" caption="Open tickets">
              <Table.Body>
                <Table.Row>
                  <Table.Cell>T-1041</Table.Cell>
                </Table.Row>
              </Table.Body>
            </Table>
          </Grid>
        </Stack>
      </AppShell>,
    )
    const main = screen.getByRole('main')
    // The page is longer than the region, and the region is what scrolls.
    expect(main.scrollHeight).toBeGreaterThan(main.clientHeight * 2)
    // The table's name is hidden text, positioned absolutely at the end of the
    // page. It belongs to the region, so it adds nothing to the document.
    const caption = main.querySelector('caption') as HTMLElement
    expect(getComputedStyle(caption).position).toBe('absolute')
    expect(caption.offsetParent).toBe(main)
    const page = document.documentElement
    expect(page.scrollHeight).toBe(page.clientHeight)
  })

  it('points the skip link at the content region it names', () => {
    shell()
    expect(screen.getByRole('main').id).toBe('content')
  })
})

describe('AppShell — collapse', () => {
  it('narrows the rail to the collapsed token', () => {
    const root = shell({ defaultCollapsed: true })
    expect(root.dataset['collapsed']).toBe('')
    const sidebar = screen.getByRole('navigation', { name: 'Primary' })
    expect(sidebar.getBoundingClientRect().width).toBeCloseTo(
      scopedLength(root, '--pm-shell-sidebar-width-collapsed'),
      0,
    )
  })

  it('toggles from a real button whose label says what will happen', async () => {
    const onCollapsedChange = vi.fn()
    const root = shell({ onCollapsedChange })
    await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(onCollapsedChange).toHaveBeenCalledWith(true)
    expect(root.dataset['collapsed']).toBe('')
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeTruthy()
  })

  it('animates only the width, its one structural change', () => {
    const root = shell()
    const transition = getComputedStyle(root).transitionProperty
    expect(transition).toContain('grid-template-columns')
  })

  it('keeps the rail content visible when it is narrow', () => {
    // The shell hides only its own item's label. In content it did not compose
    // it cannot tell a label from an icon, and hiding the whole nav would make
    // the collapsed rail useless. Adapting that content is the application's
    // job, and `overflow: hidden` clips what does not fit.
    const root = shell({ defaultCollapsed: true })
    const nav = root.querySelector('nav > div') as HTMLElement
    expect(getComputedStyle(nav).opacity).toBe('1')
    expect(getComputedStyle(screen.getByRole('navigation', { name: 'Primary' })).overflow).toBe(
      'hidden',
    )
    expect(screen.getByRole('button', { name: 'Inbox' })).toBeTruthy()
  })

  it('is shown in the fixture with a brand the narrow rail has room for', () => {
    // The brand is the application's content, so the rail cuts a wordmark at both
    // ends. The collapsed entries pass a mark, as an application does.
    const collapsed = appShellStates.entries.filter((entry) => entry.name.includes('collapsed'))
    expect(collapsed.length).toBeGreaterThan(0)
    for (const entry of collapsed) {
      const view = render(<>{entry.render()}</>)
      const rail = screen.getByRole('navigation', { name: 'Primary' })
      // The head row's first child is the brand row, and its child is what the caller passed.
      const brand = rail.firstElementChild?.firstElementChild?.firstElementChild as HTMLElement
      const box = brand.getBoundingClientRect()
      expect(box.width, entry.name).toBeGreaterThan(0)
      expect(box.left, entry.name).toBeGreaterThanOrEqual(rail.getBoundingClientRect().left)
      expect(box.right, entry.name).toBeLessThanOrEqual(rail.getBoundingClientRect().right)
      view.unmount()
    }
  })
})

/**
 * An agent and the shell (`design/archetypes/app-shell.md`, Agent): it collapses and expands the
 * rail through the shell's own toggle in both forms, and reads the drawer. The two toggles are
 * withheld, and the rail's own members are listed within the shell.
 */
describe('AppShell — an agent', () => {
  afterEach(async () => {
    await page.viewport(1280, 800)
  })

  it('collapses an uncontrolled and a controlled rail, and reaches neither toggle', async () => {
    const free = vi.fn()
    const held = vi.fn()
    function Held() {
      const [collapsed, setCollapsed] = useState(true)
      return (
        <AppShell
          sidebar={<p>Held rail</p>}
          collapsed={collapsed}
          onCollapsedChange={(next) => {
            held(next)
            setCollapsed(next)
          }}
          messages={{
            primaryNavigation: 'Held',
            expandSidebar: 'Expand',
            collapseSidebar: 'Collapse',
            closeNavigation: 'Close',
            openNavigation: 'Open',
          }}
        >
          <Stack p={6}>
            <p>page</p>
          </Stack>
        </AppShell>
      )
    }
    shell({ onCollapsedChange: free })
    render(<Held />)
    const bridge = createAgentBridge()
    try {
      const members = bridge.snapshot().members
      expect(members.map((member) => [member.member, member.name, member.within])).toEqual([
        ['AppShell', 'Primary', undefined],
        ['Button', 'Inbox', members[0]?.id],
        ['AppShell', 'Held', undefined],
      ])
      const [one, , two] = members
      // The rail holds a Button and no NavItem, so it offers no destination.
      expect(one?.state).toEqual({ collapsed: false, open: false, destinations: [], current: null })
      const collapsed = await bridge.act([{ id: one?.id, action: 'collapse' }])
      expect(collapsed.results[0]).toMatchObject({
        ok: true,
        changed: { collapsed: { from: false, to: true } },
      })
      expect(free).toHaveBeenCalledWith(true)
      const expanded = await bridge.act([{ id: two?.id, action: 'expand' }])
      expect(expanded.results[0]).toMatchObject({
        ok: true,
        changed: { collapsed: { from: true, to: false } },
      })
      expect(held).toHaveBeenCalledWith(false)
      // Each shell's collapse toggle in its rail and drawer button in its topbar.
      const unlisted = agentRegistrations().filter(
        ({ member, id }) => member === 'Button' && !members.some((listed) => listed.id === id),
      )
      expect(unlisted).toHaveLength(4)
      for (const { id } of unlisted) {
        const { results } = await bridge.act([{ id, action: 'press' }])
        expect(results[0]).toMatchObject({ ok: false, error: { code: 'unknown-member' } })
      }
    } finally {
      bridge.dispose()
    }
  })

  it('refuses to collapse a rail that is a drawer or is not drawn, and reads the drawer', async () => {
    const onCollapsedChange = vi.fn()
    const { unmount } = render(
      <AppShell sidebar={<p>rail</p>} navigation="top" onCollapsedChange={onCollapsedChange}>
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    const bridge = createAgentBridge()
    try {
      const refused = async () => {
        const [shellMember] = bridge.snapshot().members
        for (const action of ['collapse', 'expand']) {
          const { results } = await bridge.act([{ id: shellMember?.id, action }])
          expect(results[0]).toMatchObject({
            ok: false,
            error: { code: 'failed', message: expect.stringContaining('no width to change') },
          })
        }
      }
      await refused()
      unmount()
      shell({ onCollapsedChange })
      await page.viewport(600, 800)
      await refused()
      expect(onCollapsedChange).not.toHaveBeenCalled()
      await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
      await vi.waitFor(() => expect(bridge.snapshot().members[0]?.state['open']).toBe(true))
    } finally {
      bridge.dispose()
    }
  })

  it('opens and closes the drawer as its menu button does, and refuses where there is none', async () => {
    shell()
    const bridge = createAgentBridge()
    try {
      const id = bridge.snapshot().members[0]?.id
      for (const action of ['open', 'close']) {
        const { results } = await bridge.act([{ id, action }])
        expect(results[0]).toMatchObject({
          ok: false,
          error: { code: 'failed', message: expect.stringContaining('There is no drawer here') },
        })
      }
      await page.viewport(600, 800)
      const menu = await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' }))
      const opened = await bridge.act([{ id, action: 'open' }])
      expect(opened.results[0]).toMatchObject({
        ok: true,
        changed: { open: { from: false, to: true } },
      })
      // Focus follows the drawer into the rail, as after a press on the button.
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('navigation', { name: 'Primary' })),
      )
      const closed = await bridge.act([{ id, action: 'close' }])
      expect(closed.results[0]).toMatchObject({
        ok: true,
        changed: { open: { from: true, to: false } },
      })
      await vi.waitFor(() => expect(document.activeElement).toBe(menu))
    } finally {
      bridge.dispose()
    }
  })
})

/**
 * An agent and the application's destinations (`design/archetypes/app-shell.md`, Agent): the
 * shell reads its NavItems from its navigation in the document, marks the current one, and goes to
 * one by pressing it. The conformance law runs `go` on every renderer and sees the press; these
 * tests hold what it does not see.
 */
describe('AppShell — an agent goes to a destination', () => {
  afterEach(async () => {
    await page.viewport(1280, 800)
  })

  /** A rail with two groups whose Settings share a label, links and buttons, and a foot. */
  function Rail({
    current = '/inbox',
    navigation,
    onNavigate,
    onSelect,
  }: {
    /** The `href` of the current item, or `null` for none. */
    current?: string | null
    navigation?: 'rail' | 'top'
    onNavigate?: (href: string) => void
    onSelect?: () => void
  }) {
    return (
      <AppShell
        navigation={navigation}
        sidebar={
          <>
            <AppShell.NavGroup label="Platform">
              <AppShell.NavItem
                icon="inbox"
                label="Inbox"
                href="/inbox"
                current={current === '/inbox'}
                onNavigate={onNavigate}
              />
              <AppShell.NavItem
                icon="archive"
                label="Archive"
                href="/archive"
                current={current === '/archive'}
                onNavigate={onNavigate}
              />
              <AppShell.NavItem icon="settings" label="Settings" onSelect={onSelect} />
            </AppShell.NavGroup>
            <AppShell.NavGroup label="Workspace">
              <AppShell.NavItem icon="settings" label="Settings" />
            </AppShell.NavGroup>
          </>
        }
        sidebarFooter={<AppShell.NavItem icon="user" label="Rowan" href="/profile" />}
      >
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>
    )
  }

  const DESTINATIONS = [
    { id: '/inbox', label: 'Inbox' },
    { id: '/archive', label: 'Archive' },
    { id: 'Platform / Settings', label: 'Settings' },
    { id: 'Workspace / Settings', label: 'Settings' },
    { id: '/profile', label: 'Rowan' },
  ]

  it('reads every NavItem, the foot’s included, and marks the current one', () => {
    const { rerender } = render(<Rail />)
    const bridge = createAgentBridge()
    try {
      const [shellMember] = bridge.snapshot().members
      expect(shellMember?.state['destinations']).toEqual(DESTINATIONS)
      expect(shellMember?.state['current']).toBe('/inbox')
      rerender(<Rail current="/archive" />)
      expect(bridge.snapshot().members[0]?.state['current']).toBe('/archive')
      rerender(<Rail current={null} />)
      expect(bridge.snapshot().members[0]?.state['current']).toBeNull()
    } finally {
      bridge.dispose()
    }
  })

  it('reads the same destinations in the rail, along the top and in the drawer, open or closed', async () => {
    const { rerender } = render(<Rail />)
    const bridge = createAgentBridge()
    const read = () => {
      const [shellMember] = bridge.snapshot().members
      return [shellMember?.state['destinations'], shellMember?.state['current']]
    }
    try {
      expect(read()).toEqual([DESTINATIONS, '/inbox'])
      rerender(<Rail navigation="top" />)
      expect(read()).toEqual([DESTINATIONS, '/inbox'])
      await page.viewport(600, 800)
      const nav = document.querySelector('nav[aria-label="Primary"]') as HTMLElement
      await vi.waitFor(() => expect(getComputedStyle(nav).visibility).toBe('hidden'))
      // The closed drawer keeps its items in the document, out of sight.
      expect(read()).toEqual([DESTINATIONS, '/inbox'])
      const id = bridge.snapshot().members[0]?.id
      await bridge.act([{ id, action: 'open' }])
      expect(bridge.snapshot().members[0]?.state['open']).toBe(true)
      expect(read()).toEqual([DESTINATIONS, '/inbox'])
    } finally {
      bridge.dispose()
    }
  })

  it('goes to a link through onNavigate, as a press does', async () => {
    const onNavigate = vi.fn()
    render(<Rail onNavigate={onNavigate} />)
    const bridge = createAgentBridge()
    try {
      const id = bridge.snapshot().members[0]?.id
      const { results } = await bridge.act([{ id, action: 'go', value: '/archive' }])
      expect(results[0]).toMatchObject({ ok: true, id })
      expect(onNavigate).toHaveBeenCalledOnce()
      expect(onNavigate).toHaveBeenCalledWith('/archive')
    } finally {
      bridge.dispose()
    }
  })

  it('goes to a link with no onNavigate through the anchor’s own click, and to a button', async () => {
    const onSelect = vi.fn()
    render(<Rail onSelect={onSelect} />)
    const clicks: { href: string | null; followed: boolean }[] = []
    // Last on the way out, after the shell's own handlers: the click the browser would follow.
    // The test stops the browser there, so the page under test stays.
    const followed = (event: Event) => {
      const link = (event.target as Element).closest('a')
      clicks.push({ href: link?.getAttribute('href') ?? null, followed: !event.defaultPrevented })
      event.preventDefault()
    }
    window.addEventListener('click', followed)
    const bridge = createAgentBridge()
    try {
      const id = bridge.snapshot().members[0]?.id
      const link = await bridge.act([{ id, action: 'go', value: '/profile' }])
      expect(link.results[0]).toMatchObject({ ok: true })
      expect(clicks).toEqual([{ href: '/profile', followed: true }])
      const button = await bridge.act([{ id, action: 'go', value: 'Platform / Settings' }])
      expect(button.results[0]).toMatchObject({ ok: true })
      expect(onSelect).toHaveBeenCalledOnce()
    } finally {
      window.removeEventListener('click', followed)
      bridge.dispose()
    }
  })

  it('refuses a destination the document marks disabled, and presses nothing', async () => {
    const onNavigate = vi.fn()
    render(<Rail onNavigate={onNavigate} />)
    // A NavItem takes no `disabled`; the mark stands for an item another component draws disabled.
    document.querySelector('a[href="/archive"]')?.setAttribute('aria-disabled', 'true')
    const bridge = createAgentBridge()
    try {
      const [shellMember] = bridge.snapshot().members
      expect(shellMember?.state['destinations']).toContainEqual({
        id: '/archive',
        label: 'Archive',
        disabled: true,
      })
      const { results } = await bridge.act([
        { id: shellMember?.id, action: 'go', value: '/archive' },
      ])
      expect(results[0]).toMatchObject({ ok: false, error: { code: 'invalid-value' } })
      const unknown = await bridge.act([{ id: shellMember?.id, action: 'go', value: 'Settings' }])
      expect(unknown.results[0]).toMatchObject({ ok: false, error: { code: 'invalid-value' } })
      expect(onNavigate).not.toHaveBeenCalled()
    } finally {
      bridge.dispose()
    }
  })
})

/**
 * The shell owns its nav item. Button centres its content and has no alignment
 * prop by design, so a stretched Button cannot be a nav row. Under the
 * promotion rule (repeated escape-hatch use for a recurring need means the
 * pattern joins the vocabulary), the shell owns the item as ListPage owns its
 * slots.
 */
describe('AppShell.NavItem', () => {
  function mountItem(node: React.ReactElement): HTMLElement {
    return render(node).container.firstElementChild as HTMLElement
  }

  function rail(props?: Partial<React.ComponentProps<typeof AppShell.NavItem>>) {
    const { container } = render(<AppShell.NavItem icon="inbox" label="Inbox" {...props} />)
    return container.firstElementChild as HTMLElement
  }

  it('has no style escape hatch', () => {
    assertGoverned<NavItemProps>(true)
  })

  it('is a real button, not a div with a click handler', async () => {
    const onSelect = vi.fn()
    rail({ onSelect })
    const item = screen.getByRole('button', { name: 'Inbox' })

    await userEvent.click(item)
    expect(onSelect).toHaveBeenCalledTimes(1)

    // A real button handles the keyboard with no extra code.
    item.focus()
    await userEvent.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledTimes(2)
  })

  it('is start-aligned, which is why it is not a Button', () => {
    const short = rail({ label: 'Inbox' })
    const long = rail({ label: 'Escalations awaiting a second reviewer' })

    const glyphX = (item: HTMLElement) =>
      (item.querySelector('svg') as SVGElement).getBoundingClientRect().left -
      item.getBoundingClientRect().left

    expect(getComputedStyle(short).justifyContent).toBe('flex-start')
    expect(glyphX(short)).toBeCloseTo(glyphX(long), 1)
  })

  it('marks the current page visually and for screen readers', () => {
    const current = rail({ current: true })
    expect(current.dataset['current']).toBe('')
    expect(current.getAttribute('aria-current')).toBe('page')

    const rest = rail()
    expect(rest.hasAttribute('data-current')).toBe(false)
    expect(rest.getAttribute('aria-current')).toBeNull()
    expect(getComputedStyle(current).backgroundColor).not.toBe(
      getComputedStyle(rest).backgroundColor,
    )
  })

  it("gives selection precedence over hover, as Table's rows do", async () => {
    const current = rail({ current: true })
    const before = getComputedStyle(current).backgroundColor
    await userEvent.hover(current)
    expect(getComputedStyle(current).backgroundColor).toBe(before)
  })

  it('truncates a long label instead of wrapping the rail', () => {
    const item = rail({ label: 'Escalations awaiting a second reviewer' })
    const label = item.querySelector('span:nth-of-type(2)') as HTMLElement
    expect(getComputedStyle(label).textOverflow).toBe('ellipsis')
    expect(item.getBoundingClientRect().height).toBeCloseTo(
      rail({ label: 'Inbox' }).getBoundingClientRect().height,
      0,
    )
  })

  /**
   * The root swap (`link.md`). Rail items rendered as buttons cannot be
   * middle-clicked, have their link copied, or be opened in a new tab, and no
   * click handler can provide those.
   */
  it('is a real link when it has an href', async () => {
    const onSelect = vi.fn()
    // A fragment, because this is a real anchor. An absolute path would
    // navigate the test's own iframe away from the runner. That is correct
    // component behaviour, but it breaks the test.
    render(<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" onSelect={onSelect} />)

    const item = screen.getByRole('link', { name: 'Inbox' })
    expect(item.tagName).toBe('A')
    expect(item.getAttribute('href')).toBe('#inbox')

    // `onSelect` still fires on the link. A router takes the click through
    // `onNavigate` instead, which the next test holds.
    await userEvent.click(item)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('hands a click that would navigate this tab to onNavigate, and leaves the rest to the browser', async () => {
    // `link.md` §Routing: the row keeps its real destination, so a click with a
    // modifier key opens a tab, and only the click that would move this tab is
    // the app's router's.
    const onNavigate = vi.fn()
    const onSelect = vi.fn()
    render(
      <AppShell.NavItem
        icon="inbox"
        label="Inbox"
        href="#inbox"
        onNavigate={onNavigate}
        onSelect={onSelect}
      />,
    )
    const item = screen.getByRole('link', { name: 'Inbox' })
    const decisions: boolean[] = []
    // Hears each click after the row, records whether the row took it, and
    // stops the browser's navigation either way so the runner's page stays.
    const watch = (event: MouseEvent) => {
      decisions.push(event.defaultPrevented)
      event.preventDefault()
    }
    document.addEventListener('click', watch)
    await userEvent.click(item)
    item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }))
    document.removeEventListener('click', watch)

    expect(decisions).toEqual([true, false])
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#inbox')
    // `onSelect` keeps firing on every click, as it did before the seam.
    expect(onSelect).toHaveBeenCalledTimes(2)
  })

  it('has no navigation to route without an href', async () => {
    const onNavigate = vi.fn()
    render(<AppShell.NavItem icon="inbox" label="Inbox" onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: 'Inbox' }))
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('marks the current page in either root', () => {
    render(<AppShell.NavItem label="Inbox" href="#inbox" current />)
    const item = screen.getByRole('link', { name: 'Inbox' })
    expect(item.getAttribute('aria-current')).toBe('page')
    expect(item.dataset['current']).toBe('')
  })

  it('looks the same in either root', () => {
    // Link's semantics with NavItem's recipe. The two roots must look identical,
    // or the rail would shift when an item gained an href.
    const asButton = mountItem(<AppShell.NavItem icon="inbox" label="Inbox" />)
    const asLink = mountItem(<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" />)

    for (const property of [
      'blockSize',
      'paddingInlineStart',
      'justifyContent',
      'color',
    ] as const) {
      expect(getComputedStyle(asLink)[property], property).toBe(
        getComputedStyle(asButton)[property],
      )
    }
  })

  it('keeps its name when the rail collapses, and only hides the visible label', () => {
    render(
      <AppShell defaultCollapsed sidebar={<AppShell.NavItem icon="inbox" label="Inbox" />}>
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )

    // Still findable by name, because the label is clipped, not unmounted.
    // Otherwise the collapsed rail would be unusable.
    const item = screen.getByRole('button', { name: 'Inbox' })
    const label = item.querySelector('span:nth-of-type(2)') as HTMLElement

    expect(label.getBoundingClientRect().width).toBeLessThan(2)
    const glyph = item.querySelector('svg')
    expect(glyph).not.toBeNull()
    // The glyph centres in the folded rail. The item places it by a start inset, not by the
    // row's alignment, so the test measures where its centre is.
    const rail = screen.getByRole('navigation', { name: 'Primary' })
    expect(middle(glyph as SVGSVGElement)).toBeCloseTo(railMiddle(rail), 0)
  })

  it('shows a tooltip only when the rail is collapsed', async () => {
    // Screen readers do not need it, because the label is clipped, not
    // unmounted. The tooltip is for sighted pointer users, who would otherwise
    // see only a glyph.
    const bubble = () => document.querySelector('[data-motion-pattern]')

    render(
      <AppShell defaultCollapsed sidebar={<AppShell.NavItem icon="inbox" label="Inbox" />}>
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    // Focus, not hover, for the same reason Tooltip's own suite uses it: focus
    // is deterministic, and both open the same bubble.
    screen.getByRole('button', { name: 'Inbox' }).focus()
    await vi.waitFor(() => expect(bubble()).not.toBeNull(), { timeout: 3000 })
    expect(bubble()?.textContent).toBe('Inbox')

    // The shell provides the tooltip context itself, so this works without a
    // provider from the caller. Otherwise the frame would throw when it
    // collapses.
    cleanup()

    render(
      <AppShell sidebar={<AppShell.NavItem icon="inbox" label="Inbox" />}>
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    screen.getByRole('button', { name: 'Inbox' }).focus()
    // When expanded, the label is visible, and a tooltip repeating it is the
    // standard tooltip misuse.
    await new Promise((resolve) => setTimeout(resolve, 800))
    expect(bubble()).toBeNull()
  })
})

/**
 * The current row as the system chooses it (`overrides.nav.current`, written as the flag
 * `--pm-nav-current`). Each test sets the flag on an ancestor, as the theme sets it on the root,
 * and measures the current row against a probe that draws the two roles the recipe names.
 */
describe('AppShell.NavItem — the current row as the system chooses it', () => {
  afterEach(cleanup)

  function drawn(flags: Record<string, string>, fill: string, text: string) {
    render(
      <div style={flags as CSSProperties}>
        <AppShell.NavItem icon="inbox" label="Inbox" current />
        <AppShell.NavItem icon="archive" label="Archive" />
        <span data-testid="probe" style={{ color: `var(${text})`, background: `var(${fill})` }} />
      </div>,
    )
    const current = screen.getByRole('button', { name: 'Inbox' })
    return {
      current,
      rest: screen.getByRole('button', { name: 'Archive' }),
      probe: getComputedStyle(screen.getByTestId('probe')),
      glyph: getComputedStyle(current.querySelector('svg') as SVGElement),
    }
  }

  it('fills the current row with the selection by default', () => {
    // No flag of its own: the installed theme writes the default, `selection`.
    const { current, rest, probe, glyph } = drawn({}, '--pm-selection-bg', '--pm-selection-text')
    expect(getComputedStyle(current).backgroundColor).toBe(probe.backgroundColor)
    expect(getComputedStyle(current).color).toBe(probe.color)
    expect(glyph.color).toBe(probe.color)
    expect(getComputedStyle(rest).backgroundColor).toBe('rgba(0, 0, 0, 0)')
  })

  it('fills the current row with the accent under `solid`, as a solid Button', () => {
    const { current, rest, probe, glyph } = drawn(
      { '--pm-nav-current': 'solid' },
      '--pm-accent-bg',
      '--pm-accent-contrast',
    )
    expect(getComputedStyle(current).backgroundColor).toBe(probe.backgroundColor)
    expect(getComputedStyle(current).color).toBe(probe.color)
    expect(glyph.color).toBe(probe.color)
    expect(getComputedStyle(rest).backgroundColor).toBe('rgba(0, 0, 0, 0)')
  })

  it('fills the current row one neutral step from the rail under `neutral`, and hover takes no fill', async () => {
    // On the rail's `bg.subtle` the step is `bg.raised`, SegmentedControl's checked segment.
    const { current, rest, probe, glyph } = drawn(
      { '--pm-nav-current': 'neutral' },
      '--pm-bg-raised',
      '--pm-text-primary',
    )
    expect(getComputedStyle(current).backgroundColor).toBe(probe.backgroundColor)
    expect(getComputedStyle(current).color).toBe(probe.color)
    expect(glyph.color).toBe(probe.color)
    // In light mode the hover's `bg.surface` is the colour of `bg.raised`, so a row under the
    // pointer changes its text alone and never looks current.
    await userEvent.hover(rest)
    await vi.waitFor(() => expect(getComputedStyle(rest).color).toBe(probe.color))
    expect(getComputedStyle(rest).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await userEvent.unhover(rest)
  })

  it('fills the current row with the neutral wash under `neutral` on a rail on the surface', () => {
    // `bg.raised` is the surface's own colour in light mode, so on the surface the step is the
    // neutral wash, which the wash law holds past every surface.
    const { current, probe } = drawn(
      { '--pm-nav-current': 'neutral', '--pm-shell-rail': 'surface' },
      '--pm-neutral-subtle',
      '--pm-text-primary',
    )
    expect(getComputedStyle(current).backgroundColor).toBe(probe.backgroundColor)
    expect(getComputedStyle(current).color).toBe(probe.color)
  })
})

/**
 * The inverse rail (`overrides.shell.rail: inverse`). The theme writes it as a block of its own,
 * so the test installs a pairing whose system chooses it, and restores the house test theme after.
 */
describe('AppShell — the inverse rail', () => {
  const railed = resolveTheme(
    composeTheme(
      { ...exampleQuietSystem, overrides: { shell: { rail: 'inverse' } } },
      exampleVioletPalette,
    ),
  )

  beforeAll(() => {
    installThemeCSS(emitThemesCSS([railed]))
    document.documentElement.setAttribute(DATA_ATTRS.system, railed.system)
    document.documentElement.setAttribute(DATA_ATTRS.palette, railed.palette)
    document.documentElement.setAttribute(DATA_ATTRS.mode, 'light')
  })

  afterAll(installTestTheme)
  afterEach(cleanup)

  it('draws the rail in the other mode’s roles, and its labels with them', () => {
    render(
      <>
        <AppShell
          sidebar={
            <>
              <AppShell.NavItem icon="inbox" label="Inbox" current />
              <AppShell.NavItem icon="archive" label="Archive" />
            </>
          }
        >
          <Stack p={6}>
            <p>page</p>
          </Stack>
        </AppShell>
        {/* What an inverse region draws, and what the page draws, for the rail to be measured
            against. */}
        <div data-tone="inverse">
          <span
            data-testid="inverse"
            style={{ color: 'var(--pm-text-secondary)', background: 'var(--pm-bg-subtle)' }}
          />
          <span
            data-testid="inverse-current"
            style={{ color: 'var(--pm-selection-text)', background: 'var(--pm-selection-bg)' }}
          />
        </div>
        <span
          data-testid="page"
          style={{ color: 'var(--pm-text-secondary)', background: 'var(--pm-bg-subtle)' }}
        />
      </>,
    )
    const inverse = getComputedStyle(screen.getByTestId('inverse'))
    const inverseCurrent = getComputedStyle(screen.getByTestId('inverse-current'))
    const page = getComputedStyle(screen.getByTestId('page'))
    const rail = screen.getByRole('navigation', { name: 'Primary' })

    // The rail's fill is `bg.subtle`, resolved in the other mode: a dark rail on a light page.
    expect(page.backgroundColor).not.toBe(inverse.backgroundColor)
    expect(getComputedStyle(rail).backgroundColor).toBe(inverse.backgroundColor)
    expect(getComputedStyle(rail).colorScheme).toBe('dark')
    // A label in it resolves to the inverse text role, not the page's.
    const label = screen.getByRole('button', { name: 'Archive' })
    expect(page.color).not.toBe(inverse.color)
    expect(getComputedStyle(label).color).toBe(inverse.color)
    // The current row comes with it, in the other mode's selection roles.
    const current = screen.getByRole('button', { name: 'Inbox' })
    expect(getComputedStyle(current).backgroundColor).toBe(inverseCurrent.backgroundColor)
    expect(getComputedStyle(current).color).toBe(inverseCurrent.color)
    // The content region keeps the page's tone: the choice is the rail's.
    expect(getComputedStyle(screen.getByRole('main')).colorScheme).toBe('light')
  })

  it('leaves the row along the top in the page’s tone', () => {
    render(
      <AppShell navigation="top" sidebar={<AppShell.NavItem icon="inbox" label="Inbox" />}>
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    const rail = screen.getByRole('navigation', { name: 'Primary' })
    expect(getComputedStyle(rail).colorScheme).toBe('light')
    expect(getComputedStyle(rail).getPropertyValue('--pm-bg-subtle').trim()).toBe(
      railed.color.light['bg.subtle'],
    )
  })
})

/**
 * AppShell.NavGroup. A rail is made of labelled sections, as in the spec and
 * the common sidebar composition.
 */
describe('AppShell.NavItem — the application’s navigation', () => {
  afterEach(cleanup)

  it('routes through the navigation the application gave PageTransitions, and its own wins', async () => {
    const app = vi.fn()
    const own = vi.fn()
    render(
      <PageTransitions onNavigate={app}>
        <AppShell
          sidebar={
            <>
              <AppShell.NavItem label="Inbox" href="/inbox" />
              <AppShell.NavItem label="Archive" href="/archive" onNavigate={own} />
            </>
          }
        >
          <Stack p={6}>
            <p>page</p>
          </Stack>
        </AppShell>
      </PageTransitions>,
    )
    await userEvent.click(screen.getByRole('link', { name: 'Inbox' }))
    expect(app).toHaveBeenCalledWith('/inbox')
    await userEvent.click(screen.getByRole('link', { name: 'Archive' }))
    expect(own).toHaveBeenCalledWith('/archive')
    expect(app).toHaveBeenCalledTimes(1)
  })

  it('leaves a click to the browser where no navigation was given', () => {
    render(
      <AppShell sidebar={<AppShell.NavItem label="Inbox" href="#inbox" />}>
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
    screen.getByRole('link', { name: 'Inbox' }).dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })
})

describe('AppShell.NavGroup', () => {
  function grouped(props?: Partial<AppShellProps>) {
    const { container } = render(
      <AppShell
        sidebar={
          <>
            <AppShell.NavGroup label="Platform">
              <AppShell.NavItem icon="inbox" label="Inbox" current />
              <AppShell.NavItem icon="add" label="New ticket" />
            </AppShell.NavGroup>
            <AppShell.NavGroup label="Workspace">
              <AppShell.NavItem icon="settings" label="Settings" />
            </AppShell.NavGroup>
          </>
        }
        {...props}
      >
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    return container.firstElementChild as HTMLElement
  }

  it('has no style escape hatch', () => {
    assertGoverned<NavGroupProps>(true)
  })

  it('names its section for screen readers as well as showing it', () => {
    grouped()
    const platform = screen.getByRole('group', { name: 'Platform' })
    expect(platform.textContent).toContain('Platform')
    expect(platform.contains(screen.getByRole('button', { name: 'Inbox' }))).toBe(true)
    expect(platform.contains(screen.getByRole('button', { name: 'Settings' }))).toBe(false)
  })

  it('writes its label in the one section-heading recipe, not a second one', () => {
    grouped()
    const label = screen.getByText('Platform')
    expect(getComputedStyle(label).textTransform).toBe('uppercase')
  })

  it('starts its label’s words where a row’s glyph starts', () => {
    // The label carries a NavItem's border, drawn in no colour, so its inset is a row's.
    grouped()
    const words = document.createRange()
    words.selectNodeContents(screen.getByText('Platform'))
    const glyph = screen
      .getByRole('button', { name: 'Inbox' })
      .querySelector('svg') as SVGSVGElement
    expect(
      Math.abs(words.getBoundingClientRect().left - glyph.getBoundingClientRect().left),
    ).toBeLessThanOrEqual(0.5)
  })

  it('does not put a heading above the page’s only h1', () => {
    const root = grouped()
    // A rail is not a document outline, and five sections would add five headings.
    expect(root.querySelectorAll('h1, h2, h3')).toHaveLength(0)
  })

  it('removes the label when the rail collapses, and keeps the name', () => {
    grouped({ defaultCollapsed: true })
    // Removed, not clipped, because a heading for a boundary that is no longer
    // drawn would announce a section nobody can see.
    expect(getComputedStyle(screen.getByText('Platform')).display).toBe('none')
    // Assistive technology still gets the structure.
    expect(screen.getByRole('group', { name: 'Platform' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Inbox' })).toBeTruthy()
  })
})

/**
 * AppShell.UserCard: the rail's foot.
 *
 * These tests cover the three reasons it is built in and not composed: two text
 * tiers, truncation in a fixed-width rail, and adapting to the collapse without
 * the application handling it.
 */
describe('AppShell.UserCard', () => {
  const LONG = {
    name: 'Aleksandra Wiśniewska-Kowalczyk',
    detail: 'aleksandra.wisniewska@northwind-logistics.example',
  }

  function railWith(props?: Partial<AppShellProps>) {
    const { container } = render(
      <AppShell
        sidebar={<AppShell.NavItem icon="inbox" label="Inbox" />}
        sidebarFooter={
          <AppShell.UserCard
            name="Rowan Ellis"
            detail="rowan@relay.example"
            end={
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                iconOnly
                icon="overflow"
                label="Account"
              />
            }
          />
        }
        {...props}
      >
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    return container.firstElementChild as HTMLElement
  }

  it('has no style escape hatch', () => {
    assertGoverned<UserCardProps>(true)
  })

  it('gives the two lines two tiers, which a composition cannot reach', () => {
    railWith()
    const name = getComputedStyle(screen.getByText('Rowan Ellis'))
    const detail = getComputedStyle(screen.getByText('rowan@relay.example'))

    // One step smaller and one tone lighter. `Text` stops at `sm` and its lowest
    // tone is `secondary`, so a composed pair would be the same size and nearly
    // the same colour, reading as two names instead of a name and an address.
    expect(Number.parseFloat(detail.fontSize)).toBeLessThan(Number.parseFloat(name.fontSize))
    expect(detail.color).not.toBe(name.color)
  })

  it('truncates both lines instead of letting the rail clip them mid-glyph', () => {
    render(
      <AppShell
        sidebar={<AppShell.NavItem icon="inbox" label="Inbox" />}
        sidebarFooter={<AppShell.UserCard {...LONG} />}
      >
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    const rail = screen.getByRole('navigation', { name: 'Primary' })
    for (const text of [LONG.name, LONG.detail]) {
      const line = screen.getByText(text)
      expect(getComputedStyle(line).textOverflow, text).toBe('ellipsis')
      // The line stays inside the rail, which is the purpose of the ellipsis.
      expect(line.getBoundingClientRect().right).toBeLessThanOrEqual(
        rail.getBoundingClientRect().right + 1,
      )
    }
  })

  it('is a row, not a control, and the only control is the one in the slot', () => {
    railWith()
    // The footer has one button, the menu trigger. If the row were itself a
    // button, the name would not be selectable and the trigger would be a
    // nested interactive element.
    expect(screen.getByRole('button', { name: 'Account' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Rowan Ellis/ })).toBeNull()
  })

  it('adapts to the collapse on its own, which is why it belongs to the shell', () => {
    railWith({ defaultCollapsed: true })

    // The name is clipped, not unmounted, so screen readers still read it.
    const name = screen.getByText('Rowan Ellis')
    expect(name.getBoundingClientRect().width).toBeLessThan(2)

    // The avatar stays and centres in the folded rail, as the nav glyph does. `.userText` is a
    // span, so the row is the nearest div above it.
    const card = name.closest('div') as HTMLElement
    const avatar = card.querySelector('svg, img, span[data-size]')
    expect(avatar).not.toBeNull()
    const rail = screen.getByRole('navigation', { name: 'Primary' })
    expect(middle(avatar as Element)).toBeCloseTo(railMiddle(rail), 0)

    // The control leaves the tab order instead of being clipped to a pixel. An
    // invisible trigger with an off-screen focus ring is what the drawer's
    // `visibility: hidden` also prevents.
    expect(screen.queryByRole('button', { name: 'Account' })).toBeNull()
  })
})

/**
 * The small viewport, the spec's deferred case. Below the reading width, two
 * columns leave only a rail and a narrow gutter, so the rail leaves the grid
 * and becomes a drawer over the content.
 *
 * The breakpoint depends on the viewport, so the tests set the viewport
 * explicitly instead of relying on a default.
 */
describe('AppShell — the drawer', () => {
  const NARROW = 600
  const WIDE = 1280

  async function narrow() {
    await page.viewport(NARROW, 800)
  }

  afterEach(async () => {
    await page.viewport(WIDE, 800)
  })

  it('takes the rail out of the grid and puts it over the page', async () => {
    const root = shell()
    const sidebar = screen.getByRole('navigation', { name: 'Primary' })
    await narrow()

    await vi.waitFor(() => expect(getComputedStyle(sidebar).position).toBe('fixed'))
    // It slides off instead of jumping, so the assertion must wait out the
    // transition. It ends closed, not only out of view.
    await vi.waitFor(() => expect(sidebar.getBoundingClientRect().right).toBeLessThanOrEqual(0))
    await vi.waitFor(() => expect(getComputedStyle(sidebar).visibility).toBe('hidden'))
    expect(root.dataset['drawer']).toBeUndefined()
  })

  it('cannot be reached by keyboard while it is closed', async () => {
    shell()
    const sidebar = screen.getByRole('navigation', { name: 'Primary' })
    await narrow()

    // A rail moved off-screen by a transform keeps its tab order, so a keyboard
    // user could tab into it and lose the focus ring off-screen.
    // `visibility: hidden` removes it from the tab order and the accessibility
    // tree together, which matches the state: the navigation is now behind a
    // button.
    await vi.waitFor(() => expect(screen.queryByRole('navigation')).toBeNull())
    expect(sidebar.isConnected).toBe(true)
  })

  it('moves focus with the drawer, in both directions', async () => {
    shell()
    await narrow()
    const menu = await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' }))

    // The rail comes before the topbar in the DOM, so a Tab from the button that
    // opened it would move past the navigation that just opened.
    await userEvent.click(menu)
    // Immediately, not after a frame. The rail is `visibility: hidden` while the
    // drawer is closed, and a transitioned `visibility` would still be hidden
    // when this effect runs. That is why the stylesheet removes it from the
    // transition when opening.
    expect(document.activeElement).toBe(screen.getByRole('navigation', { name: 'Primary' }))

    // Close through the scrim, as a pointer user would. The topbar's own toggle
    // is under the scrim while the drawer is open, as on any phone drawer.
    const [, scrim] = screen.getAllByRole('button', { name: 'Close navigation' })
    await userEvent.click(scrim as HTMLElement)
    await vi.waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Open navigation' }),
        ),
      { timeout: 3000 },
    )
  })

  it('offers no collapse toggle, because there is nothing to collapse', async () => {
    shell()
    await narrow()
    await userEvent.click(
      await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' })),
    )
    // A strip of glyphs floating over the content is not a useful state.
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: /sidebar/ })).toBeNull())
  })

  it('opens from the topbar menu button', async () => {
    const root = shell()
    await narrow()

    const menu = await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' }))
    await userEvent.click(menu)
    expect(root.dataset['drawer']).toBe('')
    const sidebar = screen.getByRole('navigation', { name: 'Primary' })
    await vi.waitFor(() => expect(sidebar.getBoundingClientRect().left).toBeCloseTo(0, 0))

    // The label says what the button will do next, as the collapse toggle's
    // does. There are now two such buttons, the toggle and the scrim, because
    // closing the drawer must work by keyboard as well as by tapping beside it.
    expect(screen.getAllByRole('button', { name: 'Close navigation' })).toHaveLength(2)
  })

  it('closes from a real button, not from a div beside it', async () => {
    const root = shell()
    await narrow()
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))

    // Two buttons now have the same name, the toggle and the scrim, and both do
    // the same thing. Closing must work by keyboard as well as by tapping beside
    // the drawer.
    const [, scrim] = screen.getAllByRole('button', { name: 'Close navigation' })
    await userEvent.click(scrim as HTMLElement)
    expect(root.dataset['drawer']).toBeUndefined()
  })

  it('closes when the page changes, because the reader chose the page from it', async () => {
    // With the app's own router the shell stays mounted from page to page, so
    // a drawer left open would cover the page just chosen. iOS and Android
    // close theirs the same way.
    const frame = (key: string) => (
      <AppShell
        sidebar={<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" />}
        transitionKey={key}
      >
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>
    )
    const { container, rerender } = render(frame('/tickets'))
    const root = container.firstElementChild as HTMLElement
    await narrow()
    await userEvent.click(
      await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' })),
    )
    expect(root.dataset['drawer']).toBe('')

    // The same page keeps it open.
    rerender(frame('/tickets'))
    expect(root.dataset['drawer']).toBe('')

    rerender(frame('/settings'))
    expect(root.dataset['drawer']).toBeUndefined()
    // Focus goes to the new page, which the reader chose, and not back to the button.
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')))
  })

  it('says whether it is open, and which region it opens', async () => {
    const root = shell()
    await narrow()
    const menu = await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' }))
    // The closed drawer is `visibility: hidden` once its slide ends, and a hidden element's
    // accessible name is empty, so a query by name depends on when it runs. The landmark is found
    // by the label it carries.
    const rail = root.querySelector('nav[aria-label="Primary"]') as HTMLElement
    expect(menu.getAttribute('aria-expanded')).toBe('false')
    expect(menu.getAttribute('aria-controls')).toBe(rail.id)
    expect(rail.id).not.toBe('')
    await userEvent.click(menu)
    expect(menu.getAttribute('aria-expanded')).toBe('true')
  })

  it('closes on Escape, and gives focus back to its button', async () => {
    const root = shell()
    await narrow()
    await userEvent.click(
      await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' })),
    )
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('NAV'))
    await userEvent.tab()
    await userEvent.keyboard('{Escape}')
    expect(root.dataset['drawer']).toBeUndefined()
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open navigation' })),
    )
  })

  it('leaves Escape to a menu opened from the rail', async () => {
    const { container } = render(
      <AppShell
        sidebar={
          <Menu
            trigger={<Button variant="ghost" tone="neutral" label="Ticket actions" />}
            items={[{ label: 'Assign to me', onSelect: () => {} }]}
          />
        }
      >
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    const root = container.firstElementChild as HTMLElement
    // Above the sheet breakpoint, so the menu is a popup beside its trigger.
    await page.viewport(700, 800)
    await userEvent.click(
      await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' })),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Ticket actions' }))
    await vi.waitFor(() => expect(screen.getByRole('menu')).toBeTruthy())
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(root.dataset['drawer']).toBe('')
    await userEvent.keyboard('{Escape}')
    expect(root.dataset['drawer']).toBeUndefined()
  })

  it('leaves only the rail and the scrim reachable while it is open', async () => {
    shell({ banner: <p>Maintenance tonight</p>, dock: <p>dock</p> })
    await narrow()
    const header = screen.getByRole('banner', { hidden: true })
    const main = screen.getByRole('main', { hidden: true })
    const behind = () =>
      [
        document.querySelector('a[href="#content"]'),
        screen.getByText('Maintenance tonight').parentElement,
        header,
        main,
        screen.getByText('dock').parentElement,
      ].map((element) => (element as HTMLElement).inert)
    expect(behind()).toEqual([false, false, false, false, false])

    await userEvent.click(
      await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' })),
    )
    expect(behind()).toEqual([true, true, true, true, true])
    expect(screen.getByRole('navigation', { name: 'Primary' }).inert).toBe(false)

    // Tab from the rail reaches the scrim, and nothing behind the drawer.
    const reached: (Element | null)[] = []
    for (let step = 0; step < 4; step++) {
      await userEvent.tab()
      reached.push(document.activeElement)
    }
    for (const element of reached) {
      if (element === document.body || element === null) continue
      expect(main.contains(element) || header.contains(element), element.outerHTML).toBe(false)
    }

    await userEvent.keyboard('{Escape}')
    expect(behind()).toEqual([false, false, false, false, false])
  })

  it('closes when the window grows past the breakpoint, where there is no drawer', async () => {
    const root = shell()
    await narrow()
    await userEvent.click(
      await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' })),
    )
    expect(root.dataset['drawer']).toBe('')
    await page.viewport(WIDE, 800)
    await vi.waitFor(() => expect(root.dataset['drawer']).toBeUndefined())
    expect(screen.getByRole('main').inert).toBe(false)
  })

  it('is absent from the wide frame', () => {
    shell()
    // Hidden by CSS, not by a JavaScript media query, so the layout decision
    // stays in the stylesheet where a change is a one-line edit. `display: none`
    // removes it from the accessibility tree as well as the screen, so this
    // test checks both.
    expect(screen.queryByRole('button', { name: 'Open navigation' })).toBeNull()
    expect(document.querySelector('button[aria-label="Open navigation"]')).not.toBeNull()
  })

  it('puts an overlay opened from the rail above it, so the sheet scrim gets the tap', async () => {
    // The bug this guards against: a drawer-mode rail with a raw z-index and
    // portalled overlays with none would open a menu sheet from the rail
    // underneath the rail. The rail would show through the scrim, and a tap
    // meant to dismiss would land on navigation. The stacking scale fixes the
    // order: the rail uses `--pm-z-shell`, every portalled overlay surface uses
    // `--pm-z-overlay` above it, and a tap over the rail's box goes to the
    // sheet's scrim. The drawer deliberately does not close when the overlay
    // opens, because with the layers in order, closing the reader's context
    // under the sheet would only lose state.
    render(
      <AppShell
        sidebar={
          <Menu
            trigger={<Button variant="ghost" tone="neutral" label="Ticket actions" />}
            items={[{ label: 'Assign to me', onSelect: () => {} }]}
          />
        }
      >
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    // 420 is below both the drawer breakpoint (48rem) and the sheet breakpoint
    // (30rem), and the bug needs both at once.
    await page.viewport(420, 800)

    await userEvent.click(
      await vi.waitFor(() => screen.getByRole('button', { name: 'Open navigation' })),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Ticket actions' }))

    // The menu uses the sheet presentation (its attributes are defined in
    // `design/components/README.md`) and its scrim is shown.
    await vi.waitFor(() =>
      expect(document.querySelector('[data-presentation="sheet"]')).not.toBeNull(),
    )
    const sheetScrim = document.querySelector('[data-motion-pattern="fade"]') as HTMLElement
    expect(sheetScrim).not.toBeNull()

    // The open sheet hides the page behind it from a screen reader, the rail included, so the
    // rail is found among the hidden elements.
    const rail = screen.getByRole('navigation', { name: 'Primary', hidden: true })
    const rect = rail.getBoundingClientRect()
    // Inside the rail's box, well above the bottom sheet's maximum height
    // (66dvh of 800 leaves everything under y≈272 to the scrim).
    await vi.waitFor(() => {
      const at = document.elementFromPoint(rect.left + rect.width / 2, 120)
      expect(at, 'the tap over the rail belongs to the sheet’s scrim').toBe(sheetScrim)
    })
  })
})

/**
 * A page change under the app's router (`app-shell.md` §Routing): the shell stays mounted, and
 * the browser neither moves focus nor says anything. The shell moves focus to the new page and
 * says its title, and does neither for the first page.
 */
describe('AppShell — a new page', () => {
  const frame = (key: string, page: React.ReactNode, pending = false) => (
    <AppShell
      sidebar={<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" />}
      transitionKey={key}
      pending={pending}
    >
      <Stack p={6}>{page}</Stack>
    </AppShell>
  )
  const announcer = () => document.querySelector('[role="status"]') as HTMLElement
  const title = document.title
  afterEach(() => {
    document.title = title
  })

  it('is a region the skip link moves focus into, which is a stop only while it holds that focus', async () => {
    const root = shell()
    const main = screen.getByRole('main')
    expect(main.id).toBe('content')
    expect(main.hasAttribute('tabindex')).toBe(false)
    const skip = root.querySelector('a[href="#content"]') as HTMLAnchorElement
    skip.focus()
    try {
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(document.activeElement).toBe(main))
      expect(main.getAttribute('tabindex')).toBe('-1')
      skip.focus()
      expect(main.hasAttribute('tabindex')).toBe(false)
    } finally {
      history.replaceState(null, '', location.pathname + location.search)
    }
  })

  it('leaves focus on the document after a click on the page’s empty space', async () => {
    // A region that is always focusable takes focus from a click on it, and the keys a page
    // listens for on the document would then come from the region.
    shell()
    const main = screen.getByRole('main')
    await userEvent.click(main, { position: { x: main.clientWidth - 4, y: main.clientHeight - 4 } })
    expect(document.activeElement).toBe(document.body)
  })

  it('does nothing for the first page', async () => {
    render(frame('/tickets', <h1>Tickets</h1>))
    const link = screen.getByRole('link', { name: 'Inbox' })
    link.focus()
    await new Promise((settle) => requestAnimationFrame(() => settle(undefined)))
    expect(document.activeElement).toBe(link)
    expect(announcer().textContent).toBe('')
  })

  it("moves focus to the new page's heading, which says the title on its own", async () => {
    const view = render(frame('/tickets', <h1>Tickets</h1>))
    screen.getByRole('link', { name: 'Inbox' }).focus()
    view.rerender(frame('/settings', <h1>Settings</h1>))
    const heading = screen.getByRole('heading', { name: 'Settings' })
    await vi.waitFor(() => expect(document.activeElement).toBe(heading))
    // A screen reader reads the focused heading, so the region stays quiet.
    expect(announcer().textContent).toBe('')
    expect(announcer().getAttribute('role')).toBe('status')
    // The heading is a stop for this move only.
    expect(heading.getAttribute('tabindex')).toBe('-1')
    screen.getByRole('link', { name: 'Inbox' }).focus()
    expect(heading.hasAttribute('tabindex')).toBe(false)
  })

  it('moves focus to the region when the page has no heading', async () => {
    const view = render(frame('/tickets', <p>Tickets</p>))
    screen.getByRole('link', { name: 'Inbox' }).focus()
    document.title = 'Settings · Relay'
    view.rerender(frame('/settings', <p>Settings</p>))
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')))
    expect(announcer().textContent).toBe('Settings · Relay')
  })

  it('leaves focus that is already inside the new page', async () => {
    const view = render(frame('/tickets', <h1>Tickets</h1>))
    view.rerender(
      frame(
        '/settings',
        <>
          <h1>Settings</h1>
          <Button label="Save" />
        </>,
      ),
    )
    const save = screen.getByRole('button', { name: 'Save' })
    save.focus()
    await vi.waitFor(() => expect(announcer().textContent).toBe('Settings'))
    expect(document.activeElement).toBe(save)
  })

  it('waits for a page that is loading', async () => {
    const view = render(frame('/tickets', <h1>Tickets</h1>))
    const link = screen.getByRole('link', { name: 'Inbox' })
    link.focus()
    view.rerender(frame('/settings', <h1>Tickets</h1>, true))
    await new Promise((settle) => setTimeout(settle, 100))
    expect(document.activeElement).toBe(link)
    expect(announcer().textContent).toBe('')
    view.rerender(frame('/settings', <h1>Settings</h1>))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Settings' })),
    )
  })

  it('arrives at a page that starts loading in the frame after it changed', async () => {
    // The router changes the page, then reports the load a moment later. The arrival the change
    // scheduled is cancelled, and the page still arrives once it is drawn.
    const view = render(frame('/tickets', <h1>Tickets</h1>))
    screen.getByRole('link', { name: 'Inbox' }).focus()
    view.rerender(frame('/settings', <h1>Tickets</h1>))
    view.rerender(frame('/settings', <h1>Tickets</h1>, true))
    await new Promise((settle) => setTimeout(settle, 100))
    view.rerender(frame('/settings', <h1>Settings</h1>))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Settings' })),
    )
  })

  it('leaves focus where the reader moved it while the page loaded, and says the title', async () => {
    const view = render(
      <AppShell
        sidebar={<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" />}
        topbar={{ trailing: <Button label="New ticket" /> }}
        transitionKey="/tickets"
      >
        <Stack p={6}>
          <h1>Tickets</h1>
        </Stack>
      </AppShell>,
    )
    const again = (pending: boolean) => (
      <AppShell
        sidebar={<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" />}
        topbar={{ trailing: <Button label="New ticket" /> }}
        transitionKey="/settings"
        pending={pending}
      >
        <Stack p={6}>
          <h1>{pending ? 'Tickets' : 'Settings'}</h1>
        </Stack>
      </AppShell>
    )
    screen.getByRole('link', { name: 'Inbox' }).focus()
    view.rerender(again(true))
    await new Promise((settle) => setTimeout(settle, 100))
    const topbar = screen.getByRole('button', { name: 'New ticket' })
    topbar.focus()
    view.rerender(again(false))
    await vi.waitFor(() => expect(announcer().textContent).toBe('Settings'))
    expect(document.activeElement).toBe(topbar)
  })
})

/**
 * `navigation="top"` (`app-shell.md` §Navigation on top): the same nav, laid
 * along the frame's top row at frame widths, and the same drawer below the
 * breakpoint. `appShellTopLaw`, below, holds the row, the groups and the
 * drawer. These tests hold what the React frame adds to it.
 */
describe('AppShell — a window that changes width, and a new page', () => {
  afterEach(async () => {
    cleanup()
    await page.viewport(1280, 800)
  })

  it('draws the rail closed when the window narrows past the breakpoint', async () => {
    await page.viewport(1280, 800)
    shell({ sidebar: <AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" current /> })
    const nav = screen.getByRole('navigation', { name: 'Primary', hidden: true })
    await page.viewport(375, 740)
    await vi.waitFor(() => expect(getComputedStyle(nav).position).toBe('fixed'))
    // In the first frame the narrow window draws: off screen and out of reach, not sliding away.
    expect(getComputedStyle(nav).visibility).toBe('hidden')
    expect(nav.getBoundingClientRect().right).toBeLessThanOrEqual(0)
  })

  it('starts a new page at its top, and keeps the scroll of the page it is on', async () => {
    function Frame({ at }: { at: string }) {
      return (
        <AppShell transitionKey={at} sidebar={<AppShell.NavItem label="Inbox" href="#inbox" />}>
          <div style={{ blockSize: '4000px' }}>{at}</div>
        </AppShell>
      )
    }
    const { rerender } = render(<Frame at="/tickets" />)
    const main = screen.getByRole('main')
    main.scrollTop = 600
    expect(main.scrollTop).toBe(600)
    rerender(<Frame at="/tickets" />)
    expect(main.scrollTop).toBe(600)
    rerender(<Frame at="/settings" />)
    await vi.waitFor(() => expect(main.scrollTop).toBe(0))
  })
})

describe('AppShell — the navigation on top', () => {
  const WIDE = 1280

  beforeEach(async () => {
    await page.viewport(WIDE, 800)
  })

  afterEach(async () => {
    await page.viewport(WIDE, 800)
  })

  const ITEMS = ['Inbox', 'Archive', 'Settings']

  function onTop(props?: Partial<AppShellProps>) {
    const { container, rerender } = render(
      <AppShell
        navigation="top"
        brand={<span>Relay</span>}
        sidebar={ITEMS.map((label, index) => (
          <AppShell.NavItem key={label} icon="inbox" label={label} current={index === 0} />
        ))}
        topbar={{
          leading: <Button size="sm" label="Search" />,
          trailing: <Button size="sm" label="New ticket" />,
        }}
        {...props}
      >
        <Stack p={6}>{props?.children ?? <p>page</p>}</Stack>
      </AppShell>,
    )
    return { root: container.firstElementChild as HTMLElement, rerender }
  }

  const box = (node: Element) => node.getBoundingClientRect()

  it('lays out only its own rail: nav items in the page keep their column', () => {
    onTop({
      children: (
        <AppShell.NavGroup label="Components">
          <AppShell.NavItem label="Button" href="#button" />
          <AppShell.NavItem label="Input" href="#input" />
        </AppShell.NavGroup>
      ),
    })
    const main = screen.getByRole('main')
    const button = within(main).getByRole('link', { name: 'Button' })
    const input = within(main).getByRole('link', { name: 'Input' })
    // A column: the second item is under the first, and the group's label is drawn.
    expect(box(input).top).toBeGreaterThanOrEqual(box(button).bottom - 1)
    expect(box(input).left).toBeCloseTo(box(button).left, 0)
    expect(box(within(main).getByText('Components')).width).toBeGreaterThan(2)
  })

  it('lets a shell drawn inside its page lay out its own rail', () => {
    onTop({
      children: (
        <AppShell sidebar={<Nested />}>
          <Stack p={6}>
            <p>inner page</p>
          </Stack>
        </AppShell>
      ),
    })
    const inner = screen.getAllByRole('navigation', { name: 'Primary' })[1] as HTMLElement
    const first = within(inner).getByRole('button', { name: 'Reports' })
    const second = within(inner).getByRole('button', { name: 'Members' })
    expect(box(second).top).toBeGreaterThanOrEqual(box(first).bottom - 1)
  })

  function Nested() {
    return (
      <>
        <AppShell.NavItem label="Reports" />
        <AppShell.NavItem label="Members" />
      </>
    )
  }

  it('leaves a frame without the prop on the rail', () => {
    const root = shell()
    expect(root.hasAttribute('data-navigation')).toBe(false)
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    expect(box(nav).left).toBeCloseTo(box(root).left, 0)
    expect(box(nav).height).toBeCloseTo(box(root).height, 0)
  })

  it('draws no collapse, and keeps the value for a return to the rail', () => {
    const { root, rerender } = onTop({ defaultCollapsed: true })
    expect(root.hasAttribute('data-collapsed')).toBe(false)
    // The toggle narrows a rail, and a row has none.
    expect(screen.queryByRole('button', { name: /sidebar/ })).toBeNull()
    const label = screen.getByText('Archive')
    expect(box(label).width).toBeGreaterThan(2)

    rerender(
      <AppShell defaultCollapsed sidebar={<AppShell.NavItem icon="inbox" label="Inbox" />}>
        <Stack p={6}>
          <p>page</p>
        </Stack>
      </AppShell>,
    )
    expect(root.dataset['collapsed']).toBe('')
  })

  it('steps hover to the subtle fill, because the bar is on the rail’s hover fill', async () => {
    onTop()
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    const archive = screen.getByRole('button', { name: 'Archive' })
    await userEvent.hover(archive)
    await vi.waitFor(() =>
      expect(getComputedStyle(archive).backgroundColor).not.toBe(
        getComputedStyle(nav).backgroundColor,
      ),
    )
  })

  it('wraps a row wider than the frame, so every destination stays on screen', async () => {
    // 800 is above the drawer breakpoint (48rem) and narrower than twelve items.
    await page.viewport(800, 800)
    const labels = Array.from({ length: 12 }, (_, index) => `Destination ${index + 1}`)
    const { root } = onTop({
      sidebar: labels.map((label) => <AppShell.NavItem key={label} icon="inbox" label={label} />),
    })
    await vi.waitFor(() =>
      expect(getComputedStyle(root).gridTemplateAreas).toContain('content content'),
    )

    const items = labels.map((label) => box(screen.getByRole('button', { name: label })))
    expect(new Set(items.map((item) => Math.round(item.top))).size).toBeGreaterThan(1)
    for (const item of items) expect(item.right).toBeLessThanOrEqual(window.innerWidth + 1)
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    // The topbar keeps its own content beside the wrapped row.
    expect(box(screen.getByRole('button', { name: 'New ticket' })).right).toBeLessThanOrEqual(
      window.innerWidth + 1,
    )
  })
})

/* Where the row and the drawer are drawn, from the fixture's two entries, as every web shell's
   AppShell test states it. */
appShellTopLaw({ shell: 'React', adapter: reactAdapter })

/* Where the bar on a phone is drawn, from the fixture's three entries, as every web shell's
   AppShell test states it. */
appShellBarLaw({ shell: 'React', adapter: reactAdapter })

/* The topbar's actions on a phone, from the fixture's entry, as every web shell's AppShell test
   states it. */
appShellFoldLaw({ shell: 'React', adapter: reactAdapter })

/* A resizable rail's handle, from the fixture's entry, as every web shell's AppShell test states
   it. */
appShellResizeLaw({ shell: 'React', adapter: reactAdapter })

/**
 * A trail in the topbar on a phone (`app-shell.md`, the topbar). In a window narrower than
 * `30rem` the topbar sets `--pm-trail: folded`, and a Breadcrumbs trail in it draws the current
 * page alone, so the topbar keeps one row. A trail anywhere else draws every crumb.
 */
describe('AppShell — a trail in the topbar on a phone', () => {
  afterEach(async () => {
    cleanup()
    await page.viewport(1280, 800)
  })

  const CRUMBS = [
    { label: 'Workspaces', href: '#workspaces' },
    { label: 'Northwind', href: '#northwind' },
    { label: 'Ticket #4182' },
  ]

  function framed() {
    const { container } = render(
      <AppShell
        sidebar={<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" current />}
        topbar={{
          leading: <Breadcrumbs items={CRUMBS} />,
          trailing: <Button size="sm" label="New ticket" />,
        }}
      >
        <Breadcrumbs items={CRUMBS} />
      </AppShell>,
    )
    const root = container.firstElementChild as HTMLElement
    const header = root.querySelector('header') as HTMLElement
    const drawn = (trail: Element) =>
      [...trail.querySelectorAll('li')]
        .filter((item) => getComputedStyle(item).display !== 'none')
        .map((item) => item.textContent)
    return {
      root,
      header,
      inBar: () => drawn(header.querySelector('nav') as HTMLElement),
      inPage: () => drawn(screen.getByRole('main').querySelector('nav') as HTMLElement),
    }
  }

  it('draws the current page alone in the topbar, which keeps one row', async () => {
    await page.viewport(375, 740)
    const { root, header, inBar, inPage } = framed()
    await vi.waitFor(() => expect(inBar()).toEqual(['Ticket #4182']))
    expect(
      Math.abs(
        header.getBoundingClientRect().height - scopedLength(root, '--pm-shell-topbar-height'),
      ),
    ).toBeLessThanOrEqual(0.5)
    const [leading, trailing] = [...header.children].map((slot) => slot.getBoundingClientRect())
    expect(trailing?.top).toBeLessThan(leading?.bottom ?? 0)
    // The trail in the page draws every crumb.
    expect(inPage()).toEqual(['Workspaces', 'Northwind', 'Ticket #4182'])
  })

  it('draws every crumb in the topbar of a wider window', async () => {
    await page.viewport(1280, 800)
    const { inBar } = framed()
    expect(inBar()).toEqual(['Workspaces', 'Northwind', 'Ticket #4182'])
  })
})

/**
 * A field in the topbar on a phone (`app-shell.md`, the topbar). The leading slot keeps one line
 * and clips along it, so a field in it narrows to the room the menu button leaves. In a 320px
 * window that room is narrower than the field's natural width.
 */
describe('AppShell — a field in the topbar on a phone', () => {
  afterEach(async () => {
    cleanup()
    await page.viewport(1280, 800)
  })

  it('narrows the field to the room beside the menu button, so the slot does not cut it', async () => {
    await page.viewport(320, 740)
    const { container } = render(
      <AppShell
        sidebar={<AppShell.NavItem icon="inbox" label="Inbox" href="#inbox" current />}
        topbar={{
          leading: <Input size="sm" icon="search" placeholder="Search…" aria-label="Search" />,
          trailing: <Button size="sm" icon="add" label="New ticket" />,
        }}
      >
        <Stack p={6}>
          <p>The content region.</p>
        </Stack>
      </AppShell>,
    )
    const header = (container.firstElementChild as HTMLElement).querySelector(
      'header',
    ) as HTMLElement
    const menu = screen.getByRole('button', { name: 'Open navigation' })
    await vi.waitFor(() => expect(menu.getBoundingClientRect().width).toBeGreaterThan(0))
    const slot = (header.firstElementChild as HTMLElement).getBoundingClientRect()
    const field = (
      screen.getByRole('textbox', { name: 'Search' }).parentElement as HTMLElement
    ).getBoundingClientRect()
    expect(field.right).toBeLessThanOrEqual(slot.right + 0.5)
    expect(field.left).toBeGreaterThanOrEqual(menu.getBoundingClientRect().right)
    // The menu button keeps its square.
    expect(menu.getBoundingClientRect().width).toBeCloseTo(menu.getBoundingClientRect().height, 0)
  })
})

describe('AppShell — which rails become the bar on a phone', () => {
  const PHONE = 375

  beforeEach(async () => {
    await page.viewport(PHONE, 740)
  })

  afterEach(async () => {
    cleanup()
    await page.viewport(1280, 800)
  })

  const items = (count: number) =>
    Array.from({ length: count }, (_, index) => (
      <AppShell.NavItem
        key={index}
        icon="inbox"
        label={`Destination ${index + 1}`}
        href={`#d${index + 1}`}
        current={index === 0}
      />
    ))

  it('keeps the drawer for a frame that does not ask for the bar', () => {
    const root = shell({ sidebar: items(3) })
    expect(root.hasAttribute('data-bar')).toBe(false)
    expect(screen.getByRole('button', { name: 'Open navigation' })).toBeTruthy()
  })

  it('keeps the drawer for a rail with a foot, which has no place in a bar', () => {
    const root = shell({
      compactNavigation: 'bar',
      sidebar: items(3),
      sidebarFooter: <AppShell.UserCard name="Rowan Ellis" detail="rowan@example.com" />,
    })
    expect(root.hasAttribute('data-bar')).toBe(false)
    expect(screen.getByRole('button', { name: 'Open navigation' })).toBeTruthy()
  })

  it('counts the rail again when its destinations change', async () => {
    function Frame({ count }: { count: number }) {
      return (
        <AppShell compactNavigation="bar" sidebar={items(count)}>
          <Stack p={6}>
            <p>page</p>
          </Stack>
        </AppShell>
      )
    }
    const { container, rerender } = render(<Frame count={5} />)
    const root = container.firstElementChild as HTMLElement
    expect(root.hasAttribute('data-bar')).toBe(true)
    rerender(<Frame count={6} />)
    await vi.waitFor(() => expect(root.hasAttribute('data-bar')).toBe(false))
    rerender(<Frame count={4} />)
    await vi.waitFor(() => expect(root.hasAttribute('data-bar')).toBe(true))
  })

  it('pads the bar for the home indicator, as every surface on a screen edge does', () => {
    shell({ compactNavigation: 'bar', sidebar: items(3) })
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    // `env(safe-area-inset-bottom)` is zero where there is no indicator, so the padding is the
    // bar's own step on both edges.
    const style = getComputedStyle(nav)
    expect(style.paddingBlockEnd).toBe(style.paddingBlockStart)
    expect(Number.parseFloat(style.paddingBlockEnd)).toBeGreaterThan(0)
  })

  it('refuses an agent’s open and close, because a phone with the bar has no drawer', async () => {
    shell({ compactNavigation: 'bar', sidebar: items(3) })
    const bridge = createAgentBridge()
    try {
      const [frame] = bridge.snapshot().members
      for (const action of ['open', 'close']) {
        const { results } = await bridge.act([{ id: frame?.id, action }])
        expect(results[0]).toMatchObject({
          ok: false,
          error: { code: 'failed', message: expect.stringContaining('on a phone with the bar') },
        })
      }
      // The destinations are the bar's, and an agent goes to one by pressing it.
      expect(frame?.state['destinations']).toHaveLength(3)
    } finally {
      bridge.dispose()
    }
  })
})

describe('ListPage', () => {
  function page(props?: Partial<ListPageProps>) {
    const { container } = render(
      <ListPage title="Tickets" emptyState={EMPTY} {...props}>
        <Tickets />
      </ListPage>,
    )
    return container.firstElementChild as HTMLElement
  }

  it('declares its own scope on its own root', () => {
    const root = page()
    for (const token of [
      '--pm-page-padding-x',
      '--pm-page-padding-y',
      '--pm-page-max-width',
      '--pm-content-gutter',
    ]) {
      expect(readVar(root, token), token).not.toBe('')
      expect(readVar(document.documentElement, token), token).toBe('')
    }
  })

  it('builds its own padding and spacing from them', () => {
    const root = page()
    const style = getComputedStyle(root)
    expect(Number.parseFloat(style.paddingLeft)).toBeCloseTo(
      scopedLength(root, '--pm-page-padding-x'),
      1,
    )
    expect(Number.parseFloat(style.paddingTop)).toBeCloseTo(
      scopedLength(root, '--pm-page-padding-y'),
      1,
    )
    expect(Number.parseFloat(style.rowGap)).toBeCloseTo(
      scopedLength(root, '--pm-content-gutter'),
      1,
    )
    expect(Number.parseFloat(style.maxWidth)).toBeCloseTo(
      scopedLength(root, '--pm-page-max-width'),
      1,
    )
  })

  it('owns the page’s only h1, through the only PageHeader', () => {
    page({ description: 'Oldest first.' })
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Tickets' })).toBeTruthy()
    expect(screen.getByText('Oldest first.')).toBeTruthy()
  })

  it('shows the table when there is one, and nothing else', () => {
    const root = page()
    expect(root.dataset['empty']).toBeUndefined()
    expect(screen.getByRole('table')).toBeTruthy()
    expect(screen.queryByText('No tickets yet')).toBeNull()
  })

  it('swaps the body for the empty state and removes the table', () => {
    const root = page({ empty: true })
    expect(root.dataset['empty']).toBe('')
    expect(screen.getByText('No tickets yet')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('cannot be built without an empty state', () => {
    // `emptyState` is required, which enforces the completeness law. Empty
    // states are often skipped, and here they cannot be.
    // @ts-expect-error — the page has no empty state.
    const missing = <ListPage title="Tickets">{null}</ListPage>
    expect(missing).toBeTruthy()
  })

  it('renders no filter row when there are no filters', () => {
    const withFilters = page({ filters: <Button size="sm" label="Filter" /> })
    expect(withFilters.children).toHaveLength(3)
    const without = page()
    expect(without.children).toHaveLength(2)
  })

  /**
   * The summary band (the dashboard block's section cards).
   *
   * It is a slot, not the start of `children`, for two reasons the tests below
   * check. The body is a panel with Card's surface recipe, and cards do not
   * nest. And the band describes the whole collection, not the filtered view.
   */
  describe('the summary band', () => {
    const SUMMARY = (
      <Grid columns={4} gap={6}>
        <Card>
          <Stat label="Open" value="3" trend={{ direction: 'down', label: '−40%' }} />
        </Card>
      </Grid>
    )

    it('sits between the header and the filters', () => {
      const root = page({ summary: SUMMARY, filters: <Button size="sm" label="Filter" /> })
      const [header, summary, , body] = [...root.children] as HTMLElement[]
      expect(header?.tagName).toBe('HEADER')
      expect(summary?.contains(screen.getByText('Open'))).toBe(true)
      expect(body?.contains(screen.getByRole('table'))).toBe(true)
    })

    it('adds nothing when it is not given one', () => {
      // The slot has no wrapper, so an absent summary does not change the page's
      // child count.
      expect(page().children).toHaveLength(2)
      expect(page({ summary: SUMMARY }).children).toHaveLength(3)
    })

    it('sits on the page, not inside the body’s panel, because cards do not nest', () => {
      const root = page({ summary: SUMMARY })
      const body = root.lastElementChild as HTMLElement
      expect(body.contains(screen.getByText('Open'))).toBe(false)
    })

    it('stays through the body swap, because a filter changes the view, not the collection', () => {
      page({ summary: SUMMARY, empty: true })
      expect(screen.getByText('No tickets yet')).toBeTruthy()
      expect(screen.getByText('Open')).toBeTruthy()
      expect(screen.getByText('3')).toBeTruthy()
    })
  })

  it('crossfades in one cell, so a swap does not push the page down', async () => {
    const { container, rerender } = render(
      <ListPage title="Tickets" emptyState={EMPTY}>
        <Tickets />
      </ListPage>,
    )
    const root = container.firstElementChild as HTMLElement
    const slot = root.lastElementChild as HTMLElement

    rerender(
      <ListPage empty title="Tickets" emptyState={EMPTY}>
        <Tickets />
      </ListPage>,
    )

    // Mid-swap both bodies are mounted. Stacked in flow, one would sit above the
    // other and push everything below down for the length of the fade. Sharing a
    // grid cell, they overlap.
    await vi.waitFor(() => expect(slot.children.length).toBe(2))
    const [outgoing, incoming] = [...slot.children] as HTMLElement[]
    expect(outgoing?.getBoundingClientRect().top).toBeCloseTo(
      incoming?.getBoundingClientRect().top ?? 0,
      0,
    )

    await vi.waitFor(() => expect(slot.children.length).toBe(1))
  })

  it('puts the table directly in the body, with no wrapping card', () => {
    const root = page()
    const body = root.lastElementChild?.firstElementChild as HTMLElement
    const style = getComputedStyle(body)
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(style.borderTopWidth).toBe('0px')
  })

  /**
   * The bare body (`body="bare"`): a collection of cards on the page itself.
   * The panel is Card's surface and cards do not nest, so the panel goes.
   */
  describe('the bare body', () => {
    const CARDS = (
      <Grid columns={3} gap={6}>
        <Card title="Atlas">
          <p>Billing migration</p>
        </Card>
        <Card title="Beacon">
          <p>Status page</p>
        </Card>
      </Grid>
    )

    function cards(props?: Partial<ListPageProps>) {
      const { container } = render(
        <ListPage title="Projects" emptyState={EMPTY} body="bare" {...props}>
          {CARDS}
        </ListPage>,
      )
      const root = container.firstElementChild as HTMLElement
      return { root, slot: root.lastElementChild as HTMLElement }
    }

    it('is a panel unless the page says otherwise', () => {
      const root = page()
      const slot = root.lastElementChild as HTMLElement
      expect(root.dataset['body']).toBeUndefined()
      expect(slot.dataset['listPagePart']).toBe('body')
      const style = getComputedStyle(slot)
      expect(style.borderTopWidth).toBe('1px')
      expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
      expect(style.overflowX).toBe('clip')
      expect(page({ body: 'panel' }).dataset['body']).toBeUndefined()
    })

    it('draws no surface, border, shadow, radius or clip around the records', () => {
      const { root, slot } = cards()
      expect(root.dataset['body']).toBe('bare')
      const style = getComputedStyle(slot)
      expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(style.borderTopWidth).toBe('0px')
      expect(style.boxShadow).toBe('none')
      expect(style.borderTopLeftRadius).toBe('0px')
      expect(style.overflowX).toBe('visible')
      expect(style.paddingLeft).toBe('0px')
    })

    it('sets the Grid of Cards flush with the page’s content box', () => {
      const { root } = cards()
      const grid = root.querySelector('[data-member="grid"]') as HTMLElement
      const style = getComputedStyle(root)
      const box = root.getBoundingClientRect()
      const start = box.left + Number.parseFloat(style.paddingLeft)
      const end = box.right - Number.parseFloat(style.paddingRight)
      expect(grid.getBoundingClientRect().left).toBeCloseTo(start, 1)
      expect(grid.getBoundingClientRect().right).toBeCloseTo(end, 1)
      // The header starts on the same edge.
      expect(root.firstElementChild?.getBoundingClientRect().left).toBeCloseTo(start, 1)
    })

    it('draws the empty state on the page too, with no panel', () => {
      const { root, slot } = cards({ empty: true })
      expect(root.dataset['empty']).toBe('')
      expect(screen.getByText('No tickets yet')).toBeTruthy()
      expect(screen.queryByText('Atlas')).toBeNull()
      const style = getComputedStyle(slot)
      expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(style.borderTopWidth).toBe('0px')
      expect(style.boxShadow).toBe('none')
    })

    it('still swaps in one cell', async () => {
      const { container, rerender } = render(
        <ListPage title="Projects" emptyState={EMPTY} body="bare">
          {CARDS}
        </ListPage>,
      )
      const slot = container.firstElementChild?.lastElementChild as HTMLElement
      rerender(
        <ListPage empty title="Projects" emptyState={EMPTY} body="bare">
          {CARDS}
        </ListPage>,
      )
      await vi.waitFor(() => expect(slot.children.length).toBe(2))
      const [outgoing, incoming] = [...slot.children] as HTMLElement[]
      expect(outgoing?.getBoundingClientRect().top).toBeCloseTo(
        incoming?.getBoundingClientRect().top ?? 0,
        0,
      )
      await vi.waitFor(() => expect(slot.children.length).toBe(1))
    })

    it('lets Cards in a bare body mount without the nesting warning', () => {
      const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        cards()
        expect(warned).not.toHaveBeenCalled()
      } finally {
        warned.mockRestore()
      }
    })

    it('warns in dev for a Card in the panelled body, naming the rule and the prop', () => {
      const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        render(
          <ListPage title="Projects" emptyState={EMPTY}>
            {CARDS}
          </ListPage>,
        )
        // One for each Card in the panel.
        expect(warned).toHaveBeenCalledTimes(2)
        const message = String(warned.mock.calls[0]?.[0])
        expect(message).toContain('Cards do not nest')
        expect(message).toContain('body="bare"')
      } finally {
        warned.mockRestore()
      }
    })

    it('does not warn for the summary band’s Cards, which sit on the page', () => {
      const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        page({ summary: CARDS })
        expect(warned).not.toHaveBeenCalled()
      } finally {
        warned.mockRestore()
      }
    })
  })
})

describe('the two of them together', () => {
  it('compose into a screen with one h1 and every landmark', () => {
    render(
      <AppShell sidebar={<Button variant="ghost" tone="neutral" label="Inbox" />}>
        <ListPage
          title="Tickets"
          actions={<Button icon="add" label="New ticket" />}
          emptyState={EMPTY}
        >
          <Tickets />
        </ListPage>
      </AppShell>,
    )
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('main').contains(screen.getByRole('heading', { level: 1 }))).toBe(true)
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeTruthy()
    expect(screen.getByRole('table')).toBeTruthy()
  })

  it('lets the page read the shell’s scope, which is why both files own it', () => {
    render(
      <AppShell sidebar={<Button variant="ghost" tone="neutral" label="Inbox" />}>
        <ListPage title="Tickets" emptyState={EMPTY}>
          <Tickets />
        </ListPage>
      </AppShell>,
    )
    const page = screen.getByRole('main').firstElementChild as HTMLElement
    expect(readVar(page, '--pm-shell-topbar-height')).not.toBe('')
  })
})

/**
 * The page scope steps down in a narrow region (`docs/layout.md`).
 *
 * The window is 1280 for every assertion here. What changes is the width of
 * the shell, and so of the content region the page sits in, which is the
 * container the page queries. A phone is the common case of a narrow region,
 * not its definition. The same page in an 800px desktop window gets the same
 * result, and a media query would give the wrong one.
 *
 * The step is one space token, not a new number. The space scale applies at
 * every width, so responsive values do not become a second set that cannot be
 * changed in one place.
 */
describe('the page scope steps down in a narrow region', () => {
  function pageIn(width: number) {
    const host = fixedWidthHost(width)
    render(
      <AppShell sidebar={<Button variant="ghost" tone="neutral" label="Inbox" />}>
        <ListPage title="Tickets" emptyState={EMPTY}>
          <Tickets />
        </ListPage>
      </AppShell>,
      { container: host },
    )
    const region = host.querySelector('main') as HTMLElement
    return { host, region, root: region.firstElementChild as HTMLElement }
  }

  /**
   * The full inset, measured instead of named.
   *
   * A page with no container ancestor cannot step down, because no container
   * answers the query. So its padding is the archetype's own declaration,
   * whatever that currently is.
   *
   * It is deliberately not named here (as `--pm-space-7`, for example).
   * `pnpm proof`'s churn (b) changes exactly that value, to a roomier page, in
   * the stylesheet that owns the scope, and a named value would fail against a
   * value that is not meant to be permanent. The test checks that a region with
   * room keeps the full inset, not the stepped one, at whatever step the
   * archetype uses.
   */
  function fullInset(): number {
    const { container } = render(
      <ListPage title="Tickets" emptyState={EMPTY}>
        <Tickets />
      </ListPage>,
    )
    const root = container.firstElementChild as HTMLElement
    const inset = Number.parseFloat(getComputedStyle(root).paddingLeft)
    container.remove()
    return inset
  }

  it('keeps the full inset while the region has room for it', () => {
    const { host, root } = pageIn(1200)
    expect(Number.parseFloat(getComputedStyle(root).paddingLeft)).toBeCloseTo(fullInset(), 1)
    host.remove()
  })

  it('reduces the padding by one space step below 40rem', () => {
    const { host, region, root } = pageIn(800)
    // The test is about the region, so it asserts that the region is narrow
    // while the window is not.
    expect(region.getBoundingClientRect().width).toBeLessThan(640)
    expect(window.innerWidth).toBeGreaterThan(640)

    const style = getComputedStyle(root)
    expect(Number.parseFloat(style.paddingLeft)).toBeCloseTo(
      scopedLength(document.body, '--pm-space-6'),
      1,
    )
    expect(Number.parseFloat(style.paddingTop)).toBeCloseTo(
      scopedLength(document.body, '--pm-space-5'),
      1,
    )
    host.remove()
  })

  it('steps the content gutter down with the padding below 40rem', () => {
    const wide = pageIn(1200)
    const narrow = pageIn(800)
    const gutter = (node: HTMLElement) => Number.parseFloat(getComputedStyle(node).rowGap)
    const full = scopedLength(wide.root, '--pm-content-gutter')
    expect(gutter(wide.root)).toBeCloseTo(full, 1)
    expect(gutter(narrow.root)).toBeCloseTo(scopedLength(document.body, '--pm-space-5'), 1)
    expect(gutter(narrow.root)).toBeLessThan(full)
    wide.host.remove()
    narrow.host.remove()
  })

  it('takes the phone step below 28rem: the inline padding is space-5', () => {
    // 600 less the rail is a region under `28rem` in a 1280 window.
    const { host, region, root } = pageIn(600)
    expect(region.getBoundingClientRect().width).toBeLessThan(448)
    expect(window.innerWidth).toBeGreaterThan(640)

    const style = getComputedStyle(root)
    expect(Number.parseFloat(style.paddingLeft)).toBeCloseTo(
      scopedLength(document.body, '--pm-space-5'),
      1,
    )
    // The block padding and the gutter keep the narrow step's `space-5`.
    expect(Number.parseFloat(style.paddingTop)).toBeCloseTo(
      scopedLength(document.body, '--pm-space-5'),
      1,
    )
    expect(Number.parseFloat(style.rowGap)).toBeCloseTo(
      scopedLength(document.body, '--pm-space-5'),
      1,
    )
    host.remove()
  })

  it('keeps the narrow step’s inline padding between 28rem and 40rem', () => {
    const { host, region, root } = pageIn(800)
    expect(region.getBoundingClientRect().width).toBeGreaterThan(448)
    expect(Number.parseFloat(getComputedStyle(root).paddingLeft)).toBeCloseTo(
      scopedLength(document.body, '--pm-space-6'),
      1,
    )
    host.remove()
  })

  it('steps the page’s title down one type step where its content is narrower than 30rem', () => {
    const size = (root: HTMLElement) =>
      Number.parseFloat(getComputedStyle(root.querySelector('h1') as HTMLElement).fontSize)
    const content = (root: HTMLElement) => {
      const style = getComputedStyle(root)
      return (
        root.clientWidth -
        Number.parseFloat(style.paddingLeft) -
        Number.parseFloat(style.paddingRight)
      )
    }
    const wide = pageIn(1200)
    const between = pageIn(800)
    const narrow = pageIn(600)
    const twoXl = scopedLength(document.body, '--pm-text-2xl-size')
    expect(size(wide.root)).toBeCloseTo(twoXl, 1)
    // Here the page's padding has stepped at its own `40rem` line, and its content is still
    // wider than the members' `30rem`, so the title keeps its step.
    expect(Number.parseFloat(getComputedStyle(between.root).paddingLeft)).toBeLessThan(
      Number.parseFloat(getComputedStyle(wide.root).paddingLeft),
    )
    expect(content(between.root)).toBeGreaterThan(480)
    expect(size(between.root)).toBeCloseTo(twoXl, 1)
    expect(content(narrow.root)).toBeLessThan(480)
    expect(size(narrow.root)).toBeCloseTo(scopedLength(document.body, '--pm-text-xl-size'), 1)
    for (const each of [wide, between, narrow]) each.host.remove()
  })

  /**
   * A page's reading measure never steps what it holds (`docs/layout.md`, "Narrow spacing").
   * A FormPage's content box is its measure, `7 × space-10` less its padding: 608px at standard
   * density and 518px at compact, under the page's own `40rem` line. The members step at
   * `30rem`, under every page's measure, so on a desktop a form's title and its Cards keep their
   * wide steps at every density.
   */
  for (const density of ['standard', 'compact'] as const) {
    it(`keeps a FormPage’s title and Card wide on a 1280 desktop, at ${density} density`, () => {
      const host = fixedWidthHost(1280)
      render(
        <DensityScope value={density}>
          <AppShell sidebar={<Button variant="ghost" tone="neutral" label="Inbox" />}>
            <FormPage title="Book a room" actions={<Button label="Book" />}>
              <Card title="Room">The room and the time.</Card>
            </FormPage>
          </AppShell>
        </DensityScope>,
        { container: host },
      )
      const root = host.querySelector('[data-member="form-page"]') as HTMLElement
      const style = getComputedStyle(root)
      const content =
        root.clientWidth -
        Number.parseFloat(style.paddingLeft) -
        Number.parseFloat(style.paddingRight)
      // The case this holds: a measure under the page's own `40rem` line, on a wide region.
      expect(content).toBeLessThan(640)
      expect(content).toBeGreaterThan(480)
      expect(Number.parseFloat(style.paddingLeft)).toBeCloseTo(
        scopedLength(root, '--pm-space-7'),
        1,
      )
      const title = root.querySelector('h1') as HTMLElement
      expect(Number.parseFloat(getComputedStyle(title).fontSize)).toBeCloseTo(
        scopedLength(root, '--pm-text-2xl-size'),
        1,
      )
      const card = root.querySelector('[data-member="card"]') as HTMLElement
      expect(Number.parseFloat(getComputedStyle(card).paddingTop)).toBeCloseTo(
        scopedLength(root, '--pm-inset-surface'),
        1,
      )
      expect(scopedLength(root, '--pm-inset-surface')).toBeGreaterThan(
        scopedLength(root, '--pm-inset-surface-narrow'),
      )
      host.remove()
    })
  }

  it('gives two regions different padding at the same time', () => {
    const wide = pageIn(1200)
    const narrow = pageIn(800)
    const inset = (node: HTMLElement) => Number.parseFloat(getComputedStyle(node).paddingLeft)

    expect(inset(narrow.root)).toBeLessThan(inset(wide.root))
    wide.host.remove()
    narrow.host.remove()
  })

  it('still declares the tokens on the page, stepped or not', () => {
    // Red rule 6 still holds after the narrow step. The narrow value is
    // re-declared on the page's own root, in the page's own stylesheet, so a
    // change still has one place to go.
    const { host, root } = pageIn(800)
    for (const token of ['--pm-page-padding-x', '--pm-page-padding-y']) {
      expect(readVar(root, token), token).not.toBe('')
      expect(readVar(document.documentElement, token), token).toBe('')
    }
    host.remove()
  })
})
