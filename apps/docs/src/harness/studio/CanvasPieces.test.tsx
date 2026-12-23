import {
  composeTheme,
  emitThemeCSS,
  parsePalette,
  parseSystem,
  resolveTheme,
} from '@polymorph/engine'
import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
import { CanvasFrame, FrameList } from './CanvasFrame'
import { CanvasMarks } from './CanvasMarks'
import { Darkroom, type DarkroomPicture } from './Darkroom'
import { PICTURE_SCALE } from './picture'
import type { FrameRequest } from './ScreenFrame'

/**
 * The pieces a canvas of frames is drawn with, in a real browser: the frames and their list, the
 * marks over them, and the hidden frame that makes still pictures.
 */

const REQUEST: FrameRequest = {
  screen: {
    spec: 'polymorph-screen/1',
    id: 'scr_hello000',
    name: 'Hello',
    purpose: 'Greets a person.',
    inputs: [],
    root: {
      id: 'n_stack000',
      component: 'Stack',
      props: { gap: 4, p: 6 },
      children: [{ id: 'n_head0000', component: 'Heading', children: ['Hello there'] }],
    },
  },
  blocks: {},
  assets: {},
  pairing: { system: 'plain', palette: 'neutral' },
  themeCSS: emitThemeCSS(resolveTheme(composeTheme(parseSystem(plain), parsePalette(neutral)))),
  fonts: [{ family: 'Geist Variable' }],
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

function draw(node: ReactNode): HTMLElement {
  host = document.createElement('div')
  host.style.position = 'relative'
  host.style.width = '800px'
  host.style.height = '600px'
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => drawn.render(node))
  return host
}

/** A bitmap of one colour, as a still picture is. */
async function bitmap(width: number, height: number): Promise<ImageBitmap> {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d')!
  context.fillStyle = 'rgb(200, 0, 0)'
  context.fillRect(0, 0, width, height)
  return canvas.transferToImageBitmap()
}

describe('the marks over a canvas’s frames', () => {
  const frames = [
    {
      id: 'a',
      box: { x: 10, y: 40, width: 200, height: 300 },
      name: 'Sign in',
      selected: true,
      hovered: false,
    },
    {
      id: 'b',
      box: { x: 300, y: 40, width: 200, height: 300 },
      name: 'Inbox',
      selected: false,
      hovered: true,
    },
    {
      id: 'c',
      box: { x: 600, y: 40, width: 12, height: 20 },
      name: 'Tiny',
      selected: false,
      hovered: false,
    },
  ]

  it('names each frame big enough to name, outlines the selected and the hovered, and draws the box', async () => {
    const page = draw(
      <CanvasMarks
        frames={frames}
        groups={[
          {
            id: 'g',
            box: { x: 0, y: 20, width: 520, height: 340 },
            name: 'Relay',
            selected: false,
          },
        ]}
        marquee={{ x: 5, y: 5, width: 50, height: 50 }}
        menu={{ frame: 'a', node: <button type="button">More</button> }}
      />,
    )
    const mark = (id: string) => page.querySelector<HTMLElement>(`[data-mark="${id}"]`)!
    expect(mark('a').hasAttribute('data-selected')).toBe(true)
    expect(mark('b').hasAttribute('data-hovered')).toBe(true)
    expect(mark('a').textContent).toBe('Sign in')
    expect(mark('c').textContent).toBe('')
    expect(page.textContent).toContain('Relay')
    expect(page.querySelector('[data-mark="marquee"]')).not.toBeNull()
    // The marks are hidden from assistive technology; the menu beside them is not.
    expect(mark('a').closest('[aria-hidden="true"]')).not.toBeNull()
    const menu = page.querySelector('button')!
    expect(menu.closest('[aria-hidden="true"]')).toBeNull()
    const box = mark('a').getBoundingClientRect()
    const corner = menu.getBoundingClientRect()
    expect(Math.round(corner.right)).toBeLessThanOrEqual(Math.round(box.right) + 2)
    expect(corner.bottom).toBeLessThanOrEqual(box.top + 2)
    expect(await accessibilityFaults(page, { skip: ['region'] })).toEqual([])
  })
})

describe('the frames on a canvas', () => {
  it('lists each frame by name at its box, its picture drawn until its live frame has drawn', async () => {
    const picture = await bitmap(100, 150)
    const render = (drawn: boolean) => (
      <FrameList label="Frames">
        <CanvasFrame
          frame="a"
          id="frame-a"
          label="Hello, on a phone"
          box={{ x: 20, y: 30, width: 200, height: 300 }}
          request={null}
          title="Hello"
          drawn={false}
          picture={picture}
        />
        <CanvasFrame
          frame="b"
          id="frame-b"
          label="Hello, on a phone, selected"
          box={{ x: 260, y: 30, width: 200, height: 300 }}
          request={REQUEST}
          title="Hello"
          drawn={drawn}
          picture={picture}
        />
      </FrameList>
    )
    const page = draw(render(false))
    const list = page.querySelector('ul[aria-label="Frames"]')!
    const [first, second] = [...list.querySelectorAll('li')]
    expect(first!.id).toBe('frame-a')
    expect(first!.getAttribute('aria-label')).toBe('Hello, on a phone')
    expect(first!.style.left).toBe('20px')
    expect(first!.style.width).toBe('200px')
    const still = first!.querySelector('canvas')!
    expect([still.width, still.height]).toEqual([100, 150])
    expect(still.hasAttribute('data-shown')).toBe(true)
    expect(first!.querySelector('iframe')).toBeNull()
    // The live frame is inert, under its picture until it has drawn.
    expect(second!.querySelector('iframe')?.closest('[inert]')).not.toBeNull()
    expect(second!.querySelector('canvas')!.hasAttribute('data-shown')).toBe(true)
    flushSync(() => root!.render(render(true)))
    expect(second!.querySelector('canvas')!.hasAttribute('data-shown')).toBe(false)
    expect(await accessibilityFaults(page, { skip: ['region'] })).toEqual([])
  })
})

describe('the darkroom', () => {
  it('draws a screen out of sight and hands back its picture, at half its size, and its layout', async () => {
    const heard = vi.fn<(key: string, picture: DarkroomPicture | null) => void>()
    const page = draw(
      <Darkroom
        job={{ key: 'one', request: REQUEST, width: 390, height: 844 }}
        onPicture={heard}
      />,
    )
    const room = page.firstElementChild!
    expect(room.getAttribute('aria-hidden')).toBe('true')
    expect(room.hasAttribute('inert')).toBe(true)
    await vi.waitFor(() => expect(heard).toHaveBeenCalled(), { timeout: 20_000 })
    const [key, picture] = heard.mock.calls[0]!
    expect(key).toBe('one')
    expect(picture?.bitmap.width).toBe(390 * PICTURE_SCALE)
    expect(picture?.bitmap.height).toBe(844 * PICTURE_SCALE)
    expect(Object.keys(picture?.layout ?? {})).toContain('n_head0000')
    picture?.bitmap.close()
  })

  it('hears of size changes while out of sight, which a chart needs to draw', async () => {
    const page = draw(<Darkroom job={null} onPicture={() => {}} />)
    const box = page.firstElementChild!.getBoundingClientRect()
    // A browser tells no size change to a frame wholly outside the window.
    expect(box.left).toBeLessThan(window.innerWidth)
    expect(box.top).toBeLessThan(window.innerHeight)
    expect(getComputedStyle(page.firstElementChild!).visibility).toBe('hidden')
  })
})
