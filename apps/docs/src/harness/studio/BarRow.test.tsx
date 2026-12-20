import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import { Badge, Button, Text, Toolbar, type ToolbarItem } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { BarRow } from './BarRow'

/**
 * Studio's bar row in a real browser: one row at every width, the commands at its end, the
 * commands that do not fit behind the Toolbar's more control, shown again as the row widens, and
 * its accessibility.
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

const COMMANDS: ToolbarItem[] = ['New', 'Open', 'Save', 'Download', 'Undo', 'Redo', 'History'].map(
  (label) => ({ id: label.toLowerCase(), label, onSelect: () => undefined }),
)

function draw(width: number) {
  host = document.createElement('div')
  host.style.width = `${String(width)}px`
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(
      <BarRow
        title="Studio"
        beside={<Badge tone="accent">Beta</Badge>}
        name={<Text>Relay</Text>}
        status={
          <Text size="sm" tone="secondary" lines={1}>
            Saved to a folder with a long name that leaves no room for anything else
          </Text>
        }
        commands={<Toolbar label="Project" items={COMMANDS} overflowLabel="More commands" />}
        end={<Button variant="ghost" tone="neutral" iconOnly icon="help" label="Help" />}
      />,
    )
  })
  const row = host.firstElementChild as HTMLElement
  const more = () => host!.querySelector('[data-toolbar-part="more"]')
  const shown = () =>
    [...host!.querySelectorAll('[role="toolbar"] button')].filter(
      (button) => button.closest('[data-overflowed]') === null && button.textContent !== '',
    ).length
  const resize = (to: number) => {
    host!.style.width = `${String(to)}px`
  }
  return { row, more, shown, resize }
}

/** The middle of an element's box, down the page. */
function middle(element: Element): number {
  const box = element.getBoundingClientRect()
  return box.top + box.height / 2
}

describe('the bar row', () => {
  it('draws the page’s heading and puts the commands at the end of the row, before what ends it', () => {
    const { row } = draw(1400)
    expect(row.querySelector('h1')?.textContent).toBe('Studio')
    const toolbar = row.querySelector('[role="toolbar"]')!
    const help = row.querySelector('button[aria-label="Help"]')!
    const gap = help.getBoundingClientRect().left - toolbar.getBoundingClientRect().right
    expect(gap).toBeGreaterThan(0)
    expect(gap).toBeLessThan(40)
    expect(row.getBoundingClientRect().right - help.getBoundingClientRect().right).toBeLessThan(1)
  })

  it('stays one row as it narrows, folds the commands away, and shows them again as it widens', async () => {
    const { row, more, shown, resize } = draw(1400)
    await vi.waitFor(() => expect(shown()).toBe(COMMANDS.length))
    expect(more()).toBeNull()

    resize(360)
    await vi.waitFor(() => expect(more()).not.toBeNull())
    expect(shown()).toBeLessThan(COMMANDS.length)
    const title = row.querySelector('h1')!
    for (const part of [more()!, row.querySelector('button[aria-label="Help"]')!]) {
      expect(Math.abs(middle(part) - middle(title))).toBeLessThan(4)
    }
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth)

    resize(1400)
    await vi.waitFor(() => expect(shown()).toBe(COMMANDS.length))
    expect(more()).toBeNull()
  })

  it('has no accessibility fault', async () => {
    draw(1400)
    expect(await accessibilityFaults(host!, { skip: ['region'] })).toEqual([])
  })
})
