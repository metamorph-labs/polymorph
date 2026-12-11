import { render, screen, within } from '@testing-library/react'
import axeCore from 'axe-core'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { TAB_PASSES_BUTTONS } from '@polymorph/conformance/engines'
import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { Button } from '../controls/Button'
import { Switch } from '../controls/Switch'
import { Avatar } from './Avatar'
import { Badge } from './Badge'
import { Card } from './Card'
import { List, type ListItemAction, type ListItemProps, type ListProps } from './List'

/**
 * What a browser settles for List: which element takes a row's press, that a
 * trailing control still takes its own, how a link's click is routed, and that
 * a long title wraps inside a narrow column.
 */

beforeAll(installTestTheme)

/**
 * Dispatches a click on a link and reports whether the member took it from the
 * browser. The watch is on the document, so it runs after React's handler and
 * reads what the member decided. It then cancels the click itself: a modified
 * click the member leaves alone would open a tab the test cannot close. A
 * listener on the link would run before React's, and the member would see a
 * click that is already cancelled and leave it for that reason alone.
 */
function taken(link: HTMLElement, init: MouseEventInit = {}): boolean {
  let prevented = false
  const watch = (event: MouseEvent) => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener('click', watch)
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
  document.removeEventListener('click', watch)
  return prevented
}

describe('the closed surface', () => {
  it('has no style escape hatch on the list or an item', () => {
    assertGoverned<ListProps>(true)
    assertGoverned<ListItemProps>(true)
  })
})

describe('the list', () => {
  it('is a named list of its items', () => {
    render(
      <List label="Members">
        <List.Item title="Ada Okafor" />
        <List.Item title="Bao Tran" />
      </List>,
    )
    const list = screen.getByRole('list', { name: 'Members' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  })
})

describe('an item that is read', () => {
  it('has no control and no interactive mark', () => {
    render(
      <List label="Sign-ins">
        <List.Item title="Ada Okafor" description="Owner" meta="2m" />
      </List>,
    )
    const item = screen.getByRole('listitem')
    expect(within(item).queryByRole('link')).toBeNull()
    expect(within(item).queryByRole('button')).toBeNull()
    expect(item.hasAttribute('data-interactive')).toBe(false)
    expect(within(item).getByText('Owner')).toBeTruthy()
    expect(within(item).getByText('2m')).toBeTruthy()
  })

  it('is never the current item, because it has no page or detail to be open', () => {
    render(
      <List label="Sign-ins">
        <List.Item title="Ada Okafor" description="Owner" current />
        <List.Item title="Bao Tran" description="Member" />
      </List>,
    )
    const [ada, bao] = screen.getAllByRole('listitem') as [HTMLElement, HTMLElement]
    // The filled row says "this one is open" to a reader who sees it. Nothing
    // could say it to a reader who does not: there is no link or button to
    // carry `aria-current`. So the fill is not drawn either.
    expect(ada.hasAttribute('data-current')).toBe(false)
    expect(getComputedStyle(ada).backgroundColor).toBe(getComputedStyle(bao).backgroundColor)
  })
})

describe('an item that navigates', () => {
  it('is a link named by its title, whose target covers the row', async () => {
    const onNavigate = vi.fn()
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          description="Owner"
          href="/members/ada"
          onNavigate={onNavigate}
        />
      </List>,
    )
    const item = screen.getByRole('listitem')
    const link = within(item).getByRole('link', { name: 'Ada Okafor' })
    expect(link.getAttribute('href')).toBe('/members/ada')
    expect(item.hasAttribute('data-interactive')).toBe(true)

    // A press on the row, away from the title, is a press on the link.
    await userEvent.click(item)
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/members/ada')
  })

  it('leaves a click that opens a new tab to the browser', () => {
    const onNavigate = vi.fn()
    render(
      <List label="Members">
        <List.Item title="Ada Okafor" href="#ada" onNavigate={onNavigate} />
      </List>,
    )
    const link = screen.getByRole('link')
    for (const init of [
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { altKey: true },
      { button: 1 },
    ]) {
      expect(taken(link, init), JSON.stringify(init)).toBe(false)
    }
    expect(onNavigate).not.toHaveBeenCalled()
    // The same dispatch without a modifier is the app's, so the loop above tests the member.
    expect(taken(link)).toBe(true)
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#ada')
  })

  it('opens from the keyboard', async () => {
    const onNavigate = vi.fn()
    render(
      <List label="Members">
        <List.Item title="Ada Okafor" href="/members/ada" onNavigate={onNavigate} />
      </List>,
    )
    screen.getByRole('link').focus()
    await userEvent.keyboard('{Enter}')
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/members/ada')
  })

  it('marks the item of the open page', () => {
    render(
      <List label="Members">
        <List.Item title="Ada Okafor" href="#ada" />
        <List.Item title="Bao Tran" description="Member" meta="1d" href="#bao" current />
      </List>,
    )
    const [ada, bao] = screen.getAllByRole('listitem') as [HTMLElement, HTMLElement]
    expect(within(bao).getByRole('link').getAttribute('aria-current')).toBe('page')
    expect(within(ada).getByRole('link').hasAttribute('aria-current')).toBe(false)

    // A probe resolves the tokens, so the test names no colour.
    const probe = document.createElement('span')
    probe.style.cssText = 'color: var(--pm-text-secondary); background: var(--pm-selection-surface)'
    document.body.append(probe)
    const surface = getComputedStyle(probe)
    expect(getComputedStyle(bao).backgroundColor).toBe(surface.backgroundColor)
    expect(getComputedStyle(ada).backgroundColor).not.toBe(surface.backgroundColor)
    // The text keeps its colours: the contrast law holds every text role on the
    // selected surface. `selected-surface.test.tsx` draws it in a system with no hue.
    expect(getComputedStyle(within(bao).getByRole('link')).color).toBe(
      getComputedStyle(within(ada).getByRole('link')).color,
    )
    expect(getComputedStyle(within(bao).getByText('Member')).color).toBe(surface.color)
    expect(getComputedStyle(within(bao).getByText('1d')).color).toBe(surface.color)
    probe.remove()
  })
})

describe('an item that is picked', () => {
  it('is a button named by its title, and a press anywhere on the row picks it', async () => {
    const onSelect = vi.fn()
    render(
      <List label="Accounts">
        <List.Item title="Ada Okafor" description="Owner" onSelect={onSelect} current />
      </List>,
    )
    const item = screen.getByRole('listitem')
    const button = within(item).getByRole('button', { name: 'Ada Okafor' })
    expect(button.getAttribute('aria-current')).toBe('true')
    expect(item.hasAttribute('data-current')).toBe(true)

    await userEvent.click(item)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })
})

describe('a trailing control', () => {
  it('takes its own press, and the row does not', async () => {
    const onNavigate = vi.fn()
    const onResend = vi.fn()
    render(
      <List label="Invitations">
        <List.Item
          title="Ada Okafor"
          href="/invitations/ada"
          onNavigate={onNavigate}
          trailing={
            <Button variant="outline" tone="neutral" size="sm" label="Resend" onClick={onResend} />
          }
        />
      </List>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Resend' }))
    expect(onResend).toHaveBeenCalledTimes(1)
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('that is not a control leaves its press to the row', async () => {
    const onNavigate = vi.fn()
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          onNavigate={onNavigate}
          trailing={<Badge>Admin</Badge>}
        />
      </List>,
    )
    // The row shows its hover fill and a pointer over the Badge, so a press
    // there is a press on the row. The press is aimed at the Badge's centre
    // through the row, because the Badge itself takes no pointer event.
    const item = screen.getByRole('listitem')
    const row = item.getBoundingClientRect()
    const badge = screen.getByText('Admin').getBoundingClientRect()
    await userEvent.click(item, {
      position: {
        x: badge.left + badge.width / 2 - row.left,
        y: badge.top + badge.height / 2 - row.top,
      },
    })
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/members/ada')
  })

  it.each([
    ['is loading', { loading: true }],
    ['is disabled', { disabled: true }],
  ])('that %s keeps its press from the row', async (_state, state) => {
    const onNavigate = vi.fn()
    const onRevoke = vi.fn()
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          onNavigate={onNavigate}
          trailing={
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              label="Revoke"
              onClick={onRevoke}
              {...state}
            />
          }
        />
      </List>,
    )
    // A loading Button turns its own pointer events off, so the press is aimed
    // at its centre through the row, as a finger aims it. It must stop at the
    // trailing box: a second press on a busy "Revoke" must not follow the row.
    const item = screen.getByRole('listitem')
    const row = item.getBoundingClientRect()
    const button = screen.getByRole('button', { name: 'Revoke' }).getBoundingClientRect()
    await userEvent.click(item, {
      position: {
        x: button.left + button.width / 2 - row.left,
        y: button.top + button.height / 2 - row.top,
      },
    })
    expect(onNavigate).not.toHaveBeenCalled()
    expect(onRevoke).not.toHaveBeenCalled()
  })

  it('beside a mark takes the press on the mark too', async () => {
    const onNavigate = vi.fn()
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          onNavigate={onNavigate}
          trailing={
            <>
              <Badge>Admin</Badge>
              <Button variant="outline" tone="neutral" size="sm" label="Resend" />
            </>
          }
        />
      </List>,
    )
    const item = screen.getByRole('listitem')
    const row = item.getBoundingClientRect()
    const badge = screen.getByText('Admin').getBoundingClientRect()
    await userEvent.click(item, {
      position: {
        x: badge.left + badge.width / 2 - row.left,
        y: badge.top + badge.height / 2 - row.top,
      },
    })
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('that is a Switch takes its own press anywhere on it', async () => {
    const onNavigate = vi.fn()
    const onCheckedChange = vi.fn()
    render(
      <List label="Notifications">
        <List.Item
          title="Weekly digest"
          href="/notifications/digest"
          onNavigate={onNavigate}
          trailing={<Switch aria-label="Weekly digest" onCheckedChange={onCheckedChange} />}
        />
      </List>,
    )
    await userEvent.click(screen.getByRole('switch', { name: 'Weekly digest' }))
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it.skipIf(TAB_PASSES_BUTTONS)('is a second tab stop after the row’s own', async () => {
    render(
      <List label="Invitations">
        <List.Item
          title="Ada Okafor"
          href="#ada"
          trailing={<Button variant="outline" tone="neutral" size="sm" label="Resend" />}
        />
      </List>,
    )
    screen.getByRole('link').focus()
    await userEvent.keyboard('{Tab}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Resend' })),
    )
  })
})

describe('a long title', () => {
  it('wraps inside a narrow column and does not widen it', () => {
    const title =
      'ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042'
    render(
      <div data-testid="column" style={{ inlineSize: '240px' }}>
        <List label="Exports">
          <List.Item title={title} description={`${title}.zip`} meta="4.2 GB" />
        </List>
      </div>,
    )
    const column = screen.getByTestId('column')
    expect(column.scrollWidth).toBeLessThanOrEqual(column.clientWidth)
    // The whole title is drawn: it wraps onto further lines and is not clipped.
    const drawn = screen.getByText(title)
    expect(drawn.scrollWidth).toBeLessThanOrEqual(drawn.clientWidth)
    expect(drawn.getBoundingClientRect().height).toBeGreaterThan(
      parseFloat(getComputedStyle(drawn).lineHeight),
    )
  })
})

/**
 * A row's lines (`list.md`, "A row wraps"). The text asks for a measure, and where the row
 * cannot hold it beside the meta and the trailing part those two go to a line of their own at
 * the row's end. A description is two lines at most.
 */
describe('a row', () => {
  const box = (element: Element) => element.getBoundingClientRect()
  const TITLE = 'Invoice dispute for the northern region'

  function rowIn(width: number) {
    const host = fixedWidthHost(width)
    render(
      <List label="Tickets">
        <List.Item
          leading={<Avatar name="Ada Okafor" size="sm" />}
          title={TITLE}
          description="Opened by Ada Okafor"
          meta="2 hours ago"
          trailing={<Badge tone="warning">Waiting</Badge>}
        />
      </List>,
      { container: host },
    )
    const item = screen.getByRole('listitem')
    const style = getComputedStyle(item)
    return {
      host,
      item,
      gap: Number.parseFloat(style.columnGap),
      end: box(item).right - Number.parseFloat(style.paddingRight),
      leading: item.firstElementChild as HTMLElement,
      text: screen.getByText(TITLE).parentElement as HTMLElement,
      meta: screen.getByText('2 hours ago'),
      trailing: screen.getByText('Waiting').parentElement as HTMLElement,
    }
  }

  /**
   * The text takes the first line beside the leading part, and the meta and the trailing part
   * share the next one at the row's end.
   */
  function expectTwoLines(row: ReturnType<typeof rowIn>) {
    expect(Math.abs(box(row.text).left - box(row.leading).right - row.gap)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(box(row.text).right - row.end)).toBeLessThanOrEqual(0.5)
    expect(box(row.meta).top).toBeGreaterThanOrEqual(box(row.text).bottom)
    expect(Math.abs(box(row.trailing).right - row.end)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(box(row.meta).right + row.gap - box(row.trailing).left)).toBeLessThanOrEqual(
      0.5,
    )
  }

  it('sends the meta and the trailing part to a line of their own at the row’s end where the text has no room', () => {
    // At 224 the measure does not fit beside the meta.
    const narrow = rowIn(224)
    expectTwoLines(narrow)
    narrow.host.remove()

    // A row with room keeps one line.
    const wide = rowIn(800)
    expect(box(wide.meta).top).toBeLessThan(box(wide.text).bottom)
    expect(Math.abs(box(wide.trailing).right - wide.end)).toBeLessThanOrEqual(0.5)
    wide.host.remove()
  })

  it('sends both to their own line where the measure fits beside the meta and not beside both', () => {
    // At 320 the measure and the meta fit on the first line, and the trailing part does not.
    const row = rowIn(320)
    expectTwoLines(row)
    row.host.remove()
  })

  it('draws two lines of a long description at most, and keeps the whole text in the document', () => {
    const DESCRIPTION =
      'The customer was charged twice for the March renewal, asked for one charge back, was told it would arrive in five days, and wrote again after ten when it had not.'
    const host = fixedWidthHost(320)
    render(
      <List label="Tickets">
        <List.Item title={TITLE} description={DESCRIPTION} />
      </List>,
      { container: host },
    )
    const description = screen.getByText(DESCRIPTION)
    const line = Number.parseFloat(getComputedStyle(description).lineHeight)
    expect(description.textContent).toBe(DESCRIPTION)
    expect(description.scrollHeight).toBeGreaterThan(description.clientHeight)
    expect(Math.abs(box(description).height - 2 * line)).toBeLessThanOrEqual(0.5)
    host.remove()
  })

  it('reaches a Card’s edges, and starts a row’s text where the card’s title starts', () => {
    const host = fixedWidthHost(800)
    render(
      <Card title="Members">
        <List label="Members">
          <List.Item title="Ada Okafor" meta="Owner" />
          <List.Item title="Bao Tran" meta="Member" />
        </List>
      </Card>,
      { container: host },
    )
    const card = host.firstElementChild as HTMLElement
    const style = getComputedStyle(card)
    const list = screen.getByRole('list', { name: 'Members' })
    expect(
      Math.abs(box(list).left - box(card).left - Number.parseFloat(style.borderLeftWidth)),
    ).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs(box(card).right - Number.parseFloat(style.borderRightWidth) - box(list).right),
    ).toBeLessThanOrEqual(0.5)
    for (const item of screen.getAllByRole('listitem')) {
      expect(getComputedStyle(item).paddingLeft).toBe(style.paddingLeft)
      expect(getComputedStyle(item).paddingRight).toBe(style.paddingRight)
    }
    const title = screen.getByRole('heading', { name: 'Members' })
    expect(
      Math.abs(box(screen.getByText('Ada Okafor')).left - box(title).left),
    ).toBeLessThanOrEqual(0.5)
    host.remove()
  })
})

/**
 * An agent picks an item through the bridge, as the spec's `agent` fence
 * declares (`design/components/list.md`, Agent): the items are read from the
 * list in the document, and a pick is a press on the item's own link or
 * button, which reaches the routing seam and `onSelect` as a person's does.
 */
describe('an agent', () => {
  it('reads the items a person can pick and the current one, and no item that is only read', () => {
    const bridge = createAgentBridge()
    try {
      render(
        <List label="Members">
          <List.Item title="Ada Okafor" href="#ada" />
          <List.Item title="Bao Tran" href="#ada" current />
          <List.Item title="Carmen Ruiz" description="Invited" current />
          <List.Item title="Dee Mensah" onSelect={() => {}} />
        </List>,
      )
      const [list] = bridge.snapshot().members
      expect(list).toMatchObject({
        member: 'List',
        name: 'Members',
        state: {
          // The second item that shares an `href` is a row of its own, so a choice of its own.
          items: [
            { id: '#ada', label: 'Ada Okafor' },
            { id: '#ada (2)', label: 'Bao Tran' },
            { id: 'Dee Mensah', label: 'Dee Mensah' },
          ],
          actions: [],
          current: '#ada (2)',
        },
        actions: [
          { name: 'choose', argument: 'id', among: 'items' },
          { name: 'run', argument: 'id', among: 'actions' },
        ],
      })
    } finally {
      bridge.dispose()
    }
  })

  it('reads no current item when the item marked current is only read', () => {
    const bridge = createAgentBridge()
    try {
      render(
        <List label="Sign-ins">
          <List.Item title="Ada Okafor" current />
          <List.Item title="Bao Tran" />
        </List>,
      )
      const [list] = bridge.snapshot().members
      expect(list?.state).toEqual({ items: [], actions: [], current: null })
    } finally {
      bridge.dispose()
    }
  })

  it('picks a link through onNavigate and a button through onSelect', async () => {
    const bridge = createAgentBridge()
    try {
      const onNavigate = vi.fn()
      const onSelect = vi.fn()
      render(
        <List label="Members">
          <List.Item title="Ada Okafor" href="/members/ada" onNavigate={onNavigate} />
          <List.Item title="Bao Tran" onSelect={onSelect} />
        </List>,
      )
      const [list] = bridge.snapshot().members
      const { results } = await bridge.act([
        { id: list?.id, action: 'choose', value: '/members/ada' },
        { id: list?.id, action: 'choose', value: 'Bao Tran' },
      ])
      expect(results).toMatchObject([{ ok: true }, { ok: true }])
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/members/ada')
      expect(onSelect).toHaveBeenCalledTimes(1)
    } finally {
      bridge.dispose()
    }
  })

  it('refuses an item that is only read, and leaves a trailing control to its own member', async () => {
    const bridge = createAgentBridge()
    try {
      const onSelect = vi.fn()
      render(
        <List label="Invitations">
          <List.Item title="Ada Okafor" description="Invited" />
          <List.Item
            title="Bao Tran"
            onSelect={onSelect}
            trailing={<Button variant="outline" tone="neutral" size="sm" label="Resend" />}
          />
        </List>,
      )
      const { members } = bridge.snapshot()
      const list = members.find((member) => member.member === 'List')
      const resend = members.find((member) => member.member === 'Button')
      expect(list?.state).toEqual({
        items: [{ id: 'Bao Tran', label: 'Bao Tran' }],
        actions: [],
        current: null,
      })
      expect(resend).toMatchObject({ name: 'Resend', within: list?.id })
      const { results } = await bridge.act([
        { id: list?.id, action: 'choose', value: 'Ada Okafor' },
      ])
      expect(results[0]).toMatchObject({ ok: false, error: { code: 'invalid-value' } })
      expect(onSelect).not.toHaveBeenCalled()
    } finally {
      bridge.dispose()
    }
  })
})

/**
 * A row's actions (`list.md`, Actions on a row): every action is in the row's menu, which the
 * keyboard, a pointer, a screen reader and an agent reach, and a touch swipe shows an edge's
 * first three enabled actions in a tray hidden from assistive technology.
 */
describe('actions on a row', () => {
  function actions(spies: Record<string, () => void> = {}) {
    const noop = () => {}
    return {
      leading: [
        { id: 'pin', label: 'Pin', icon: 'pinned', onSelect: spies.pin ?? noop },
      ] satisfies ListItemAction[],
      trailing: [
        { id: 'archive', label: 'Archive', icon: 'archive', onSelect: spies.archive ?? noop },
        {
          id: 'delete',
          label: 'Delete',
          icon: 'delete',
          tone: 'danger',
          onSelect: spies.delete ?? noop,
        },
      ] satisfies ListItemAction[],
    }
  }

  let pointer = 40

  /** A finger's press at `x` on `target`, moved through `moves`, held still, then lifted. */
  async function swipe(target: Element, x: number, moves: readonly number[]) {
    pointer += 1
    const init = (clientX: number): PointerEventInit => ({
      bubbles: true,
      cancelable: true,
      isPrimary: true,
      pointerId: pointer,
      pointerType: 'touch',
      button: 0,
      clientX,
      clientY: target.getBoundingClientRect().top + 4,
    })
    target.dispatchEvent(new PointerEvent('pointerdown', init(x)))
    for (const to of moves) target.dispatchEvent(new PointerEvent('pointermove', init(to)))
    await new Promise((resolve) => setTimeout(resolve, 150))
    target.dispatchEvent(new PointerEvent('pointerup', init(moves.at(-1) ?? x)))
  }

  it('leaves a row without actions as it was, attribute for attribute', () => {
    const { container } = render(
      <>
        <List label="Members">
          <List.Item title="Ada Okafor" href="#ada" meta="2m" />
          <List.Item title="Bao Tran" description="Member" />
        </List>
        <List label="Members">
          <List.Item title="Ada Okafor" href="#ada" meta="2m" leadingActions={[]} />
          <List.Item title="Bao Tran" description="Member" trailingActions={[]} />
        </List>
      </>,
    )
    const [plain, empty] = Array.from(container.querySelectorAll('ul'))
    expect(empty?.outerHTML).toBe(plain?.outerHTML)
    const html = plain?.outerHTML ?? ''
    for (const hook of ['data-actions', 'data-list-part', 'data-swipe', 'aria-haspopup']) {
      expect(html).not.toContain(hook)
    }
    // The item with neither a meta nor a trailing part draws no end box.
    const bao = screen.getAllByRole('listitem')[1] as HTMLElement
    expect(bao.children).toHaveLength(1)
  })

  it('draws a menu control named from the row’s title, after the trailing part', () => {
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="#ada"
          trailing={<Badge>Admin</Badge>}
          {...{ leadingActions: actions().leading, trailingActions: actions().trailing }}
        />
      </List>,
    )
    const item = screen.getByRole('listitem')
    const more = within(item).getByRole('button', { name: 'More actions for Ada Okafor' })
    expect(more.getAttribute('aria-haspopup')).toBe('menu')
    expect(item.hasAttribute('data-actions')).toBe(true)
    // In the end box, after the trailing part.
    const badge = screen.getByText('Admin')
    expect(badge.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(getComputedStyle(item).touchAction).toBe('pan-y pinch-zoom')
  })

  it('takes its words from actionsLabel', () => {
    render(
      <List label="Membres">
        <List.Item
          title="Ada Okafor"
          trailingActions={actions().trailing}
          actionsLabel={(title) => `Autres actions pour ${title}`}
        />
      </List>,
    )
    expect(screen.getByRole('button', { name: 'Autres actions pour Ada Okafor' })).toBeTruthy()
  })

  it('lists every action in the menu, leading first, and runs one from the keyboard', async () => {
    const archive = vi.fn()
    const onNavigate = vi.fn()
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          onNavigate={onNavigate}
          leadingActions={actions().leading}
          trailingActions={[
            ...actions({ archive }).trailing,
            { id: 'resend', label: 'Resend', disabled: true, onSelect: () => {} },
          ]}
        />
      </List>,
    )
    const more = screen.getByRole('button', { name: 'More actions for Ada Okafor' })
    more.focus()
    await userEvent.keyboard('{Enter}')
    const menu = await screen.findByRole('menu')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((entry) => entry.textContent),
    ).toEqual(['Pin', 'Archive', 'Delete', 'Resend'])
    expect(
      within(menu).getByRole('menuitem', { name: 'Resend' }).hasAttribute('data-disabled'),
    ).toBe(true)
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Pin' })),
    )
    await userEvent.keyboard('{ArrowDown}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Archive' })),
    )
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(archive).toHaveBeenCalledTimes(1))
    expect(onNavigate).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(document.activeElement).toBe(more))
  })

  it('opens the menu from a pointer press, which never reaches the row', async () => {
    const onNavigate = vi.fn()
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          onNavigate={onNavigate}
          trailingActions={actions().trailing}
        />
      </List>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Ada Okafor' }))
    expect(await screen.findByRole('menu')).toBeTruthy()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('keeps each tray out of the accessibility tree and the tab order, and hidden while closed', () => {
    render(
      <List label="Members">
        <List.Item title="Ada Okafor" href="#ada" {...{ leadingActions: actions().leading }} />
      </List>,
    )
    const item = screen.getByRole('listitem')
    const tray = item.querySelector('[data-swipe-tray="leading"]') as HTMLElement
    expect(tray.getAttribute('aria-hidden')).toBe('true')
    expect(getComputedStyle(tray).visibility).toBe('hidden')
    for (const button of Array.from(tray.querySelectorAll('button'))) {
      expect(button.tabIndex).toBe(-1)
    }
    // No trailing actions, no trailing tray.
    expect(item.querySelector('[data-swipe-tray="trailing"]')).toBeNull()
    // The only buttons a screen reader finds are the row's menu control.
    expect(
      within(item)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['More actions for Ada Okafor'])
  })

  it('passes axe with a tray open, aria-hidden-focus included: its buttons are never a tab stop', async () => {
    const host = fixedWidthHost(390)
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          leadingActions={actions().leading}
          trailingActions={actions().trailing}
        />
      </List>,
      { container: host },
    )
    const item = screen.getByRole('listitem')
    const right = item.getBoundingClientRect().right
    await swipe(screen.getByRole('link'), right - 40, [right - 50, right - 150, right - 250])
    await vi.waitFor(() => expect(item.getAttribute('data-swipe')).toBe('trailing'))
    // The rules `laws.test.tsx` turns off for a fragment, except `aria-hidden-focus`, which is
    // the rule an open tray could break.
    const results = await axeCore.run(host, {
      rules: {
        region: { enabled: false },
        'page-has-heading-one': { enabled: false },
        'color-contrast': { enabled: false },
        'aria-hidden-focus': { enabled: true },
      },
    })
    expect(results.violations.map((violation) => violation.id)).toEqual([])
    expect(results.passes.map((pass) => pass.id)).toContain('aria-hidden-focus')
    host.remove()
  })

  it('draws the first three enabled actions of an edge in its tray', () => {
    const noop = () => {}
    render(
      <List label="Files">
        <List.Item
          title="Report.pdf"
          trailingActions={[
            { id: 'a', label: 'Share', onSelect: noop },
            { id: 'b', label: 'Rename', disabled: true, onSelect: noop },
            { id: 'c', label: 'Move', onSelect: noop },
            { id: 'd', label: 'Copy', onSelect: noop },
            { id: 'e', label: 'Delete', tone: 'danger', onSelect: noop },
          ]}
        />
      </List>,
    )
    const tray = screen.getByRole('listitem').querySelector('[data-swipe-tray="trailing"]')
    expect(Array.from(tray?.querySelectorAll('button') ?? []).map((b) => b.textContent)).toEqual([
      'Share',
      'Move',
      'Copy',
    ])
  })

  it('shows the trailing tray on a touch swipe toward the row’s start, and a press runs an action', async () => {
    const archive = vi.fn()
    const onNavigate = vi.fn()
    const host = fixedWidthHost(390)
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          onNavigate={onNavigate}
          leadingActions={actions().leading}
          trailingActions={actions({ archive }).trailing}
        />
      </List>,
      { container: host },
    )
    const item = screen.getByRole('listitem')
    const link = screen.getByRole('link', { name: 'Ada Okafor' })
    const tray = item.querySelector('[data-swipe-tray="trailing"]') as HTMLElement
    const right = item.getBoundingClientRect().right
    await swipe(link, right - 40, [right - 50, right - 120, right - 220, right - 300])
    await vi.waitFor(() => expect(item.getAttribute('data-swipe')).toBe('trailing'))
    expect(getComputedStyle(tray).visibility).toBe('visible')
    // The click a swipe ends with is not a press on the row.
    link.click()
    expect(onNavigate).not.toHaveBeenCalled()
    // The open tray sits at the row's end, and its buttons take a finger's press.
    await vi.waitFor(() =>
      expect(Math.abs(tray.getBoundingClientRect().right - right)).toBeLessThanOrEqual(0.5),
    )
    ;(within(tray).getByText('Archive').closest('button') as HTMLButtonElement).click()
    expect(archive).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(item.hasAttribute('data-swipe')).toBe(false))
    host.remove()
  })

  it('mirrors right to left: a swipe toward the right shows the trailing tray at the left', async () => {
    const host = fixedWidthHost(390)
    host.dir = 'rtl'
    render(
      <List label="Members">
        <List.Item title="Ada Okafor" href="#ada" trailingActions={actions().trailing} />
      </List>,
      { container: host },
    )
    const item = screen.getByRole('listitem')
    const link = screen.getByRole('link', { name: 'Ada Okafor' })
    const left = item.getBoundingClientRect().left
    await swipe(link, left + 40, [left + 50, left + 120, left + 220, left + 300])
    await vi.waitFor(() => expect(item.getAttribute('data-swipe')).toBe('trailing'))
    const tray = item.querySelector('[data-swipe-tray="trailing"]') as HTMLElement
    await vi.waitFor(() =>
      expect(Math.abs(tray.getBoundingClientRect().left - left)).toBeLessThanOrEqual(0.5),
    )
    host.remove()
  })

  it('closes on Escape, and on a tap on the row, which does not follow its link', async () => {
    const onNavigate = vi.fn()
    const host = fixedWidthHost(390)
    render(
      <List label="Members">
        <List.Item
          title="Ada Okafor"
          href="/members/ada"
          onNavigate={onNavigate}
          trailingActions={actions().trailing}
        />
      </List>,
      { container: host },
    )
    const item = screen.getByRole('listitem')
    const link = screen.getByRole('link', { name: 'Ada Okafor' })
    const right = item.getBoundingClientRect().right
    const open = async () => {
      await swipe(link, right - 40, [right - 50, right - 150, right - 250])
      await vi.waitFor(() => expect(item.getAttribute('data-swipe')).toBe('trailing'))
    }
    await open()
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(item.hasAttribute('data-swipe')).toBe(false))

    await open()
    await swipe(link, 100, [])
    link.click()
    await vi.waitFor(() => expect(item.hasAttribute('data-swipe')).toBe(false))
    expect(onNavigate).not.toHaveBeenCalled()
    // Once closed, the row's press is the row's again.
    await userEvent.click(link)
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/members/ada')
    host.remove()
  })

  it('moves nothing on a mouse drag: the menu is the mouse’s path', async () => {
    render(
      <List label="Members">
        <List.Item title="Ada Okafor" href="#ada" trailingActions={actions().trailing} />
      </List>,
    )
    const item = screen.getByRole('listitem')
    const link = screen.getByRole('link')
    const right = item.getBoundingClientRect().right
    const init = (clientX: number): PointerEventInit => ({
      bubbles: true,
      isPrimary: true,
      pointerId: 99,
      pointerType: 'mouse',
      button: 0,
      clientX,
    })
    link.dispatchEvent(new PointerEvent('pointerdown', init(right - 20)))
    link.dispatchEvent(new PointerEvent('pointermove', init(right - 200)))
    link.dispatchEvent(new PointerEvent('pointerup', init(right - 200)))
    expect(item.hasAttribute('data-swipe')).toBe(false)
  })
})

describe('an agent and a row’s actions', () => {
  it('reads every row’s actions, runs one, and asks a person before a destructive one', async () => {
    const archive = vi.fn()
    const remove = vi.fn()
    const asked: string[] = []
    const bridge = createAgentBridge({
      confirm: (request) => {
        asked.push(String(request.value))
        return false
      },
    })
    try {
      render(
        <List label="Members">
          <List.Item
            title="Ada Okafor"
            href="#ada"
            leadingActions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
            trailingActions={[
              { id: 'archive', label: 'Archive', onSelect: archive },
              { id: 'delete', label: 'Delete', tone: 'danger', onSelect: remove },
            ]}
          />
          <List.Item
            title="Bao Tran"
            trailingActions={[
              { id: 'archive', label: 'Archive', disabled: true, onSelect: archive },
            ]}
          />
        </List>,
      )
      const list = bridge.snapshot().members.find((member) => member.member === 'List')
      expect(list?.state.actions).toEqual([
        { id: 'Ada Okafor / pin', label: 'Pin' },
        { id: 'Ada Okafor / archive', label: 'Archive' },
        { id: 'Ada Okafor / delete', label: 'Delete', destructive: true },
        { id: 'Bao Tran / archive', label: 'Archive', disabled: true },
      ])
      const { results } = await bridge.act([
        { id: list?.id, action: 'run', value: 'Ada Okafor / archive' },
      ])
      expect(results[0]).toMatchObject({ ok: true })
      expect(archive).toHaveBeenCalledTimes(1)

      const refused = await bridge.act([
        { id: list?.id, action: 'run', value: 'Bao Tran / archive' },
      ])
      expect(refused.results[0]).toMatchObject({ ok: false, error: { code: 'invalid-value' } })

      const declined = await bridge.act([
        { id: list?.id, action: 'run', value: 'Ada Okafor / delete' },
      ])
      expect(declined.results[0]).toMatchObject({ ok: false, error: { code: 'declined' } })
      expect(asked).toEqual(['Ada Okafor / delete'])
      expect(remove).not.toHaveBeenCalled()
      expect(archive).toHaveBeenCalledTimes(1)
    } finally {
      bridge.dispose()
    }
  })

  it('withholds each row’s menu and leaves an application’s trailing control listed', () => {
    const bridge = createAgentBridge()
    try {
      render(
        <List label="Invitations">
          <List.Item
            title="Ada Okafor"
            href="#ada"
            trailing={<Button variant="outline" tone="neutral" size="sm" label="Resend" />}
            trailingActions={[{ id: 'archive', label: 'Archive', onSelect: () => {} }]}
          />
        </List>,
      )
      const { members } = bridge.snapshot()
      const list = members.find((member) => member.member === 'List')
      expect(members.find((member) => member.member === 'Menu')).toBeUndefined()
      expect(
        members.filter((member) => member.member === 'Button').map((member) => member.name),
      ).toEqual(['Resend'])
      expect(members.find((member) => member.member === 'Button')).toMatchObject({
        within: list?.id,
      })
    } finally {
      bridge.dispose()
    }
  })
})
