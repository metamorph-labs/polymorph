import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { CODE_COLORS, cssVarName } from '@polymorph/engine'
import { installTestTheme } from '@polymorph/engine/testing'

import { NO_MEDIA_EMULATION } from './engines'
import type { MountAdapter, MountProps } from './run'

/**
 * The law for what a CodeBlock's copy says (`design/components/code-block.md`,
 * A11y), which every web shell's CodeBlock test calls with its mount adapter.
 * The confirmation is said after a press, a state a fixture entry cannot
 * render, so no contract statement reads it (`docs/conformance.md`). This law
 * presses the copy control and reads the polite region's words, by default and
 * in a host's words from `copiedLabel`.
 *
 * The clipboard is a stub the law installs, because a test cannot rely on a
 * browser granting the permission to write it.
 */

const STATE = 'copyable — the corner control, named "Copy"'

/** The code the fixture entry shows, which a copy writes. */
const CODE = 'pnpm add @polymorph/react-ui'

/** The entry that names a language, and the TypeScript it shows. */
const HIGHLIGHTED = 'highlighted — TypeScript in the code colours'
const TYPESCRIPT = `// Greets one person.
export function greet(name: string): string {
  return \`Hello, \${name}\`.repeat(1)
}`

/** The kinds the TypeScript holds, each of which the block must draw. */
const KINDS = ['comment', 'keyword', 'string', 'number', 'function', 'punctuation'] as const

/** How long a grammar may take to arrive: the first request fetches the tokenizer too. */
const GRAMMAR_WAIT = { timeout: 5000, interval: 25 }

/** The glyph the copy control draws: the one svg in its slot that is not leaving. */
function face(slot: HTMLElement): SVGElement {
  const found = [...slot.querySelectorAll('svg')].find((svg) => svg.closest('[inert]') === null)
  if (found === undefined) throw new Error('the copy control drew no glyph')
  return found
}

const targetOf = (animation: Animation) =>
  (animation.effect as KeyframeEffect | null)?.target ?? null

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/**
 * Chromium's DevTools session, which the Playwright provider hands a test; its type comes with
 * the provider's Node types, which this package does not load.
 */
const devtools = () =>
  cdp() as unknown as { send(method: string, params: Record<string, unknown>): Promise<unknown> }

/** Every animation a script starts from now until `stop`, each paused as it starts. */
function watchAnimations(): { animations: Animation[]; stop: () => void } {
  const animations: Animation[] = []
  const original = Element.prototype.animate
  Element.prototype.animate = function (this: Element, keyframes, options) {
    const animation = original.call(this, keyframes, options)
    animation.pause()
    animations.push(animation)
    return animation
  }
  return { animations, stop: () => void (Element.prototype.animate = original) }
}

export interface CodeBlockLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

export function codeBlockLaw({ shell, adapter }: CodeBlockLaw): void {
  describe(`${shell} CodeBlock — what its copy says`, () => {
    beforeAll(installTestTheme)

    const written: string[] = []
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    beforeEach(() => {
      written.length = 0
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            written.push(text)
            return Promise.resolve()
          },
        },
      })
    })

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
      if (original === undefined) Reflect.deleteProperty(navigator, 'clipboard')
      else Object.defineProperty(navigator, 'clipboard', original)
    })

    /** Mounts the copyable entry and returns its polite region and its copy control. */
    async function mount(overrides: MountProps['overrides'] = {}) {
      const { root, unmount } = await adapter.mount('CodeBlock', { state: STATE, overrides })
      unmounts.push(unmount)
      const region = root.querySelector<HTMLElement>('[aria-live="polite"]')
      const control = root.querySelector<HTMLElement>('button')
      if (region === null) throw new Error('the CodeBlock drew no polite region')
      if (control === null) throw new Error('the CodeBlock drew no copy control')
      return { region, control }
    }

    /** Presses the control and waits for the region to say `expected`. */
    async function copy(
      { region, control }: Awaited<ReturnType<typeof mount>>,
      expected: string,
    ): Promise<void> {
      // The region is on the page, silent, before its first message, so the message is announced.
      expect(region.textContent?.trim()).toBe('')
      await userEvent.click(control)
      await vi.waitFor(() => expect(region.textContent?.trim()).toBe(expected), {
        timeout: 1500,
        interval: 25,
      })
      expect(written).toEqual([CODE])
    }

    it('says "Copied" after a copy by default', async () => {
      await copy(await mount(), 'Copied')
    })

    it('says the host’s words from copiedLabel after a copy', async () => {
      const block = await mount({ copiedLabel: 'Copié' })
      await copy(block, 'Copié')
      expect(block.region.textContent).not.toMatch(/Copied/)
    })
  })

  describe(`${shell} CodeBlock — the glyph swap`, () => {
    beforeAll(installTestTheme)

    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    beforeEach(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.resolve() },
      })
    })

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
      document.documentElement.removeAttribute('data-motion')
      if (original === undefined) Reflect.deleteProperty(navigator, 'clipboard')
      else Object.defineProperty(navigator, 'clipboard', original)
    })

    /**
     * Mounts the copyable entry, presses its copy control, and returns the glyph slot, the
     * control and the animations the press started in the slot, each paused as it started.
     */
    async function pressCopy() {
      const { root, unmount } = await adapter.mount('CodeBlock', { state: STATE })
      unmounts.push(unmount)
      const control = root.querySelector<HTMLElement>('button')
      const slot = control?.querySelector<HTMLElement>(':scope > span')
      if (!control || !slot) throw new Error('the CodeBlock drew no copy control with a glyph')
      expect(face(slot).getAttribute('data-icon')).toBe('copy')
      const started = watchAnimations()
      try {
        await userEvent.click(control)
        await vi.waitFor(() => expect(face(slot).getAttribute('data-icon')).toBe('confirm'), {
          timeout: 1500,
          interval: 25,
        })
        await frame()
      } finally {
        started.stop()
      }
      return {
        control,
        slot,
        running: started.animations.filter((animation) => slot.contains(targetOf(animation))),
      }
    }

    it('swaps the copy glyph for confirm, the old one leaving unread in the same cell', async () => {
      const { control, slot, running } = await pressCopy()
      const leaving = slot.querySelector<SVGElement>(':scope > [inert]')
      expect(leaving?.getAttribute('data-icon')).toBe('copy')
      expect(leaving?.getAttribute('aria-hidden')).toBe('true')
      expect(running.map(targetOf)).toEqual(expect.arrayContaining([leaving, face(slot)]))
      // Past half of the copy's time, both glyphs show, one over the other.
      const leave = running.find((animation) => targetOf(animation) === leaving)
      const exit = Number(leave?.effect?.getTiming().duration)
      for (const animation of running) animation.currentTime = exit * 0.75
      for (const glyph of [leaving as Element, face(slot)]) {
        expect(Number(getComputedStyle(glyph).opacity)).toBeGreaterThan(0)
        expect(Number(getComputedStyle(glyph).opacity)).toBeLessThan(1)
      }
      expect(leaving?.getBoundingClientRect().left).toBe(face(slot).getBoundingClientRect().left)
      expect(control.getAttribute('aria-label')).toBe('Copy')

      for (const animation of running) animation.finish()
      await vi.waitFor(() => expect(slot.querySelector('[inert]')).toBeNull())
      expect(slot.querySelectorAll('svg')).toHaveLength(1)
      expect(face(slot).getAttribute('data-icon')).toBe('confirm')
    })

    it('changes the glyph at once at `none`', async () => {
      document.documentElement.setAttribute('data-motion', 'none')
      const { slot, running } = await pressCopy()
      expect(running).toHaveLength(0)
      expect(slot.querySelectorAll('svg')).toHaveLength(1)
    })

    it.skipIf(NO_MEDIA_EMULATION)('fades without rising under reduced motion', async () => {
      await devtools().send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      })
      try {
        const { running } = await pressCopy()
        expect(running).toHaveLength(2)
        for (const animation of running) {
          for (const frame of (animation.effect as KeyframeEffect).getKeyframes()) {
            const translate = String(frame['translate'] ?? '0')
              .trim()
              .split(/\s+/)
            expect(Number.parseFloat(translate[1] ?? '0')).toBe(0)
          }
        }
      } finally {
        await devtools().send('Emulation.setEmulatedMedia', { features: [] })
      }
    })
  })

  describe(`${shell} CodeBlock — the code colours`, () => {
    beforeAll(installTestTheme)

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
    })

    /** Mounts an entry, the highlighted one unless named, and returns its `<code>`. */
    async function mountCode(
      overrides: MountProps['overrides'] = {},
      state = HIGHLIGHTED,
    ): Promise<HTMLElement> {
      const { root, unmount } = await adapter.mount('CodeBlock', { state, overrides })
      unmounts.push(unmount)
      const code = root.querySelector<HTMLElement>('code')
      if (code === null) throw new Error('the CodeBlock drew no <code>')
      return code
    }

    /** The colour a role resolves to where the code is drawn. */
    function roleColor(code: HTMLElement, role: string): string {
      const probe = document.createElement('span')
      probe.style.color = `var(${cssVarName(role)})`
      code.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    }

    it('draws each kind in the role the theme maps it to, and keeps the code as written', async () => {
      const code = await mountCode()
      await vi.waitFor(
        () => expect(code.querySelector('[data-token="keyword"]')).not.toBeNull(),
        GRAMMAR_WAIT,
      )
      expect(code.textContent).toBe(TYPESCRIPT)
      for (const kind of KINDS) {
        const runs = [...code.querySelectorAll<HTMLElement>(`[data-token="${kind}"]`)]
        expect(runs.length, `${kind} is drawn`).toBeGreaterThan(0)
        const expected = roleColor(code, CODE_COLORS[kind])
        for (const run of runs) expect(getComputedStyle(run).color, kind).toBe(expected)
      }
      // Text of no kind keeps the block's own colour.
      expect(getComputedStyle(code).color).toBe(roleColor(code, 'text.primary'))
    })

    it('draws a language it does not highlight in one colour', async () => {
      const code = await mountCode({ language: 'cobol' })
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(code.querySelector('[data-token]')).toBeNull()
      expect(code.textContent).toBe(TYPESCRIPT)
    })

    it('draws no colour without a language', async () => {
      const code = await mountCode({}, 'command')
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(code.querySelector('[data-token]')).toBeNull()
      expect(code.textContent).toBe('pnpm install\npnpm dev\npnpm proof')
    })
  })
}
