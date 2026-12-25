import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import { Button, List, Text } from '@polymorph/react-ui'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { Announcer } from './Announcer'
import { DragChip } from './DragChip'
import { DragSource } from './DragSource'
import { PictureChoice } from './PictureChoice'

/**
 * The pieces a drag and a new screen draw with: the chip by the pointer, the live region that says
 * each step, the list a member is dragged from, and the choice of a picture.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(900, 600)
  installTestTheme()
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

function draw(node: React.ReactNode): HTMLElement {
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => drawn.render(node))
  return host
}

describe('DragChip and Announcer', () => {
  it('name what is carried and where it goes, say why a place refuses it, and speak politely', async () => {
    const page = draw(
      <>
        <DragChip
          x={100}
          y={100}
          name="Card"
          detail="In Stack, last"
          note="A Card inside a Card: cards do not nest."
          place="refused"
        />
        <Announcer saying={{ key: 1, words: 'Picked up Card.' }} />
      </>,
    )
    const chip = page.querySelector<HTMLElement>('[data-drag-chip]')!
    expect(chip.dataset['place']).toBe('refused')
    expect(chip.textContent).toContain('cards do not nest')
    // The chip follows the pointer, so a screen reader hears the live region instead.
    expect(chip.getAttribute('aria-hidden')).toBe('true')
    const region = page.querySelector<HTMLElement>('[role="status"]')!
    expect(region.getAttribute('aria-live')).toBe('polite')
    await vi.waitFor(() => expect(region.textContent).toBe('Picked up Card.'))
    expect(await accessibilityFaults(page)).toEqual([])
  })

  it.each([
    ['the middle', 0.5, 0.5],
    ['the bottom edge', 0.5, 1],
    ['the end edge', 1, 0.5],
    ['a place near the end edge', 0.75, 0.5],
    ['the far corner', 1, 1],
  ])('keep the whole chip in the window with the pointer at %s', (_, across, down) => {
    const x = Math.floor((window.innerWidth - 1) * across)
    const y = Math.floor((window.innerHeight - 1) * down)
    const page = draw(
      <DragChip
        x={x}
        y={y}
        name="Card"
        detail="In List page’s summary, after Grid"
        note="A Card inside a Card: cards do not nest."
        place="refused"
      />,
    )
    const box = page.querySelector('[data-drag-chip]')!.getBoundingClientRect()
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.top).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(window.innerWidth)
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight)
    // It never covers what the pointer is over.
    expect(box.left > x || box.right < x || box.top > y || box.bottom < y).toBe(true)
  })
})

describe('DragSource', () => {
  it('starts a drag from a row once the press moves, and not on a press alone', async () => {
    const started: string[] = []
    const page = draw(
      <DragSource keys={['Button', 'Card']} onDragStart={(key) => started.push(key)}>
        <List label="Members">
          <List.Item title="Button" />
          <List.Item title="Card" />
        </List>
      </DragSource>,
    )
    const second = page.querySelectorAll('li')[1]!
    const box = second.getBoundingClientRect()
    const at = { clientX: box.x + 10, clientY: box.y + 10, pointerId: 1, bubbles: true }
    second.dispatchEvent(
      new PointerEvent('pointerdown', { ...at, button: 0, pointerType: 'mouse' }),
    )
    second.dispatchEvent(new PointerEvent('pointerup', at))
    expect(started).toEqual([])
    second.dispatchEvent(
      new PointerEvent('pointerdown', { ...at, button: 0, pointerType: 'mouse' }),
    )
    second.dispatchEvent(new PointerEvent('pointermove', { ...at, clientY: at.clientY + 8 }))
    expect(started).toEqual(['Card'])
    expect(await accessibilityFaults(page)).toEqual([])
  })
})

function Choice() {
  const [value, setValue] = useState('empty')
  return (
    <PictureChoice
      label="Start from"
      value={value}
      onChange={setValue}
      options={['Empty', 'List', 'Form'].map((title) => ({
        value: title.toLowerCase(),
        title,
        description: `A ${title.toLowerCase()} screen.`,
        picture: <Text>{title}</Text>,
      }))}
    />
  )
}

describe('PictureChoice', () => {
  it('is one tab stop, and the arrow keys, Home and End move and choose', async () => {
    const page = draw(
      <>
        <Button label="Before" />
        <Choice />
      </>,
    )
    const radio = (name: string) =>
      page.querySelector<HTMLElement>(`[role="radio"][data-value="${name}"]`)!
    const checked = () =>
      page.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.dataset['value']
    // Tab starts from an element of the page, so it does not depend on where focus was before.
    page.querySelector('button')!.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(radio('empty'))
    await userEvent.keyboard('{ArrowRight}')
    expect(checked()).toBe('list')
    expect(document.activeElement).toBe(radio('list'))
    await userEvent.keyboard('{End}')
    expect(checked()).toBe('form')
    await userEvent.keyboard('{ArrowRight}')
    expect(checked()).toBe('empty')
    await userEvent.keyboard('{End}{Home}')
    expect(checked()).toBe('empty')
    await userEvent.click(radio('form'))
    expect(checked()).toBe('form')
    expect(page.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
    expect(await accessibilityFaults(page)).toEqual([])
  })
})
