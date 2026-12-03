import { afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for an Icon named by a string that is not an icon role
 * (`design/components/icon.md`), which every web shell's Icon test calls with
 * a mount of its own. The role enum is closed, so such a name is a type error,
 * and it reaches a foundation only around the types: a cast, data, or a role a
 * newer release added. The page around the icon stays drawn: the foundation's
 * glyph gateway draws an empty `<svg>` in place of throwing, and a development
 * build says once, for each such name, that it is not a role.
 */

export interface UnknownIconLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one Icon whose `name` is the given string, with no `label` and the
   * default size, and leaves what it mounted before in place. A throw while
   * drawing it fails the mount, as it would take a page down.
   */
  mount(name: string): Promise<void>
}

/** What a development build said through `console.warn`, as text. */
const said = (warn: MockInstance) =>
  warn.mock.calls.map((call: unknown[]) => call.map(String).join(' '))

/** Two frames, in which a shell has drawn and run its effects. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

export function unknownIconLaw({ shell, mount }: UnknownIconLaw): void {
  describe(`${shell} Icon — a name that is not an icon role`, () => {
    beforeAll(installTestTheme)

    let warn: MockInstance | undefined
    afterEach(() => {
      warn?.mockRestore()
      warn = undefined
    })

    it('draws an empty glyph in place of throwing, so the page around it stays', async () => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await mount('chart')
      const icon = await vi.waitFor(() => {
        const found = document.querySelector('[data-icon="chart"]')
        expect(found).not.toBeNull()
        return found as Element
      })
      expect(icon.tagName.toLowerCase()).toBe('svg')
      expect(icon.childElementCount).toBe(0)
      expect(icon.getAttribute('aria-hidden')).toBe('true')
    })

    it('says in a development build, once for each name, that the name is not a role', async () => {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await mount('graph')
      await mount('graph')
      await mount('pie')
      await frames()
      const about = (name: string) =>
        said(warn as MockInstance).filter((words) => words.includes(`"${name}"`))
      expect(about('graph')).toEqual([
        expect.stringMatching(/^polymorph: Icon: "graph" is not an icon role/),
      ])
      expect(about('pie')).toHaveLength(1)
    })
  })
}
