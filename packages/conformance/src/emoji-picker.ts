import { getAllByRole, getByRole, queryByRole } from '@testing-library/dom'
import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for what an EmojiPicker is and what a press and a key do to it
 * (`design/components/emoji-picker.md`), which every web shell's EmojiPicker
 * test calls with a mount of its own. A contract statement reads one part
 * from a fixture entry in a left-to-right document. This law reads what the
 * grammar cannot state: the two tab stops, the grid's rows and its ends, the
 * arrows in a right-to-left document, a category's tab showing its grid, a
 * report made once, and the words a caller passes.
 *
 * The law focuses an emoji from a script and reads `document.activeElement`,
 * because Tab passes over buttons in WebKit. It waits for each reading,
 * because a shell commits a change a moment after the event.
 */

/** The props the law mounts an EmojiPicker with, by their React names. */
export interface EmojiPickerLawProps {
  label: string
  onSelect?: (emoji: string) => void
  categories?: readonly { id: string; label: string; emojis: readonly string[] }[]
  messages?: {
    categories: string
    smileys: string
    people: string
    animals: string
    food: string
    travel: string
    activities: string
    objects: string
    symbols: string
  }
}

export interface EmojiPickerLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** Mounts one EmojiPicker with these props, and no other. A prop the law leaves out is not passed. */
  mount(props: EmojiPickerLawProps): Promise<unknown>
}

/** Eleven emoji in one group: a row of eight and a row of three. */
const ELEVEN = ['👍', '❤️', '😂', '🎉', '😮', '😢', '🙏', '👀', '🔥', '✅', '🚀'] as const

const SHORT = [{ id: 'quick', label: 'Frequently used', emojis: ELEVEN }]

const GERMAN = {
  categories: 'Emoji-Kategorien',
  smileys: 'Smileys und Emotionen',
  people: 'Menschen und Körper',
  animals: 'Tiere und Natur',
  food: 'Essen und Trinken',
  travel: 'Reisen und Orte',
  activities: 'Aktivitäten',
  objects: 'Objekte',
  symbols: 'Symbole und Flaggen',
}

/** The one EmojiPicker on the page. */
const root = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('[data-member="emoji-picker"]')
  if (element === null) throw new Error('the EmojiPicker rendered nothing')
  return element
}

const emojis = (): HTMLElement[] => [
  ...root().querySelectorAll<HTMLElement>('[data-emoji-picker-part="emoji"]'),
]

const emoji = (text: string): HTMLElement => {
  const found = emojis().find((element) => element.textContent?.trim() === text)
  if (found === undefined) throw new Error(`the grid shows no ${text}`)
  return found
}

const tabs = (): HTMLElement[] => getAllByRole(root(), 'tab')

const selectedTab = () =>
  tabs()
    .filter((tab) => tab.getAttribute('aria-selected') === 'true')
    .map((tab) => tab.getAttribute('aria-label'))

/** The elements in the picker a Tab key stops at. */
const stops = () =>
  [...root().querySelectorAll<HTMLElement>('button')].filter((button) => button.tabIndex === 0)

export function emojiPickerLaw({ shell, mount }: EmojiPickerLaw): void {
  describe(`${shell} EmojiPicker — what it is, and what a press and a key do`, () => {
    beforeAll(installTestTheme)

    afterEach(() => {
      document.documentElement.removeAttribute('dir')
    })

    async function picker(props: Partial<EmojiPickerLawProps> = {}) {
      const onSelect = vi.fn<(emoji: string) => void>()
      await mount({ label: 'Choose an emoji', onSelect, ...props })
      await vi.waitFor(() => expect(emojis().length).toBeGreaterThan(0))
      return onSelect
    }

    async function focus(element: HTMLElement) {
      element.focus()
      await vi.waitFor(() => expect(document.activeElement).toBe(element))
    }

    /* ---------------------------------------------------------------------- */
    /* What it is                                                             */
    /* ---------------------------------------------------------------------- */

    it('is a group named by its label, with a tab per category and a grid named by the category shown', async () => {
      await picker()
      expect(getByRole(document.body, 'group', { name: 'Choose an emoji' })).toBe(root())
      expect(getByRole(root(), 'tablist', { name: 'Emoji categories' })).toBeTruthy()
      expect(tabs().map((tab) => tab.getAttribute('aria-label'))).toEqual([
        'Smileys and emotion',
        'People and body',
        'Animals and nature',
        'Food and drink',
        'Travel and places',
        'Activities',
        'Objects',
        'Symbols and flags',
      ])
      expect(selectedTab()).toEqual(['Smileys and emotion'])
      expect(getByRole(root(), 'grid', { name: 'Smileys and emotion' })).toBeTruthy()
      // The panel the selected tab controls is named by that tab.
      expect(getByRole(root(), 'tabpanel', { name: 'Smileys and emotion' })).toBeTruthy()
      // The grid's rows hold eight emoji each, but the last.
      const rows = getAllByRole(root(), 'row')
      for (const row of rows.slice(0, -1)) expect(getAllByRole(row, 'gridcell')).toHaveLength(8)
      // Two tab stops: the selected tab and one emoji, the first.
      expect(stops()).toEqual([tabs()[0], emojis()[0]])
    })

    it('shows one group of a caller’s own as a grid alone, with no row of categories', async () => {
      await picker({ categories: SHORT })
      expect(queryByRole(root(), 'tablist')).toBeNull()
      expect(queryByRole(root(), 'tabpanel')).toBeNull()
      expect(getByRole(root(), 'grid', { name: 'Frequently used' })).toBeTruthy()
      expect(emojis().map((element) => element.textContent?.trim())).toEqual([...ELEVEN])
      expect(
        getAllByRole(root(), 'row').map((row) => getAllByRole(row, 'gridcell').length),
      ).toEqual([8, 3])
    })

    it('renders nothing when no group holds an emoji', async () => {
      await mount({
        label: 'Choose an emoji',
        categories: [{ id: 'none', label: 'None', emojis: [] }],
      })
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(document.querySelector('[data-member="emoji-picker"]')).toBeNull()
    })

    it('writes the category names a caller passes', async () => {
      await picker({ messages: GERMAN })
      expect(getByRole(root(), 'tablist', { name: 'Emoji-Kategorien' })).toBeTruthy()
      expect(selectedTab()).toEqual(['Smileys und Emotionen'])
      expect(getByRole(root(), 'grid', { name: 'Smileys und Emotionen' })).toBeTruthy()
    })

    /* ---------------------------------------------------------------------- */
    /* A press                                                                */
    /* ---------------------------------------------------------------------- */

    it('reports the pressed emoji once, and makes it the grid’s tab stop', async () => {
      const onSelect = await picker({ categories: SHORT })
      await userEvent.click(emoji('🎉'))
      await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
      expect(onSelect).toHaveBeenCalledWith('🎉')
      await vi.waitFor(() => expect(stops()).toEqual([emoji('🎉')]))
    })

    it('reports the emoji focused with Enter and with Space', async () => {
      const onSelect = await picker({ categories: SHORT })
      await focus(emoji('🔥'))
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
      await userEvent.keyboard(' ')
      await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(2))
      expect(onSelect.mock.calls).toEqual([['🔥'], ['🔥']])
    })

    it('shows a category’s grid when its tab is pressed', async () => {
      await picker()
      const food = getByRole(root(), 'tab', { name: 'Food and drink' })
      await userEvent.click(food)
      await vi.waitFor(() => expect(selectedTab()).toEqual(['Food and drink']))
      expect(getByRole(root(), 'grid', { name: 'Food and drink' })).toBeTruthy()
      expect(emojis()[0]?.textContent?.trim()).toBe('🍇')
      expect(stops()).toEqual([food, emojis()[0]])
    })

    /* ---------------------------------------------------------------------- */
    /* The keys                                                               */
    /* ---------------------------------------------------------------------- */

    it('moves through the grid with the arrows, Home and End, and stops at each end', async () => {
      const onSelect = await picker({ categories: SHORT })
      await focus(emoji('👍'))

      // Each key and the emoji it leaves focused. The grid is a row of eight and a row of three.
      const steps: [string, string][] = [
        ['ArrowRight', '❤️'],
        ['End', '👀'],
        ['ArrowRight', '🔥'],
        ['Home', '🔥'],
        ['ArrowUp', '👍'],
        ['ArrowUp', '👍'],
        ['ArrowDown', '🔥'],
        ['ArrowLeft', '👀'],
        // Nothing lies below the eighth emoji, so Down goes to the last.
        ['ArrowDown', '🚀'],
        ['ArrowRight', '🚀'],
        ['ArrowDown', '🚀'],
        ['{Control>}{Home}{/Control}', '👍'],
        ['ArrowLeft', '👍'],
        ['{Control>}{End}{/Control}', '🚀'],
      ]
      for (const [key, at] of steps) {
        await userEvent.keyboard(key.startsWith('{') ? key : `{${key}}`)
        await vi.waitFor(() => expect(document.activeElement).toBe(emoji(at)))
      }
      // The emoji focused last is the grid's one tab stop, and no key chose anything.
      expect(stops()).toEqual([emoji('🚀')])
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('moves on with the arrow that points left in a right-to-left document', async () => {
      document.documentElement.setAttribute('dir', 'rtl')
      await picker({ categories: SHORT })
      const [first, second] = emojis() as [HTMLElement, HTMLElement]
      expect(first.getBoundingClientRect().left).toBeGreaterThan(
        second.getBoundingClientRect().left,
      )
      await focus(emoji('👍'))
      await userEvent.keyboard('{ArrowLeft}')
      await vi.waitFor(() => expect(document.activeElement).toBe(emoji('❤️')))
      await userEvent.keyboard('{ArrowRight}')
      await vi.waitFor(() => expect(document.activeElement).toBe(emoji('👍')))
      // Down does not depend on the direction.
      await userEvent.keyboard('{ArrowDown}')
      await vi.waitFor(() => expect(document.activeElement).toBe(emoji('🔥')))
    })

    it('moves between categories with the arrows on the tabs, showing each, and wraps', async () => {
      await picker()
      await focus(tabs()[0] as HTMLElement)
      const steps: [string, string][] = [
        ['ArrowRight', 'People and body'],
        ['End', 'Symbols and flags'],
        ['ArrowRight', 'Smileys and emotion'],
        ['ArrowLeft', 'Symbols and flags'],
        ['Home', 'Smileys and emotion'],
      ]
      for (const [key, name] of steps) {
        await userEvent.keyboard(`{${key}}`)
        await vi.waitFor(() => {
          expect(document.activeElement).toBe(getByRole(root(), 'tab', { name }))
          expect(selectedTab()).toEqual([name])
          expect(getByRole(root(), 'grid', { name })).toBeTruthy()
        })
      }
    })

    it('wraps the tabs the other way in a right-to-left document', async () => {
      document.documentElement.setAttribute('dir', 'rtl')
      await picker()
      await focus(tabs()[0] as HTMLElement)
      await userEvent.keyboard('{ArrowLeft}')
      await vi.waitFor(() => expect(selectedTab()).toEqual(['People and body']))
      await userEvent.keyboard('{ArrowRight}')
      await vi.waitFor(() => expect(selectedTab()).toEqual(['Smileys and emotion']))
      await userEvent.keyboard('{ArrowRight}')
      await vi.waitFor(() => expect(selectedTab()).toEqual(['Symbols and flags']))
    })
  })
}
