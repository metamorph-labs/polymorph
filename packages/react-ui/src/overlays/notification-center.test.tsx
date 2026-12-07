import { act, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import {
  NotificationCenter,
  type NotificationCenterProps,
  type NotificationItem,
} from './NotificationCenter'

/**
 * NotificationCenter. The claims that need a browser: the trigger's name says the count, the
 * panel's rows read and open through the handlers, a control that leaves the panel hands focus
 * on, a rise in the count is announced without moving focus, the body scrolls inside its bound,
 * and an agent reads and acts through the same handlers a person's controls call.
 */

beforeAll(installTestTheme)

const ITEMS: NotificationItem[] = [
  { id: 'a', title: 'Ada mentioned you', time: '2m', read: false, href: '#a' },
  { id: 'b', title: 'Bao assigned you a ticket', time: '1h', read: true, href: '#b' },
  { id: 'c', title: 'Your export is ready', time: '3h', read: false, href: '#c' },
  { id: 'd', title: 'Carmen replied', time: '1d', read: false, href: '#d' },
]

const trigger = () =>
  document.querySelector<HTMLButtonElement>('[data-member="notification-center"] button')!
const panel = () => screen.getByRole('dialog', { name: 'Notifications' })
const rows = () => Array.from(panel().querySelectorAll('li'))
const readControls = () => within(panel()).queryAllByRole('button', { name: 'Mark as read' })

/** An app that keeps its notifications and marks them read when asked. */
function Inbox(props: Partial<NotificationCenterProps> & { start?: NotificationItem[] }) {
  const { start = ITEMS, ...rest } = props
  const [items, setItems] = useState(start)
  return (
    <NotificationCenter
      label="Notifications"
      items={items}
      defaultOpen
      onRead={(id) =>
        setItems((list) => list.map((item) => (item.id === id ? { ...item, read: true } : item)))
      }
      onReadAll={() => setItems((list) => list.map((item) => ({ ...item, read: true })))}
      onNavigate={() => {}}
      {...rest}
    />
  )
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<NotificationCenterProps>(true)
  })
})

describe('the trigger', () => {
  it('says the unread count in its name, and only the label at zero', () => {
    const { rerender } = render(<NotificationCenter label="Notifications" items={ITEMS} />)
    expect(trigger().getAttribute('aria-label')).toBe('Notifications, 3 unread')
    rerender(
      <NotificationCenter
        label="Notifications"
        items={ITEMS.map((item) => ({ ...item, read: true }))}
      />,
    )
    expect(trigger().getAttribute('aria-label')).toBe('Notifications')
  })

  it('takes the count the product knows over the count it loaded, capped on the badge', () => {
    render(<NotificationCenter label="Notifications" items={ITEMS} unreadCount={128} />)
    expect(trigger().getAttribute('aria-label')).toBe('Notifications, 128 unread')
    expect(trigger().querySelector('[data-count]')?.textContent).toBe('99+')
  })

  it('opens the panel, named and headed by the label, and closes it on Escape', async () => {
    const onOpenChange = vi.fn()
    render(<NotificationCenter label="Notifications" items={ITEMS} onOpenChange={onOpenChange} />)
    await userEvent.click(trigger())
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
    expect(within(panel()).getByRole('heading', { level: 2, name: 'Notifications' })).toBeTruthy()
    expect(within(panel()).getByRole('list', { name: 'Notifications' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger()))
  })
})

describe('the rows', () => {
  it('marks each unread row in words, and names its title by the title alone', () => {
    render(<Inbox />)
    const [unread, read] = rows()
    expect(unread?.textContent).toContain('Unread')
    expect(read?.textContent).not.toContain('Unread')
    expect(within(panel()).getByRole('link', { name: 'Ada mentioned you' })).toBeTruthy()
  })

  it('offers a read control outside the link, at least 24 pixels square, which calls onRead', async () => {
    const onRead = vi.fn()
    render(<NotificationCenter label="Notifications" items={ITEMS} defaultOpen onRead={onRead} />)
    expect(readControls()).toHaveLength(3)
    const [first] = readControls()
    expect(first?.closest('a')).toBeNull()
    const box = first!.getBoundingClientRect()
    expect(box.width).toBeGreaterThanOrEqual(24)
    expect(box.height).toBeGreaterThanOrEqual(24)
    await userEvent.click(first!)
    expect(onRead).toHaveBeenCalledWith('a')
  })

  it('stands every time in one column, whether its row is read or not', () => {
    render(<Inbox />)
    const times = rows().map((row) => {
      const meta = within(row).getByText(/^\d+[mhd]$/)
      return Math.round(meta.getBoundingClientRect().right)
    })
    expect(times).toHaveLength(4)
    expect(new Set(times).size).toBe(1)
  })

  it('opens a row through onSelect with its id, and closes the panel', async () => {
    const onSelect = vi.fn()
    const onNavigate = vi.fn()
    render(
      <NotificationCenter
        label="Notifications"
        items={ITEMS}
        defaultOpen
        onSelect={onSelect}
        onNavigate={onNavigate}
      />,
    )
    await userEvent.click(within(panel()).getByRole('link', { name: 'Your export is ready' }))
    expect(onSelect).toHaveBeenCalledWith('c')
    expect(onNavigate).toHaveBeenCalledWith('#c')
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('draws a row without href as a button with onSelect, and as text without it', () => {
    const items = ITEMS.map(({ href: _href, ...item }) => item)
    const { unmount } = render(
      <NotificationCenter label="Notifications" items={items} defaultOpen onSelect={() => {}} />,
    )
    expect(within(panel()).getByRole('button', { name: 'Ada mentioned you' })).toBeTruthy()
    unmount()
    render(<NotificationCenter label="Notifications" items={items} defaultOpen />)
    expect(within(panel()).queryByRole('button', { name: 'Ada mentioned you' })).toBeNull()
    expect(within(panel()).getByText('Ada mentioned you')).toBeTruthy()
  })
})

describe('the header and the foot', () => {
  it('offers read-all while something is unread and onReadAll is given', async () => {
    render(<Inbox />)
    const list = () =>
      panel().querySelector('ul')!.getBoundingClientRect().top - panel().getBoundingClientRect().top
    const before = list()
    await userEvent.click(within(panel()).getByRole('button', { name: 'Mark all as read' }))
    await vi.waitFor(() =>
      expect(within(panel()).queryByRole('button', { name: 'Mark all as read' })).toBeNull(),
    )
    expect(readControls()).toHaveLength(0)
    // The header keeps the command's height, so the list does not move when it leaves.
    expect(list()).toBe(before)
  })

  it('draws the empty state with nothing to show, and placeholder rows while the first window loads', () => {
    const { rerender } = render(<NotificationCenter label="Notifications" items={[]} defaultOpen />)
    expect(
      within(panel()).getByRole('heading', { level: 3, name: 'No notifications' }),
    ).toBeTruthy()
    rerender(<NotificationCenter label="Notifications" items={[]} defaultOpen loading />)
    expect(within(panel()).getByRole('status', { name: 'Loading notifications' })).toBeTruthy()
    expect(panel().querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(within(panel()).queryByRole('heading', { level: 3 })).toBeNull()
  })

  it('asks for more with onLoadMore, and keeps the command busy while the window loads', async () => {
    const onLoadMore = vi.fn()
    const { rerender } = render(
      <NotificationCenter
        label="Notifications"
        items={ITEMS}
        defaultOpen
        hasMore
        onLoadMore={onLoadMore}
      />,
    )
    const more = within(panel()).getByRole('button', { name: 'Load more' })
    await userEvent.click(more)
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    rerender(
      <NotificationCenter
        label="Notifications"
        items={ITEMS}
        defaultOpen
        hasMore
        loading
        onLoadMore={onLoadMore}
      />,
    )
    expect(more.getAttribute('aria-busy')).toBe('true')
  })

  it('scrolls a long list inside a bounded body', () => {
    const many = Array.from({ length: 30 }, (_, at) => ({
      id: `n${at}`,
      title: `Notification ${at + 1}`,
      read: at > 4,
      href: `#n${at}`,
    }))
    render(<NotificationCenter label="Notifications" items={many} defaultOpen />)
    const body = panel().querySelector('[data-member="list"]')!.parentElement!
    expect(body.clientHeight).toBeLessThanOrEqual(480)
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)
    expect(getComputedStyle(body).overflowY).toBe('auto')
  })
})

describe('focus', () => {
  it('moves from a row read to the read control of the unread row in its place', async () => {
    render(<Inbox />)
    const [first] = readControls()
    first!.focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(readControls()).toHaveLength(2))
    await vi.waitFor(() => expect(document.activeElement).toBe(readControls()[0]))
    expect(rows()[2]?.contains(document.activeElement)).toBe(true)
  })

  it('moves from the last unread row read to its own title', async () => {
    render(<Inbox start={ITEMS.map((item) => ({ ...item, read: item.id !== 'c' }))} />)
    readControls()[0]!.focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(
        within(panel()).getByRole('link', { name: 'Your export is ready' }),
      ),
    )
  })

  it('moves from read-all to the first row’s title once nothing is unread', async () => {
    render(<Inbox />)
    within(panel()).getByRole('button', { name: 'Mark all as read' }).focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(
        within(panel()).getByRole('link', { name: 'Ada mentioned you' }),
      ),
    )
  })
})

describe('a new arrival', () => {
  it('is announced politely when the count rises, and focus stays where it is', () => {
    const { rerender } = render(<NotificationCenter label="Notifications" items={ITEMS} />)
    const status = document.querySelector('[data-member="notification-center"] [role="status"]')!
    expect(status.textContent).toBe('')
    const button = trigger()
    button.focus()
    rerender(
      <NotificationCenter
        label="Notifications"
        items={[{ id: 'e', title: 'New comment', read: false }, ...ITEMS]}
      />,
    )
    expect(status.textContent).toBe('Notifications, 4 unread')
    expect(document.activeElement).toBe(button)
  })

  it('is not announced when the rise is the window a load brought', () => {
    const { rerender } = render(<NotificationCenter label="Notifications" items={[]} loading />)
    rerender(<NotificationCenter label="Notifications" items={ITEMS} />)
    const status = document.querySelector('[data-member="notification-center"] [role="status"]')!
    expect(status.textContent).toBe('')
  })
})

describe('an agent', () => {
  it('reads the count and the notifications, and acts through the handlers', async () => {
    const bridge = createAgentBridge()
    try {
      const onRead = vi.fn()
      const onReadAll = vi.fn()
      const onOpenChange = vi.fn()
      render(
        <NotificationCenter
          label="Notifications"
          items={ITEMS}
          onRead={onRead}
          onReadAll={onReadAll}
          onOpenChange={onOpenChange}
          onNavigate={() => {}}
        />,
      )
      const { members } = bridge.snapshot()
      expect(members).toHaveLength(1)
      expect(members[0]).toMatchObject({
        member: 'NotificationCenter',
        name: 'Notifications, 3 unread',
        state: {
          open: false,
          'unread-count': 3,
          items: ITEMS.map((item) => ({ id: item.id, label: item.title })),
          unread: [
            { id: 'a', label: 'Ada mentioned you' },
            { id: 'c', label: 'Your export is ready' },
            { id: 'd', label: 'Carmen replied' },
          ],
        },
      })
      const id = members[0]?.id

      expect((await bridge.act([{ id, action: 'read', value: 'c' }])).results[0]).toMatchObject({
        ok: true,
      })
      expect(onRead).toHaveBeenCalledWith('c')
      // A notification that is read already has no control to mark it.
      const refused = await bridge.act([{ id, action: 'read', value: 'b' }])
      expect(refused.results[0]).toMatchObject({ ok: false })
      expect(onRead).toHaveBeenCalledTimes(1)

      expect((await bridge.act([{ id, action: 'read-all' }])).results[0]).toMatchObject({
        ok: true,
      })
      expect(onReadAll).toHaveBeenCalledTimes(1)

      // A link has no element while the panel is closed.
      const closed = await bridge.act([{ id, action: 'choose', value: 'a' }])
      expect(closed.results[0]).toMatchObject({
        ok: false,
        error: { message: expect.stringContaining('closed') },
      })

      await act(async () => {
        await bridge.act([{ id, action: 'open' }])
      })
      expect(onOpenChange).toHaveBeenLastCalledWith(true)
      await vi.waitFor(() => expect(panel()).toBeTruthy())
      expect((await bridge.act([{ id, action: 'choose', value: 'c' }])).results[0]).toMatchObject({
        ok: true,
      })
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(onOpenChange).toHaveBeenLastCalledWith(false)
    } finally {
      bridge.dispose()
    }
  })

  it('lists the member alone: its Button, List and Popover are withheld', async () => {
    const bridge = createAgentBridge()
    try {
      render(
        <NotificationCenter label="Notifications" items={ITEMS} defaultOpen onRead={() => {}} />,
      )
      await vi.waitFor(() => expect(panel()).toBeTruthy())
      expect(bridge.snapshot().members.map((member) => member.member)).toEqual([
        'NotificationCenter',
      ])
    } finally {
      bridge.dispose()
    }
  })
})
