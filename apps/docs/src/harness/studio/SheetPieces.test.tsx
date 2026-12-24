import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import { Text } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { IconTile } from './IconTile'
import { SheetLayout } from './SheetLayout'
import { Swatch } from './Swatch'

/**
 * The pieces the system sheet and the assets panel draw with: the sheet's page, which scrolls
 * by itself and is reached by the keyboard to scroll it, a colour's swatch, which a screen reader
 * skips, and a project's icon on a tile, which it reads by name.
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
  host.style.position = 'relative'
  host.style.height = `${String(window.innerHeight)}px`
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => drawn.render(node))
  return host
}

describe('SheetLayout', () => {
  it('scrolls by itself, holds its controls at the top, and is reached by the keyboard', async () => {
    const page = draw(
      <SheetLayout label="From system" head={<Text>Controls</Text>}>
        {Array.from({ length: 80 }, (_, index) => (
          <Text key={index}>{`Row ${String(index)}`}</Text>
        ))}
      </SheetLayout>,
    )
    const region = page.querySelector<HTMLElement>('section[aria-label="From system"]')!
    expect(region.scrollHeight).toBeGreaterThan(region.clientHeight)
    await userEvent.tab()
    expect(document.activeElement).toBe(region)
    const head = page.querySelector('div')!
    const top = head.getBoundingClientRect().top
    region.scrollTop = 400
    await expect.poll(() => head.getBoundingClientRect().top).toBe(top)
    expect(await accessibilityFaults(page)).toEqual([])
  })
})

describe('Swatch and IconTile', () => {
  it('hides a swatch from a screen reader and names an icon', async () => {
    const page = draw(
      <>
        <Swatch color="var(--pm-accent-solid)" />
        <IconTile
          drawing={[['path', { d: 'M4 4h16', 'stroke-linecap': 'square' }]]}
          label="damson"
        />
      </>,
    )
    expect(page.querySelector('span[aria-hidden="true"]')).not.toBe(null)
    const tile = page.querySelector('[role="img"]')!
    expect(tile.getAttribute('aria-label')).toBe('damson')
    expect(tile.querySelector('path')?.getAttribute('stroke-linecap')).toBe('square')
    expect(await accessibilityFaults(page)).toEqual([])
  })
})
