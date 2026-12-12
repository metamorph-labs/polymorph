import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { defineIcons, MIRRORED_ICON_ROLES, type IconDrawing } from '@polymorph/engine'
import { installTestTheme, resetIcons } from '@polymorph/engine/testing'

/**
 * The law for an Icon in a right-to-left layout (`design/components/icon.md`, Direction), which
 * every web shell's Icon test calls with a mount of its own. A role that points along the line of
 * reading is drawn mirrored where the nearest `dir` around it says `rtl`, and drawn as it is where
 * that `dir` says `ltr`. Every other role is drawn as it is in both. A brand's drawing of a
 * mirroring role is mirrored too, and a name of the brand's own never is. The mirror turns the
 * drawing about its own middle, so the icon's box stays where the layout put it.
 *
 * The law reads the drawn icon's computed `scale`, which the icon recipe writes and which a
 * member's own `transform` (an open branch's chevron) composes with.
 */

export interface MirrorIconLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one Icon whose `name` is the given string, with no `label` and the default size, and
   * leaves what it mounted before in place.
   */
  mount(name: string): Promise<void>
}

/** Roles that keep their drawing in both directions, among them two the rule leaves out on purpose. */
const KEPT = ['search', 'list-numbered', 'help', 'down'] as const

/** A brand's arrow for the `next` role, and a mark of the brand's own. */
const ARROW_PATH = 'M5 12h14M13 6l6 6-6 6'
const ARROW: IconDrawing = [['path', { d: ARROW_PATH }]]
const MARK: IconDrawing = [['path', { d: 'M6 6l12 12M18 6L6 18' }]]

/** The last Icon drawn for `name`, once it is drawn. */
async function drawn(name: string): Promise<SVGSVGElement> {
  return vi.waitFor(() => {
    const found = [...document.querySelectorAll(`svg[data-icon="${name}"]`)].at(-1)
    expect(found).toBeDefined()
    return found as SVGSVGElement
  })
}

/** The horizontal factor the recipe draws the icon at: -1 mirrored, 1 as it is. */
function across(svg: Element): number {
  const scale = getComputedStyle(svg).scale
  return scale === 'none' ? 1 : Number(scale.split(' ')[0])
}

export function mirrorIconLaw({ shell, mount }: MirrorIconLaw): void {
  describe(`${shell} Icon — a right-to-left layout`, () => {
    beforeAll(installTestTheme)

    const root = document.documentElement
    let before: string | null = null
    afterEach(() => {
      if (before === null) root.removeAttribute('dir')
      else root.setAttribute('dir', before)
    })
    // The set is reset once the shell has unmounted what the test mounted. An Icon still mounted
    // would draw again without the brand's names and say each is not an icon role.
    beforeEach(({ onTestFinished }) => {
      onTestFinished(resetIcons)
    })
    const turn = (dir: 'ltr' | 'rtl') => {
      before = root.getAttribute('dir')
      root.setAttribute('dir', dir)
    }

    it('mirrors every role that points along the line, and no other, in a right-to-left page', async () => {
      turn('rtl')
      for (const role of MIRRORED_ICON_ROLES) {
        await mount(role)
        const svg = await drawn(role)
        expect(svg.hasAttribute('data-mirrors'), role).toBe(true)
        expect(across(svg), role).toBe(-1)
      }
      for (const role of KEPT) {
        await mount(role)
        const svg = await drawn(role)
        expect(svg.hasAttribute('data-mirrors'), role).toBe(false)
        expect(across(svg), role).toBe(1)
      }
    })

    it('draws every role as it is in a left-to-right page', async () => {
      turn('ltr')
      for (const role of ['next', 'back', 'send', ...KEPT]) {
        await mount(role)
        expect(across(await drawn(role)), role).toBe(1)
      }
    })

    it('follows the nearest dir around the icon, not the page’s', async () => {
      turn('rtl')
      await mount('next')
      const svg = await drawn('next')
      const around = svg.parentElement as HTMLElement
      around.setAttribute('dir', 'ltr')
      expect(across(svg)).toBe(1)
      root.setAttribute('dir', 'ltr')
      around.setAttribute('dir', 'rtl')
      expect(across(svg)).toBe(-1)
    })

    it('turns the drawing about its own middle, so the box stays where the layout put it', async () => {
      turn('rtl')
      await mount('forward')
      const svg = await drawn('forward')
      const mirrored = svg.getBoundingClientRect().toJSON()
      svg.style.scale = 'none'
      const plain = svg.getBoundingClientRect().toJSON()
      svg.style.removeProperty('scale')
      expect(mirrored).toEqual(plain)
    })

    it('mirrors a brand’s drawing of a role that mirrors, and never a name of the brand’s own', async () => {
      defineIcons({ next: ARROW, 'brand-mark': MARK })
      turn('rtl')
      await mount('next')
      const arrow = await drawn('next')
      await vi.waitFor(() => expect(arrow.innerHTML).toContain(ARROW_PATH))
      expect(across(arrow)).toBe(-1)
      await mount('brand-mark')
      const mark = await drawn('brand-mark')
      expect(mark.hasAttribute('data-mirrors')).toBe(false)
      expect(across(mark)).toBe(1)
    })
  })
}
