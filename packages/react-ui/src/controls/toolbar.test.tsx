import { act, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { Toolbar, type ToolbarItem, type ToolbarProps } from './Toolbar'

/**
 * Toolbar, in a real browser (`design/components/toolbar.md`).
 *
 * What only a browser settles: the one tab stop and the keys between the
 * commands, in both reading directions, and the measure that moves the
 * commands that do not fit into the more Menu, at the first paint and as the
 * container changes width.
 */

beforeAll(installTestTheme)

const noop = () => {}

/** Six icon-only commands in two groups, and a toggle. */
function formatting(onSelect: (id: string) => void = noop): ToolbarItem[] {
  return [
    { id: 'bold', label: 'Bold', icon: 'bold', pressed: true, onSelect: () => onSelect('bold') },
    { id: 'italic', label: 'Italic', icon: 'italic', onSelect: () => onSelect('italic') },
    {
      id: 'strike',
      label: 'Strikethrough',
      icon: 'strikethrough',
      onSelect: () => onSelect('strike'),
    },
    { kind: 'separator' },
    { id: 'link', label: 'Link', icon: 'link', onSelect: () => onSelect('link') },
    { id: 'quote', label: 'Quote', icon: 'quote', onSelect: () => onSelect('quote') },
    { id: 'comment', label: 'Comment', icon: 'comment', onSelect: () => onSelect('comment') },
  ]
}

const toolbar = () => screen.getByRole('toolbar')
const command = (name: string) => within(toolbar()).getByRole('button', { name })
const more = () => within(toolbar()).queryByRole('button', { name: 'More' })
const focused = () => document.activeElement

/** The commands drawn in the row: those not moved into the more Menu. */
const inRow = () =>
  [
    ...toolbar().querySelectorAll<HTMLElement>('[data-toolbar-part="item"]:not([data-overflowed])'),
  ].map((seat) => seat.querySelector('button')?.getAttribute('aria-label') ?? seat.textContent)

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<ToolbarProps>(true)
  })
})

describe('the row', () => {
  it('is a toolbar named by its label, each command a Button', () => {
    render(<Toolbar label="Formatting" items={formatting()} />, { container: fixedWidthHost() })
    expect(toolbar().getAttribute('aria-label')).toBe('Formatting')
    expect(command('Bold').getAttribute('aria-pressed')).toBe('true')
    expect(command('Italic').hasAttribute('aria-pressed')).toBe(false)
    expect(more()).toBeNull()
  })

  it('runs a command on a press', async () => {
    const onSelect = vi.fn()
    render(<Toolbar label="Formatting" items={formatting(onSelect)} />, {
      container: fixedWidthHost(),
    })
    await userEvent.click(command('Link'))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('link')
  })

  it('draws words for a command with no icon', () => {
    render(
      <Toolbar
        label="Ticket"
        items={[
          { id: 'reply', label: 'Reply', onSelect: noop },
          { id: 'archive', label: 'Archive', icon: 'archive', onSelect: noop },
        ]}
      />,
      { container: fixedWidthHost() },
    )
    expect(command('Reply').textContent).toBe('Reply')
    expect(command('Archive').textContent).toBe('')
  })
})

describe('the keys', () => {
  function Page({ items, dir }: { items: ToolbarItem[]; dir?: 'rtl' }) {
    return (
      <div dir={dir}>
        <input aria-label="Before" />
        <Toolbar label="Formatting" items={items} />
        <input aria-label="After" />
      </div>
    )
  }

  it('is one tab stop, and Tab returns to the command it left from', async () => {
    render(<Page items={formatting()} />, { container: fixedWidthHost() })
    const stops = [...toolbar().querySelectorAll('button')].filter((b) => b.tabIndex === 0)
    expect(stops).toEqual([command('Bold')])

    screen.getByRole('textbox', { name: 'Before' }).focus()
    await userEvent.keyboard('{Tab}')
    expect(focused()).toBe(command('Bold'))
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    expect(focused()).toBe(command('Strikethrough'))
    await userEvent.keyboard('{Tab}')
    expect(focused()).toBe(screen.getByRole('textbox', { name: 'After' }))
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(focused()).toBe(command('Strikethrough'))
  })

  it('moves along the row with the arrows, wrapping, and to its ends with Home and End', async () => {
    render(<Page items={formatting()} />, { container: fixedWidthHost() })
    command('Bold').focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(focused()).toBe(command('Italic'))
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(focused()).toBe(command('Comment'))
    await userEvent.keyboard('{ArrowRight}')
    expect(focused()).toBe(command('Bold'))
    await userEvent.keyboard('{End}')
    expect(focused()).toBe(command('Comment'))
    await userEvent.keyboard('{Home}')
    expect(focused()).toBe(command('Bold'))
  })

  it('passes over a disabled command, which is never the tab stop', async () => {
    const items: ToolbarItem[] = [
      { id: 'undo', label: 'Undo', icon: 'undo', disabled: true, onSelect: noop },
      { id: 'redo', label: 'Redo', icon: 'redo', onSelect: noop },
      { id: 'bold', label: 'Bold', icon: 'bold', onSelect: noop },
    ]
    render(<Page items={items} />, { container: fixedWidthHost() })
    expect(command('Redo').tabIndex).toBe(0)
    command('Redo').focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(focused()).toBe(command('Bold'))
    await userEvent.keyboard('{Home}')
    expect(focused()).toBe(command('Redo'))
  })

  it('follows the reading direction in a right-to-left document', async () => {
    render(<Page items={formatting()} dir="rtl" />, { container: fixedWidthHost() })
    command('Bold').focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(focused()).toBe(command('Italic'))
    await userEvent.keyboard('{ArrowRight}')
    expect(focused()).toBe(command('Bold'))
    // The row starts at the right edge.
    const bold = command('Bold').getBoundingClientRect()
    const italic = command('Italic').getBoundingClientRect()
    expect(italic.right).toBeLessThan(bold.left + 0.5)
  })

  it('leaves Escape to the page around it', async () => {
    const heard = vi.fn()
    render(
      <div onKeyDown={(event) => event.key === 'Escape' && heard(event.defaultPrevented)}>
        <Toolbar label="Formatting" items={formatting()} />
      </div>,
      { container: fixedWidthHost() },
    )
    // A key that moves no focus first, so focus given by a script opens no name tip, which would
    // take the Escape for itself (Button's name tip).
    await userEvent.keyboard('{Shift}')
    command('Italic').focus()
    await userEvent.keyboard('{Escape}')
    expect(heard).toHaveBeenCalledExactlyOnceWith(false)
    expect(focused()).toBe(command('Italic'))
  })
})

describe('the width', () => {
  it('moves the commands that do not fit into the more menu before the first paint', () => {
    const host = fixedWidthHost(200)
    render(<Toolbar label="Formatting" items={formatting()} />, { container: host })
    // Read inside the render's commit, with no frame between: the measure ran in it.
    expect(inRow().length).toBeLessThan(6)
    expect(more()).not.toBeNull()
    expect(toolbar().scrollWidth).toBeLessThanOrEqual(200)
    host.remove()
  })

  it('draws the more control right after the last command that fits, inside the row', () => {
    const host = fixedWidthHost(200)
    render(<Toolbar label="Formatting" items={formatting()} />, { container: host })
    const row = toolbar().getBoundingClientRect()
    const trigger = (more() as HTMLElement).getBoundingClientRect()
    expect(trigger.right).toBeLessThanOrEqual(row.right + 0.5)
    const seats = [...toolbar().querySelectorAll('[data-toolbar-part]:not([data-overflowed])')]
    const last = seats.at(-2)?.getBoundingClientRect()
    expect(trigger.left).toBeGreaterThan((last?.right ?? 0) - 0.5)
    // The cut never leaves a separator at the end of the row.
    expect(seats.at(-2)?.getAttribute('data-toolbar-part')).toBe('item')
    host.remove()
  })

  it('takes each hidden command out of reach, and lists it in the menu', async () => {
    const onSelect = vi.fn()
    const host = fixedWidthHost(200)
    render(<Toolbar label="Formatting" items={formatting(onSelect)} />, { container: host })
    const hidden = toolbar().querySelectorAll<HTMLElement>('[data-overflowed]')
    expect(hidden.length).toBeGreaterThan(0)
    for (const seat of hidden) {
      expect(seat.inert).toBe(true)
      expect(getComputedStyle(seat).visibility).toBe('hidden')
    }
    const away = [...hidden]
      .filter((seat) => seat.dataset['toolbarPart'] === 'item')
      .map((seat) => seat.querySelector('button')?.getAttribute('aria-label'))

    await userEvent.click(more() as HTMLElement)
    const menu = await screen.findByRole('menu')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(away.filter((name) => name !== undefined))
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Comment' }))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('comment')
    host.remove()
  })

  it('lists a toggle that does not fit as a checkbox entry', async () => {
    const onSelect = vi.fn()
    const items: ToolbarItem[] = [
      ...formatting().filter((item) => item.kind !== 'separator' && item.id !== 'bold'),
      { id: 'bold', label: 'Bold', icon: 'bold', pressed: true, onSelect: () => onSelect('bold') },
    ]
    const host = fixedWidthHost(160)
    render(<Toolbar label="Formatting" items={items} />, { container: host })
    await userEvent.click(more() as HTMLElement)
    const bold = await screen.findByRole('menuitemcheckbox', { name: 'Bold' })
    expect(bold.getAttribute('aria-checked')).toBe('true')
    await userEvent.click(bold)
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('bold')
    host.remove()
  })

  it('follows its container as it narrows and widens, at one height', async () => {
    const host = fixedWidthHost(600)
    render(<Toolbar label="Formatting" items={formatting()} />, { container: host })
    const height = toolbar().getBoundingClientRect().height
    expect(inRow()).toHaveLength(6)

    host.style.width = '180px'
    await expect.poll(() => more()).not.toBeNull()
    const narrow = inRow().length
    expect(narrow).toBeLessThan(6)
    expect(toolbar().getBoundingClientRect().height).toBe(height)

    host.style.width = '600px'
    await expect.poll(() => more()).toBeNull()
    expect(inRow()).toHaveLength(6)
    expect(toolbar().getBoundingClientRect().height).toBe(height)
    host.remove()
  })

  it('gives the tab stop to the more control when its command leaves the row', async () => {
    const host = fixedWidthHost(600)
    render(<Toolbar label="Formatting" items={formatting()} />, { container: host })
    command('Comment').focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(focused()).toBe(command('Quote'))
    host.style.width = '120px'
    await expect.poll(() => more()?.tabIndex).toBe(0)
    const stops = [...toolbar().querySelectorAll('button')].filter((b) => b.tabIndex === 0)
    expect(stops).toHaveLength(1)
    host.remove()
  })

  it('never widens a grid track sized by its content', () => {
    const host = fixedWidthHost(200)
    host.style.display = 'grid'
    render(
      <div>
        <Toolbar label="Formatting" items={formatting()} />
      </div>,
      { container: host },
    )
    expect(toolbar().getBoundingClientRect().width).toBeLessThanOrEqual(200)
    expect(more()).not.toBeNull()
    expect(inRow().length).toBeLessThan(6)
    host.remove()
  })

  it('measures again when its commands change', () => {
    const host = fixedWidthHost(200)
    function Growing() {
      const [items, setItems] = useState<ToolbarItem[]>(formatting().slice(0, 2))
      return (
        <>
          <Toolbar label="Formatting" items={items} />
          <button type="button" onClick={() => setItems(formatting())}>
            Grow
          </button>
        </>
      )
    }
    render(<Growing />, { container: host })
    expect(more()).toBeNull()
    act(() => screen.getByRole('button', { name: 'Grow' }).click())
    expect(more()).not.toBeNull()
    host.remove()
  })
})

describe('an agent', () => {
  /**
   * The bridge waits for the member to render, and React holds every update
   * inside a test's `act` scope until the scope ends. An agent's steps run on
   * a page, outside one.
   */
  async function asAgent<T>(run: () => Promise<T>): Promise<T> {
    const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    const was = scope.IS_REACT_ACT_ENVIRONMENT
    scope.IS_REACT_ACT_ENVIRONMENT = false
    try {
      return await run()
    } finally {
      scope.IS_REACT_ACT_ENVIRONMENT = was
    }
  }

  it('reads the commands, and presses one in the row and one in the more menu', async () => {
    const bridge = createAgentBridge()
    const host = fixedWidthHost(200)
    try {
      const onSelect = vi.fn()
      const items: ToolbarItem[] = [
        ...formatting(onSelect),
        { id: 'delete', label: 'Delete', icon: 'delete', tone: 'danger', onSelect: noop },
        { id: 'print', label: 'Print', disabled: true, onSelect: noop },
      ]
      render(<Toolbar label="Formatting" items={items} />, { container: host })
      const { members } = bridge.snapshot()
      // The Buttons and the Menu are the row's own parts.
      expect(members.map((member) => member.member)).toEqual(['Toolbar'])
      const [row] = members
      expect(row).toMatchObject({
        name: 'Formatting',
        actions: [{ name: 'press', argument: 'id' }],
      })
      expect(row?.state['pressed']).toEqual(['bold'])
      expect(row?.state['commands']).toEqual([
        { id: 'bold', label: 'Bold' },
        { id: 'italic', label: 'Italic' },
        { id: 'strike', label: 'Strikethrough' },
        { id: 'link', label: 'Link' },
        { id: 'quote', label: 'Quote' },
        { id: 'comment', label: 'Comment' },
        { id: 'delete', label: 'Delete', destructive: true },
        { id: 'print', label: 'Print', disabled: true },
      ])

      await asAgent(() => bridge.act([{ id: row?.id, action: 'press', value: 'italic' }]))
      expect(onSelect).toHaveBeenLastCalledWith('italic')
      // Comment is in the more menu, and runs without the menu opening.
      expect(inRow()).not.toContain('Comment')
      await asAgent(() => bridge.act([{ id: row?.id, action: 'press', value: 'comment' }]))
      expect(onSelect).toHaveBeenLastCalledWith('comment')
      expect(screen.queryByRole('menu')).toBeNull()

      const refused = await asAgent(() =>
        bridge.act([{ id: row?.id, action: 'press', value: 'print' }]),
      )
      expect(refused.results[0]).toMatchObject({ ok: false, error: { code: 'invalid-value' } })
      const asked = await asAgent(() =>
        bridge.act([{ id: row?.id, action: 'press', value: 'delete' }]),
      )
      expect(asked.results[0]).toMatchObject({ ok: false, error: { code: 'needs-confirmation' } })
      expect(onSelect).toHaveBeenCalledTimes(2)
    } finally {
      bridge.dispose()
      host.remove()
    }
  })
})
