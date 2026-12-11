import { afterEach, describe, expect, it, vi } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted, Override } from './run'

/**
 * The law for a figure inserted whole into NumberInput (`design/components/number-input.md`, The
 * text): a figure written the way the field's locale writes it commits as its number, and a figure
 * written another locale's way is refused and reported as nothing, never as another number. A
 * contract statement carries no text, so the law mounts the member's fixture entry through the
 * shell's own adapter, with a spy in `onChange`, inserts the text as the browser's own editing
 * does (`document.execCommand('insertText')`), lets the field take it, and presses Enter, which
 * commits. The page is in the test browser's American English, except where the law sets the
 * browser's language once the field is drawn. `conformanceLaw` calls it for every generated shell, and the React shell's
 * law calls it beside its contract statements.
 *
 * A currency field writes its currency as its format's `currencyDisplay` says, and reads a
 * figure written with any of the currency's marks in its locale: its symbol, its narrow symbol,
 * its code and its name. The law takes the Canadian dollar, whose four marks differ in American
 * English ("CA$", "$", "CAD", "Canadian dollars"), so each is told from the others.
 */

const REST = 'rest md'
const CURRENCY = 'currency'

/** The values of `currencyDisplay`, each of which a field reads back (`number-input.md`). */
const DISPLAYS = ['symbol', 'narrowSymbol', 'code', 'name'] as const
type Display = (typeof DISPLAYS)[number]

const dollars = (currencyDisplay: Display) =>
  ({ style: 'currency', currency: 'CAD', currencyDisplay }) as const

/** `value` as a field with `display` writes it in American English. */
const written = (value: number, display: Display) =>
  new Intl.NumberFormat('en-US', dollars(display)).format(value)

/** Text with each space as a plain one: `Intl` writes a no-break space after a code. */
const spaced = (text: string) => text.replace(/\s/gu, ' ')

/** Resolves after `count` animation frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
}

export function numberPasteLaw(shell: string, adapter: MountAdapter): void {
  describe(`NumberInput takes a pasted figure, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The field, with a spy in `onChange`. */
    async function field() {
      const onChange = vi.fn()
      mounted = await adapter.mount('NumberInput', { state: REST, overrides: { onChange } })
      const input = mounted.root.querySelector('input:not([type="hidden"])') as HTMLInputElement
      return { onChange, input }
    }

    /** Inserts `text` whole, lets the field take it, then presses Enter, which commits. */
    async function insert(input: HTMLInputElement, text: string) {
      input.focus()
      // The text takes the place of the field's own, as a paste over a selected field does.
      input.select()
      document.execCommand('insertText', false, text)
      // The field takes the text in its own update; a commit in the same task would read what
      // the field held before.
      await frames(2)
      const shown = input.value
      await harness.keyboard('{Enter}')
      return shown
    }

    it('commits a figure written with its grouping and its fraction', async () => {
      const { onChange, input } = await field()
      const shown = await insert(input, '1,234.50')
      await vi.waitFor(() =>
        expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(1234.5),
      )
    })

    it('commits a figure written the way the browser’s language writes it', async () => {
      const own = Object.getOwnPropertyDescriptor(Navigator.prototype, 'language')
      if (own === undefined) throw new Error('the browser has no navigator.language')
      Object.defineProperty(navigator, 'language', { configurable: true, get: () => 'de-DE' })
      try {
        const { onChange, input } = await field()
        // The browser says its language changed once the field is drawn, which React Aria hears
        // only while a field that reads it is mounted.
        window.dispatchEvent(new Event('languagechange'))
        await frames(2)
        const shown = await insert(input, '1.234,50')
        await vi.waitFor(() =>
          expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(1234.5),
        )
      } finally {
        delete (navigator as { language?: string }).language
        window.dispatchEvent(new Event('languagechange'))
      }
    })

    for (const display of DISPLAYS) {
      /** The currency entry with a spy in `onChange`, written as `display` says. */
      async function currency() {
        const onChange = vi.fn()
        mounted = await adapter.mount('NumberInput', {
          state: CURRENCY,
          overrides: { onChange, format: dollars(display) },
        })
        const input = mounted.root.querySelector('input:not([type="hidden"])') as HTMLInputElement
        await vi.waitFor(() => expect(spaced(input.value)).toBe(spaced(written(29, display))))
        return { onChange, input }
      }

      it(`writes a currency’s ${display}, and commits a typed figure as the number`, async () => {
        const { onChange, input } = await currency()
        const shown = await insert(input, '1234')
        await vi.waitFor(() =>
          expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(1234),
        )
        await vi.waitFor(() => expect(spaced(input.value)).toBe(spaced(written(1234, display))))
      })

      it(`reads a figure written with any of the currency’s marks, where the field writes its ${display}`, async () => {
        const { onChange, input } = await currency()
        for (const [index, other] of DISPLAYS.entries()) {
          const value = 1001.5 + index
          const shown = await insert(input, written(value, other))
          await vi.waitFor(() =>
            expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(value),
          )
          await vi.waitFor(() => expect(spaced(input.value)).toBe(spaced(written(value, display))))
        }
      })
    }

    it('never reports a figure written another way as another number', async () => {
      const { onChange, input } = await field()
      const shown = await insert(input, '1.234,50')
      await frames(3)
      expect(onChange.mock.calls, `the field showed "${shown}"`).toEqual([])
    })
  })
}

/** A deal's value in whole US dollars: the format of the fixture's locale entries. */
const DEAL = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const

/** The fixture's entries that pass `locale`, each with its tag. */
const LOCALE_ENTRIES = [
  ['locale — en-US, the product’s own', 'en-US'],
  ['locale — de-DE', 'de-DE'],
  ['locale — en-IN', 'en-IN'],
] as const

/**
 * The law for a NumberInput's `locale` (`design/components/number-input.md`, The text): the field
 * writes its number in the locale it is given, and reads typed text in it, whatever the browser's
 * language. The expected text is what `Intl` writes for the same tag, so the law names its locale
 * in every test rather than reading the machine's. `conformanceLaw` calls it for every generated
 * shell, and the React shell's law calls it beside its contract statements.
 */
export function numberLocaleLaw(shell: string, adapter: MountAdapter): void {
  describe(`NumberInput writes and reads in its locale, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The entry's field, with a spy in `onChange` and the overrides given. */
    async function field(state: string, overrides: Record<string, Override> = {}) {
      const onChange = vi.fn()
      mounted = await adapter.mount('NumberInput', { state, overrides: { onChange, ...overrides } })
      const input = mounted.root.querySelector('input:not([type="hidden"])') as HTMLInputElement
      return { onChange, input }
    }

    /** Inserts `text` over the field's own and presses Enter, which commits. */
    async function commit(input: HTMLInputElement, text: string) {
      input.focus()
      input.select()
      document.execCommand('insertText', false, text)
      await frames(2)
      const shown = input.value
      await harness.keyboard('{Enter}')
      return shown
    }

    for (const [state, tag] of LOCALE_ENTRIES) {
      it(`writes the figure as ${tag} writes it`, async () => {
        const { input } = await field(state)
        const expected = new Intl.NumberFormat(tag, DEAL).format(184000)
        await vi.waitFor(() => expect(spaced(input.value)).toBe(spaced(expected)))
      })
    }

    it('reads a figure typed the way its locale writes it', async () => {
      const { onChange, input } = await field(REST, { locale: 'de-DE' })
      const shown = await commit(input, '1.234,50')
      await vi.waitFor(() =>
        expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(1234.5),
      )
      await vi.waitFor(() => expect(input.value).toBe('1.234,5'))
    })

    it('refuses a figure written another locale’s way', async () => {
      const { onChange, input } = await field(REST, { locale: 'de-DE' })
      const shown = await commit(input, '1,234.50')
      await frames(3)
      expect(onChange.mock.calls, `the field showed "${shown}"`).toEqual([])
    })

    it('writes and reads in its locale, not the browser’s language', async () => {
      const own = Object.getOwnPropertyDescriptor(Navigator.prototype, 'language')
      if (own === undefined) throw new Error('the browser has no navigator.language')
      Object.defineProperty(navigator, 'language', { configurable: true, get: () => 'en-IN' })
      try {
        const { onChange, input } = await field(LOCALE_ENTRIES[0][0])
        window.dispatchEvent(new Event('languagechange'))
        await frames(2)
        await vi.waitFor(() => expect(input.value).toBe('$184,000'))
        const shown = await commit(input, '$1,250,000')
        await vi.waitFor(() =>
          expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(1250000),
        )
        await vi.waitFor(() => expect(input.value).toBe('$1,250,000'))
      } finally {
        delete (navigator as { language?: string }).language
        window.dispatchEvent(new Event('languagechange'))
      }
    })
  })
}
