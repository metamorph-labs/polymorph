import {
  composeTheme,
  emitThemeCSS,
  parsePalette,
  parseSystem,
  resolveTheme,
} from '@polymorph/engine'
import { installTestTheme } from '@polymorph/engine/testing'
import { createRef } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
// The screen page's code runs in the frame, outside this document's imports. It is imported here
// too, so a change to it runs this file when a plan runs only the tests a change reaches
// (`scripts/affected/always-in-project.ts`).
import '../../screen/frame'
import type { FrameViews } from '../../screen/protocol'
import { longerWords } from '../../screen/words'
import {
  ScreenFrame,
  type FrameDrawn,
  type FrameRequest,
  type ScreenFrameHandle,
} from './ScreenFrame'

/**
 * A screen seen through views, in the screen page inside its sandboxed frame, in a real browser:
 * each view is a patch that draws nothing again, each shows what it says it shows, each gives the
 * page back as it was once it is off, and a still picture is made through the views. While text is
 * larger or words longer, the frame says which text no longer fits.
 */

const sheet = emitThemeCSS(resolveTheme(composeTheme(parseSystem(plain), parsePalette(neutral))))

const SCREEN = {
  spec: 'polymorph-screen/1',
  id: 'scr_views000',
  name: 'Previews',
  purpose: 'Shows a screen through views.',
  inputs: [],
  root: {
    id: 'n_stack000',
    component: 'Stack',
    props: { gap: 4, p: 6 },
    children: [
      { id: 'n_head0000', component: 'Heading', children: ['Hello there'] },
      {
        id: 'n_line0000',
        component: 'Text',
        props: { lines: 1 },
        children: ['One line about the screen, which twice its size cannot hold'],
      },
      {
        id: 'n_field000',
        component: 'FormField',
        props: { label: 'Your name' },
        children: [{ id: 'n_name0000', component: 'Input', props: { name: 'name' } }],
      },
      { id: 'n_start000', component: 'Button', props: { label: 'Start' } },
      { id: 'n_spin0000', component: 'Spinner', props: { label: 'Loading' } },
    ],
  },
}

const REQUEST: FrameRequest = {
  screen: SCREEN,
  blocks: {},
  assets: {},
  pairing: { system: 'plain', palette: 'neutral' },
  themeCSS: sheet,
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

/** Draws the frame seen through `views`, and collects what it says. */
function draw(views?: FrameViews) {
  const drawn: FrameDrawn[] = []
  const handle = createRef<ScreenFrameHandle>()
  host = document.createElement('div')
  host.style.width = '1400px'
  document.body.append(host)
  const made = createRoot(host)
  root = made
  const render = (next: FrameRequest) => {
    flushSync(() => {
      made.render(
        <ScreenFrame
          ref={handle}
          request={next}
          device="phone"
          title="Views, on a phone"
          label="Phone, 390 wide"
          onDrawn={(message) => drawn.push(message)}
        />,
      )
    })
  }
  /** Sees the screen through other views, or none. */
  const see = (next?: FrameViews) =>
    render(next === undefined ? REQUEST : { ...REQUEST, views: next })
  see(views)
  const answered = async (count: number) => {
    await vi.waitFor(() => expect(drawn.length).toBeGreaterThanOrEqual(count), { timeout: 20_000 })
    return drawn[count - 1] as FrameDrawn
  }
  const read = (properties: string[], element?: string) => handle.current!.read(properties, element)
  const picture = async () => (await handle.current!.snapshot()).svg
  return { see, answered, read, picture, handle, drawn }
}

/** The text a picture draws, without its styles. */
function pictureText(svg: string): string {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml')
  for (const style of document.querySelectorAll('style')) style.remove()
  return document.documentElement.textContent ?? ''
}

describe('a screen seen through views', () => {
  it('sees colours through a colour vision, as a patch, and as they are once it is off', async () => {
    const { see, answered, read, picture } = draw()
    expect((await answered(1)).kind).toBe('drawn')
    expect((await read(['filter']))['filter']).toBe('none')
    see({ vision: 'deuteranopia' })
    expect((await answered(2)).kind).toBe('patched')
    expect((await read(['filter']))['filter']).toContain('#pm-view-deuteranopia')
    // The picture of the screen carries the filter and the view that names it.
    const svg = await picture()
    expect(svg).toContain('id="pm-view-deuteranopia"')
    expect(svg).toContain('data-pm-vision="deuteranopia"')
    see({ vision: 'achromatopsia' })
    await answered(3)
    expect((await read(['filter']))['filter']).toContain('#pm-view-achromatopsia')
    see()
    await answered(4)
    expect((await read(['filter']))['filter']).toBe('none')
  })

  it('draws text at twice its size, keeps controls at theirs, and says what no longer fits', async () => {
    const { see, answered, read, drawn } = draw()
    const first = await answered(1)
    expect(first.fit).toBeUndefined()
    const before = await read(['font-size'], 'n_head0000')
    const button = first.layout['n_start000']!
    see({ textSize: 200 })
    const larger = await answered(2)
    const after = await read(['font-size'], 'n_head0000')
    expect(Number.parseFloat(after['font-size']!)).toBeCloseTo(
      Number.parseFloat(before['font-size']!) * 2,
      0,
    )
    // The button keeps its height, which the theme sets in pixels, and its text grows in it.
    expect(larger.layout['n_start000']!.height).toBe(button.height)
    // The line an ellipsis holds to one line is shortened now, and is named by its element.
    await vi.waitFor(() =>
      expect(drawn.at(-1)?.fit).toContainEqual(
        expect.objectContaining({ kind: 'shortened', element: 'n_line0000' }),
      ),
    )
    see()
    const count = drawn.length + 1
    const back = await answered(count)
    expect(back.fit).toBeUndefined()
    expect((await read(['font-size'], 'n_head0000'))['font-size']).toBe(before['font-size'])
  })

  it('asks for reduced motion in the stylesheets, and gives them back once it is off', async () => {
    const { see, answered, picture } = draw()
    await answered(1)
    expect(await picture()).toContain('prefers-reduced-motion: reduce')
    see({ reducedMotion: true })
    await answered(2)
    // Each rule for reduced motion now always applies, and each for motion never does.
    const reduced = await picture()
    expect(reduced).not.toContain('prefers-reduced-motion')
    // An engine writes `animation: none` back as `none` or as `auto`, the shorthand's first value.
    expect(reduced).toMatch(
      /@media \(grid: 0\) \{\s*\.[\w-]*spin[^{]*\{ animation: [^;]*\b(none|auto)\b/,
    )
    see()
    await answered(3)
    const back = await picture()
    expect(back).toContain('prefers-reduced-motion: reduce')
    expect(back).not.toContain('(grid: 0)')
  })

  it('wears system colours, no shadows and the preview’s scheme in forced colours', async () => {
    const { see, answered, read } = draw()
    await answered(1)
    see({ forcedColors: true })
    await answered(2)
    const page = await read(['--pm-bg-app', '--pm-text-primary', 'color-scheme'])
    expect(page['--pm-bg-app']).toBe('Canvas')
    expect(page['--pm-text-primary']).toBe('CanvasText')
    expect(page['color-scheme']).toBe('light')
    // The button's shadow is gone once its own transition of it ends.
    await vi.waitFor(async () =>
      expect((await read(['box-shadow'], 'n_start000'))['box-shadow']).toBe('none'),
    )
    // A space token is left as the theme sets it.
    expect((await read(['--pm-space-4']))['--pm-space-4']).not.toBe('Canvas')
    see()
    await answered(3)
    expect((await read(['--pm-bg-app']))['--pm-bg-app']).not.toBe('Canvas')
  })

  it('writes every text longer, leaves what a person types, and gives the words back', async () => {
    const { see, answered, picture, handle } = draw()
    await answered(1)
    const frame = host!.querySelector('iframe')!
    await browser.frameLocator(browser.elementLocator(frame)).getByRole('textbox').fill('Ada')
    see({ language: 'longer' })
    const longer = await answered(2)
    expect(longer.layout).toHaveProperty('n_head0000')
    await vi.waitFor(async () => {
      const text = pictureText(await picture())
      expect(text).toContain(longerWords('Hello there'))
      expect(text).toContain(longerWords('Start'))
      expect(text).not.toContain('Hello there')
    })
    const svg = new DOMParser().parseFromString(await picture(), 'image/svg+xml')
    expect(svg.querySelector('input')?.getAttribute('value')).toBe('Ada')
    see()
    await answered(3)
    await vi.waitFor(async () => {
      const text = pictureText(await handle.current!.snapshot().then((shot) => shot.svg))
      expect(text).toContain('Hello there')
      expect(text).not.toContain('[')
    })
  })

  it('edits a text as it is written while longer words are on, and writes it longer after', async () => {
    const { see, answered, picture, handle } = draw()
    await answered(1)
    see({ language: 'longer' })
    await answered(2)
    await vi.waitFor(async () =>
      expect(pictureText(await picture())).toContain(longerWords('Start')),
    )
    // The edit finds the button's own words, and the person edits them as written.
    const edited = handle.current!.edit('n_start000', 'Start', false)
    await vi.waitFor(async () => expect(pictureText(await picture())).toContain('Start'))
    await userEvent.keyboard('Go{Enter}')
    expect(await edited).toBe('Go')
    await vi.waitFor(async () =>
      expect(pictureText(await picture())).toContain(longerWords('Hello there')),
    )
  })

  it('writes every text in Thai, with no spaces between words, in a page that says it is Thai', async () => {
    const { see, answered, picture } = draw()
    await answered(1)
    see({ language: 'thai' })
    await answered(2)
    await vi.waitFor(async () => {
      const svg = await picture()
      expect(svg).toContain('lang="th"')
      const text = pictureText(svg)
      expect(text).toMatch(/[\u0E00-\u0E7F]{3}/)
      expect(text).not.toContain('Hello')
    })
    see()
    await answered(3)
    await vi.waitFor(async () => {
      const svg = await picture()
      expect(svg).not.toContain('lang="th"')
      expect(pictureText(svg)).toContain('Hello there')
    })
  })
})
