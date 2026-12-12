import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest'

import { defineIcons, leftOutIcons, type IconDrawing } from '@polymorph/engine'
import { installTestTheme, resetIcons } from '@polymorph/engine/testing'

/**
 * The law for an Icon drawn from a product's brand set (`design/icons.md`, rule 6), which every
 * web shell's Icon test calls with a mount of its own. A role the set holds a drawing for draws
 * that drawing, a name of the brand's own draws its drawing, a role the set leaves out draws the
 * house glyph, and the drawing is drawn in the gateway's own `<svg>`, so its colour and stroke are
 * the theme's. A gateway that draws again when a set arrives late says so with `redraws`.
 */

export interface BrandIconLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one Icon whose `name` is the given string, with no `label` and the default size, and
   * leaves what it mounted before in place.
   */
  mount(name: string): Promise<void>
  /** Whether an Icon drawn before `defineIcons` draws the set's drawing when it is called. */
  readonly redraws?: boolean
  /**
   * Whether the gateway draws a role a build left out of its table once the drawing is fetched
   * (`leftOutIcons`). It is `false` for a shell no build prunes the table of.
   */
  readonly leftOut?: boolean
}

/** The damson example's trash can, drawn for the `delete` role (`design/examples/damson`). */
const TRASH: IconDrawing = [
  ['path', { d: 'M4 7h16' }],
  ['path', { d: 'M9.5 7V4.5h5V7' }],
  ['path', { d: 'M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5' }],
]

/** The damson example's own icon: a plum, its stem, and a filled leaf. */
const DAMSON: IconDrawing = [
  ['path', { d: 'M12 8c-4.5-1.5-8 1.5-8 6s3.5 7.5 8 7.5 8-3 8-7.5-3.5-7.5-8-6z' }],
  ['path', { d: 'M12 8V4.5' }],
  [
    'path',
    { d: 'M12.5 5c1.5-2 4-2.5 6-2c-0.5 2.5-3 4-6 2z', fill: 'currentColor', stroke: 'none' },
  ],
]

/** The last Icon drawn for `name`, once it is drawn. */
async function drawn(name: string): Promise<SVGSVGElement> {
  return vi.waitFor(() => {
    const found = [...document.querySelectorAll(`svg[data-icon="${name}"]`)].at(-1)
    expect(found).toBeDefined()
    return found as SVGSVGElement
  })
}

/** Whether an `<svg>` holds exactly `drawing`'s elements, each with its attributes. */
function draws(svg: Element, drawing: IconDrawing): boolean {
  const children = [...svg.children]
  return (
    children.length === drawing.length &&
    drawing.every(([tag, attributes], index) => {
      const child = children[index] as Element
      return (
        child.tagName.toLowerCase() === tag &&
        Object.entries(attributes).every(
          ([name, value]) => child.getAttribute(name) === String(value),
        )
      )
    })
  )
}

/** What a development build said through `console.warn`, as text. */
const said = (warn: MockInstance) =>
  warn.mock.calls.map((call: unknown[]) => call.map(String).join(' '))

/** Two frames, in which a shell has drawn and run its effects. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

export function brandIconLaw({
  shell,
  mount,
  redraws = false,
  leftOut = true,
}: BrandIconLaw): void {
  describe(`${shell} Icon — a product's brand set`, () => {
    beforeAll(installTestTheme)

    let warn: MockInstance | undefined
    afterEach(() => {
      warn?.mockRestore()
      warn = undefined
    })
    // The set is reset once the shell has unmounted what the test mounted. An Icon still mounted
    // would draw again without the brand's names and say each is not an icon role.
    beforeEach(({ onTestFinished }) => {
      onTestFinished(resetIcons)
    })

    it('draws the set’s drawing for a role it holds, in the gateway’s own <svg>', async () => {
      defineIcons({ delete: TRASH })
      await mount('delete')
      const svg = await drawn('delete')
      await vi.waitFor(() => expect(draws(svg, TRASH)).toBe(true))
      expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
      expect(svg.getAttribute('fill')).toBe('none')
      expect(svg.getAttribute('stroke')).toBe('currentColor')
      expect(svg.getAttribute('aria-hidden')).toBe('true')
    })

    it('draws a name of the brand’s own, with its filled shape, and says nothing of it', async () => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      defineIcons({ damson: DAMSON })
      await mount('damson')
      const svg = await drawn('damson')
      await vi.waitFor(() => expect(draws(svg, DAMSON)).toBe(true))
      await frames()
      expect(said(warn).filter((words) => words.includes('"damson"'))).toEqual([])
    })

    it('draws the house glyph for a role the set leaves out', async () => {
      await mount('search')
      const house = (await drawn('search')).innerHTML
      expect(house).not.toBe('')
      defineIcons({ delete: TRASH, damson: DAMSON })
      await mount('search')
      const svg = await drawn('search')
      await vi.waitFor(() => expect(svg.innerHTML).toBe(house))
    })

    if (redraws) {
      it('draws the set’s drawing when the set arrives after the Icon drew', async () => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        await mount('damson-late')
        const svg = await drawn('damson-late')
        expect(svg.childElementCount).toBe(0)
        defineIcons({ 'damson-late': DAMSON })
        await vi.waitFor(() => expect(draws(svg, DAMSON)).toBe(true))
      })
    }

    if (leftOut) {
      it('draws a role the build left out of its table once the drawing is fetched', async () => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        let fetches = 0
        leftOutIcons(() => {
          fetches += 1
          return Promise.resolve({ 'left-out': TRASH, 'left-out-too': DAMSON })
        })
        await mount('left-out')
        await mount('left-out-too')
        const first = await drawn('left-out')
        const second = await drawn('left-out-too')
        await vi.waitFor(() => expect(draws(first, TRASH)).toBe(true))
        await vi.waitFor(() => expect(draws(second, DAMSON)).toBe(true))
        expect(first.getAttribute('viewBox')).toBe('0 0 24 24')
        expect(first.getAttribute('aria-hidden')).toBe('true')
        expect(fetches).toBe(1)
      })

      it('draws a role the table holds at once, and fetches nothing for it', async () => {
        let fetches = 0
        leftOutIcons(() => {
          fetches += 1
          return Promise.resolve({})
        })
        await mount('search')
        const svg = await drawn('search')
        expect(svg.childElementCount).toBeGreaterThan(0)
        await frames()
        expect(fetches).toBe(0)
      })
    }
  })
}
