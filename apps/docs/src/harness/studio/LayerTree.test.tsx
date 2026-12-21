import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { LayerTree, type LayerTreeItem } from './LayerTree'

/**
 * Studio's layers tree, in a real browser: the tree pattern's keys with several rows selected,
 * type-ahead, a press with Shift or Control, a place that is never selected, keys left to its
 * owner, focus kept when the focused row goes, and its accessibility.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(() => {
  installTestTheme()
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

const ITEMS: LayerTreeItem[] = [
  {
    id: 'page',
    label: 'AuthPage',
    detail: 'Sign in',
    children: [
      {
        id: 'place:page:brand',
        label: 'Brand',
        place: true,
        children: [{ id: 'badge', label: 'Badge', detail: 'Northbeam' }],
      },
      {
        id: 'email',
        label: 'FormField',
        detail: 'Email',
        children: [{ id: 'input', label: 'Input', detail: '{email}' }],
      },
      { id: 'password', label: 'FormField', detail: 'Password' },
      {
        id: 'otp',
        label: 'FormField',
        detail: 'One-time code',
        muted: true,
        note: 'Not drawn in this state',
      },
      { id: 'button', label: 'Button', detail: 'Sign in' },
    ],
  },
]

interface Heard {
  selected: string[]
  activated: string[]
  keys: string[]
  select: (ids: string[]) => void
}

function Harness({
  items,
  heard,
  owner,
}: {
  items: LayerTreeItem[]
  heard: Heard
  owner?: (key: string, id: string) => boolean
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  return (
    <LayerTree
      label="Layers of Sign in"
      items={items}
      selected={selected}
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      onSelect={(ids) => {
        heard.select(ids)
        setSelected(ids)
      }}
      onActivate={(id) => heard.activated.push(id)}
      onKey={(event, id) => {
        if (['Alt', 'Control', 'Meta', 'Shift'].includes(event.key)) return false
        heard.keys.push(`${event.key}:${id}`)
        return owner?.(event.key, id) ?? false
      }}
    />
  )
}

function draw(items = ITEMS, owner?: (key: string, id: string) => boolean) {
  const heard: Heard = {
    selected: [],
    activated: [],
    keys: [],
    select(ids) {
      heard.selected = ids
    },
  }
  host = document.createElement('div')
  host.style.width = '320px'
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  const render = (next: LayerTreeItem[]) =>
    flushSync(() => {
      drawn.render(<Harness items={next} heard={heard} {...(owner ? { owner } : {})} />)
    })
  render(items)
  return { heard, render }
}

/** A row, by its id. */
const row = (id: string) => host!.querySelector<HTMLElement>(`[data-layer="${id}"]`)!

/** The ids of the rows that show, in order. */
const rows = () =>
  [...host!.querySelectorAll<HTMLElement>('[role="treeitem"]')].map((each) => each.dataset['layer'])

describe('the layers tree', () => {
  it('draws each row flat, with its level, its place among its siblings and its count', () => {
    draw()
    const tree = host!.querySelector('[role="tree"]')!
    expect(tree.getAttribute('aria-multiselectable')).toBe('true')
    expect(tree.getAttribute('aria-label')).toBe('Layers of Sign in')
    expect(rows()).toEqual([
      'page',
      'place:page:brand',
      'badge',
      'email',
      'input',
      'password',
      'otp',
      'button',
    ])
    expect(row('email').getAttribute('aria-level')).toBe('2')
    expect(row('email').getAttribute('aria-posinset')).toBe('2')
    expect(row('email').getAttribute('aria-setsize')).toBe('5')
    expect(row('email').getAttribute('aria-expanded')).toBe('true')
    expect(row('password').hasAttribute('aria-expanded')).toBe(false)
    expect(row('place:page:brand').hasAttribute('aria-selected')).toBe(false)
    expect(row('otp').getAttribute('aria-label')).toBe(
      'FormField, One-time code, Not drawn in this state',
    )
    // One row is the tab stop.
    expect(host!.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
  })

  it('moves with the arrows, Home and End, and the selection follows', async () => {
    const { heard } = draw()
    row('page').focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(row('place:page:brand'))
    // A place is passed through but never selected.
    expect(heard.selected).toEqual([])
    await userEvent.keyboard('{ArrowDown}')
    expect(heard.selected).toEqual(['badge'])
    await userEvent.keyboard('{End}')
    expect(heard.selected).toEqual(['button'])
    expect(document.activeElement).toBe(row('button'))
    await userEvent.keyboard('{Home}')
    expect(heard.selected).toEqual(['page'])
  })

  it('closes and opens a branch with Left and Right, and steps out to its parent', async () => {
    const { heard } = draw()
    row('email').focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(row('email').getAttribute('aria-expanded')).toBe('false')
    expect(rows()).not.toContain('input')
    await userEvent.keyboard('{ArrowRight}')
    expect(rows()).toContain('input')
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(row('input'))
    expect(heard.selected).toEqual(['input'])
    await userEvent.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(row('email'))
    expect(heard.selected).toEqual(['email'])
  })

  it('extends the selection with Shift and adds a row with Control and Space', async () => {
    const { heard } = draw()
    row('email').focus()
    await userEvent.keyboard(' ')
    expect(heard.selected).toEqual(['email'])
    await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
    expect(heard.selected).toEqual(['email', 'input', 'password'])
    await userEvent.keyboard('{Control>}{ArrowDown}{ArrowDown}{/Control}')
    expect(document.activeElement).toBe(row('button'))
    expect(heard.selected).toEqual(['email', 'input', 'password'])
    await userEvent.keyboard('{Control>} {/Control}')
    expect(heard.selected).toEqual(['email', 'input', 'password', 'button'])
    await userEvent.keyboard('{Control>} {/Control}')
    expect(heard.selected).toEqual(['email', 'input', 'password'])
  })

  it('moves to the row a name starts with as it is typed', async () => {
    const { heard } = draw()
    row('page').focus()
    await userEvent.keyboard('f')
    expect(heard.selected).toEqual(['email'])
    await userEvent.keyboard('f')
    expect(heard.selected).toEqual(['password'])
    await userEvent.keyboard('{Home}')
    await userEvent.keyboard('bu')
    expect(heard.selected).toEqual(['button'])
  })

  it('selects with a press, a range with Shift and one more with Control', async () => {
    const { heard } = draw()
    await userEvent.click(row('email'))
    expect(heard.selected).toEqual(['email'])
    await userEvent.click(row('password'), { modifiers: ['Shift'] })
    expect(heard.selected).toEqual(['email', 'input', 'password'])
    await userEvent.click(row('button'), { modifiers: ['ControlOrMeta'] })
    expect(heard.selected).toEqual(['email', 'input', 'password', 'button'])
    await userEvent.click(row('place:page:brand'))
    expect(heard.selected).toEqual(['email', 'input', 'password', 'button'])
  })

  it('opens a row with Enter or a double press', async () => {
    const { heard } = draw()
    row('button').focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.dblClick(row('password'))
    expect(heard.activated).toEqual(['button', 'password'])
  })

  it('hands its owner the keys it does not take, and takes none the owner took', async () => {
    const { heard } = draw(ITEMS, (key) => key === 'Delete')
    row('password').focus()
    await userEvent.keyboard('{Delete}{Alt>}{ArrowUp}{/Alt}')
    expect(heard.keys).toEqual(['Delete:password', 'ArrowUp:password'])
    // Alt with an arrow is not a move through the rows.
    expect(document.activeElement).toBe(row('password'))
  })

  it('keeps focus in the tree when the focused row goes', async () => {
    const { render } = draw()
    await userEvent.click(row('password'))
    expect(document.activeElement).toBe(row('password'))
    const [page] = ITEMS
    render([{ ...page!, children: page!.children!.filter((child) => child.id !== 'password') }])
    await vi.waitFor(() => expect(document.activeElement?.getAttribute('role')).toBe('treeitem'))
  })

  it('has no accessibility fault', async () => {
    draw()
    await userEvent.click(row('email'))
    expect(await accessibilityFaults(host!)).toEqual([])
  })
})
