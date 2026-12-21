import {
  composeTheme,
  emitThemeCSS,
  parsePalette,
  parseSystem,
  resolveTheme,
  type System,
} from '@polymorph/engine'
import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import { createRef } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser } from 'vitest/browser'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
import { FRAME_PROTOCOL } from '../../screen/protocol'
// The screen page's code runs in the frame, outside this document's imports. It is imported here
// too, so a change to it runs this file when a plan runs only the tests a change reaches
// (`scripts/affected/always-in-project.ts`). The module only defines what the page calls.
import '../../screen/frame'
import {
  ScreenFrame,
  type FrameDrawn,
  type FrameRequest,
  type ScreenFrameHandle,
  type ScreenFrameProps,
} from './ScreenFrame'

/**
 * A screen drawn in the screen page inside a frame sandboxed to scripts alone, in a real browser:
 * the frame's document has an opaque origin, its page still loads its code, its fonts and its
 * pre-paint script, it says where each element is, a change of look is a patch that draws nothing
 * again, it is scaled to the space it is given, and it can stand as a still picture.
 */

const SYSTEM = parseSystem(plain)
const PALETTE = parsePalette(neutral)

const sheet = (system: System = SYSTEM) => emitThemeCSS(resolveTheme(composeTheme(system, PALETTE)))

/** A one-pixel PNG. */
const PIXEL = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  ),
  (character) => character.charCodeAt(0),
)

const SCREEN = {
  spec: 'polymorph-screen/1',
  id: 'scr_hello000',
  name: 'Hello',
  purpose: 'Greets a person.',
  inputs: [],
  states: [
    { id: 'st_first000', name: 'First', data: {} },
    { id: 'st_second00', name: 'Second', data: {} },
  ],
  root: {
    id: 'n_stack000',
    component: 'Stack',
    props: { gap: 4, p: 6 },
    children: [
      { id: 'n_head0000', component: 'Heading', children: ['Hello there'] },
      {
        id: 'n_field000',
        component: 'FormField',
        props: { label: 'Your name' },
        children: [{ id: 'n_name0000', component: 'Input', props: { name: 'name' } }],
      },
      { id: 'n_start000', component: 'Button', props: { label: 'Start' } },
      {
        id: 'n_image000',
        component: 'Image',
        props: { alt: 'Logo', src: { $asset: 'ast_pixel000' }, width: 40, height: 40 },
      },
      { id: 'n_later000', component: 'Text', children: ['Only second'], states: ['st_second00'] },
    ],
  },
}

const REQUEST: FrameRequest = {
  screen: SCREEN,
  blocks: {},
  assets: { ast_pixel000: { type: 'image/png', bytes: PIXEL } },
  pairing: { system: 'plain', palette: 'neutral' },
  themeCSS: sheet(),
  fonts: [{ family: 'Geist Variable' }, { family: 'Geist Mono Variable' }],
  mode: 'light',
  dir: 'ltr',
}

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

/** Draws the frame in a space `width` wide, and collects what it says. */
function draw(props: Partial<ScreenFrameProps> = {}, width = 1400) {
  const drawn: FrameDrawn[] = []
  const faults: unknown[][] = []
  const refused: string[] = []
  const handle = createRef<ScreenFrameHandle>()
  host = document.createElement('div')
  host.style.width = `${String(width)}px`
  document.body.append(host)
  const made = createRoot(host)
  root = made
  const render = (next: Partial<ScreenFrameProps> = {}) => {
    flushSync(() => {
      made.render(
        <ScreenFrame
          ref={handle}
          request={REQUEST}
          device="phone"
          title="Hello, on a phone"
          label="Phone, 390 pixels wide"
          onDrawn={(message) => drawn.push(message)}
          onFaults={(list) => faults.push(list)}
          onRefused={(reason) => refused.push(reason)}
          {...props}
          {...next}
        />,
      )
    })
  }
  render()
  const frame = () => host!.querySelector('iframe')
  /** Waits for the frame's answer to the request it was sent last but `before` of them. */
  const answered = async (count: number) => {
    await vi.waitFor(() => expect(drawn.length).toBeGreaterThanOrEqual(count), { timeout: 20_000 })
    return drawn[count - 1] as FrameDrawn
  }
  return { drawn, faults, refused, handle, render, frame, answered }
}

describe('the screen frame', () => {
  it('draws in a frame sandboxed to scripts alone, whose document has an opaque origin', async () => {
    const { frame, answered, faults } = draw()
    const first = await answered(1)
    expect(first.kind).toBe('drawn')
    const element = frame()!
    expect(element.getAttribute('sandbox')).toBe('allow-scripts')
    expect(element.title).toBe('Hello, on a phone')
    // Studio's page cannot reach the frame's document, nor the frame Studio's.
    expect(element.contentDocument).toBeNull()
    expect(() => element.contentWindow!.localStorage).toThrow()
    expect(faults.at(-1)).toEqual([])
  })

  it('says where each element with a lasting id is drawn', async () => {
    const { answered } = draw()
    const { layout, width, height } = await answered(1)
    expect(width).toBe(390)
    expect(height).toBeGreaterThanOrEqual(844)
    expect(Object.keys(layout).sort()).toEqual([
      'n_field000',
      'n_head0000',
      'n_image000',
      'n_name0000',
      'n_stack000',
      'n_start000',
    ])
    expect(layout['n_image000']).toMatchObject({ width: 40, height: 40 })
    const stack = layout['n_stack000']!
    const head = layout['n_head0000']!
    // The heading is inside the stack, below its padding.
    expect(head.y).toBeGreaterThan(stack.y)
    expect(head.x).toBeGreaterThan(stack.x)
    expect(head.x + head.width).toBeLessThanOrEqual(stack.x + stack.width)
  })

  it('runs the page’s pre-paint script, wears the sheet it is sent, and loads its fonts', async () => {
    const { answered, handle } = draw()
    await answered(1)
    const values = await handle.current!.read(['--pm-radius-control', 'direction'])
    expect(values['--pm-radius-control']).not.toBe('')
    expect(values['direction']).toBe('ltr')
    const heading = await handle.current!.read(['font-family'], 'n_head0000')
    expect(heading['font-family']).toContain('Geist Variable')
    // A face is written into a picture only once it has loaded, from a request the frame's
    // opaque origin was allowed to make.
    const { svg } = await handle.current!.snapshot()
    expect(svg).toMatch(/@font-face\s*\{[^}]*Geist Variable[^}]*data:font\/woff2;base64,/)
  })

  it('swaps the sheet for a change of look, and draws nothing again', async () => {
    const { answered, handle, render } = draw()
    await answered(1)
    const before = await handle.current!.read(['--pm-radius-control'])
    const sharp = parseSystem({ ...plain, axes: { ...plain.axes, geometry: 'sharp' } })
    render({ request: { ...REQUEST, themeCSS: sheet(sharp), mode: 'dark' } })
    const patched = await answered(2)
    expect(patched.kind).toBe('patched')
    const after = await handle.current!.read(['--pm-radius-control', 'color-scheme'])
    expect(after['--pm-radius-control']).not.toBe(before['--pm-radius-control'])
    expect(after['color-scheme']).toContain('dark')
  })

  it('keeps what a person typed while the same screen is drawn again in another state', async () => {
    const { answered, frame, render, handle } = draw()
    await answered(1)
    // The browser types into the frame, which the test's document cannot reach.
    const inside = browser.frameLocator(browser.elementLocator(frame()!))
    await inside.getByRole('textbox', { name: 'Your name' }).fill('Ada')
    render({ request: { ...REQUEST, state: 'st_second00' } })
    const second = await answered(2)
    expect(second.kind).toBe('drawn')
    expect(Object.keys(second.layout)).toContain('n_later000')
    // What was typed is in the field still, as the frame's picture of its page shows.
    const { svg } = await handle.current!.snapshot()
    const picture = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(picture.querySelector('input')?.getAttribute('value')).toBe('Ada')
  })

  it('draws right to left when asked', async () => {
    const { answered, handle } = draw({ request: { ...REQUEST, dir: 'rtl' } })
    const { layout } = await answered(1)
    expect((await handle.current!.read(['direction']))['direction']).toBe('rtl')
    // The picture, narrower than the column, starts at the right.
    const image = layout['n_image000']!
    const stack = layout['n_stack000']!
    expect(stack.x + stack.width - (image.x + image.width)).toBeLessThan(image.x - stack.x)
  })

  it('takes a message only from its frame, and hears what the frame refuses', async () => {
    const { answered, frame, drawn, refused } = draw()
    await answered(1)
    // A message from any other window is not the frame's.
    window.postMessage(
      { protocol: FRAME_PROTOCOL, kind: 'drawn', id: 1, width: 1, height: 1, layout: {} },
      '*',
    )
    frame()!.contentWindow!.postMessage({ protocol: FRAME_PROTOCOL, kind: 'eval', id: 70 }, '*')
    await vi.waitFor(() =>
      expect(refused).toEqual(['a frame takes draw, patch, snapshot, read and edit, and not eval']),
    )
    expect(drawn).toHaveLength(1)
  })

  it('is scaled down to the space it is given, and named by its device', async () => {
    const { answered, frame } = draw({}, 300)
    await answered(1)
    const box = frame()!.getBoundingClientRect()
    expect(box.width).toBeGreaterThan(290)
    expect(box.width).toBeLessThanOrEqual(300)
    expect(box.height / box.width).toBeCloseTo(844 / 390, 1)
    expect(host!.textContent).toContain('Phone, 390 pixels wide')
  })

  it('draws at a given width, as tall as its page when asked', async () => {
    const { answered, frame } = draw({ device: 600, height: 'page' })
    const { height } = await answered(1)
    await vi.waitFor(() =>
      expect(Math.round(frame()!.getBoundingClientRect().height)).toBe(Math.round(height)),
    )
    expect(Math.round(frame()!.getBoundingClientRect().width)).toBe(600)
  })

  it('stands as a still picture, made by the frame of its own page, and removes the frame', async () => {
    const { answered, frame } = draw({ still: true })
    await answered(1)
    const picture = await vi.waitFor(
      () => {
        const image = host!.querySelector('img')
        expect(image).not.toBeNull()
        return image!
      },
      { timeout: 20_000 },
    )
    expect(picture.alt).toBe('Hello, on a phone')
    expect(picture.src).toMatch(/^blob:/)
    await vi.waitFor(() => expect(frame()).toBeNull())
    await picture.decode()
    expect(picture.naturalWidth).toBe(390)
  })

  it('draws its picture at the page’s own size, scaled and cut as the frame is', async () => {
    // A phone in a space 300 pixels wide: the picture keeps the page's proportions, and what is
    // below the device's height is cut, as the frame cuts it.
    draw({ still: true }, 300)
    const picture = await vi.waitFor(
      () => {
        const image = host!.querySelector('img')
        expect(image).not.toBeNull()
        return image!
      },
      { timeout: 20_000 },
    )
    await picture.decode()
    const scale = picture.getBoundingClientRect().width / picture.naturalWidth
    expect(scale).toBeGreaterThan(0.7)
    expect(scale).toBeLessThan(0.78)
    expect(picture.getBoundingClientRect().height / scale).toBeCloseTo(picture.naturalHeight, 0)
    const box = picture.parentElement!.getBoundingClientRect()
    expect(box.height / scale).toBeCloseTo(844, -1)
  })

  it('writes the page, its styles and its pictures into the picture', async () => {
    const { answered, handle } = draw()
    await answered(1)
    const { svg, width, height } = await handle.current!.snapshot()
    expect(width).toBe(390)
    expect(height).toBeGreaterThanOrEqual(844)
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(parsed.querySelector('parsererror')).toBeNull()
    const object = parsed.documentElement.querySelector('foreignObject')
    expect(object).not.toBeNull()
    const html = object!.firstElementChild!
    expect(html.getAttribute('data-system')).toBe('plain')
    expect(html.getAttribute('data-palette')).toBe('neutral')
    expect(html.querySelector('style')!.textContent).toContain('--pm-radius-control')
    expect(html.querySelector('img')!.getAttribute('src')).toMatch(/^data:image\/png;base64,/)
    expect(svg).not.toContain('<script')
  })

  it('has no accessibility faults', async () => {
    const { answered } = draw()
    await answered(1)
    expect(await accessibilityFaults(host!)).toEqual([])
  })
})
