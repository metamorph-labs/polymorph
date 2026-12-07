import { getAllByRole, getByRole, queryAllByRole, queryByRole } from '@testing-library/dom'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for what a Reactions row is, what a press on a pill and a choice
 * in its picker report, and how a pressed pill draws
 * (`design/components/reactions.md`), which every web shell's Reactions test
 * calls with a mount of its own. A contract statement reads one part from a
 * fixture entry. This law reads what the grammar cannot state: the sentences
 * that name the pills, a report made once, a choice that reports nothing
 * because the person already reacted with it, pressed drawn by more than a
 * colour, and the numerals' width.
 *
 * The row keeps no counts, so a press reports the emoji and the row draws
 * what the caller gives it. The law waits for each reading, because a shell
 * commits a change a moment after the event, and an overlay restores focus a
 * moment after it closes.
 */

/** One reaction, by its React shape. */
export interface ReactionsLawReaction {
  emoji: string
  count: number
  reacted?: boolean
  names?: readonly string[]
}

/** The props the law mounts a Reactions with, by their React names. */
export interface ReactionsLawProps {
  label: string
  reactions: readonly ReactionsLawReaction[]
  onToggle?: (emoji: string) => void
  disabled?: boolean
}

export interface ReactionsLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one Reactions with these props, and no other. A prop the law leaves out is not
   * passed: without `onToggle` the caller handles no toggle, so the row is shown.
   */
  mount(props: ReactionsLawProps): Promise<unknown>
}

const MESSAGE: readonly ReactionsLawReaction[] = [
  { emoji: '👍', count: 3, reacted: true },
  { emoji: '🎉', count: 1 },
  { emoji: '👀', count: 12 },
]

/** The one Reactions on the page. */
const root = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('[data-member="reactions"]')
  if (element === null) throw new Error('the Reactions rendered nothing')
  return element
}

const pills = (): HTMLElement[] => [
  ...root().querySelectorAll<HTMLElement>('[data-reactions-part="pill"]'),
]

const pill = (emoji: string): HTMLElement => {
  const found = pills().find((element) => element.textContent?.includes(emoji))
  if (found === undefined) throw new Error(`the row shows no ${emoji}`)
  return found
}

const add = () => getByRole(root(), 'button', { name: 'Add reaction' })

/** The picker the add button opens, wherever its panel is portalled. */
const picker = () => document.querySelector<HTMLElement>('[data-member="emoji-picker"]')

const choice = (emoji: string): HTMLElement => {
  const found = [
    ...(picker()?.querySelectorAll<HTMLElement>('[data-emoji-picker-part="emoji"]') ?? []),
  ].find((element) => element.textContent?.trim() === emoji)
  if (found === undefined) throw new Error(`the picker shows no ${emoji}`)
  return found
}

export function reactionsLaw({ shell, mount }: ReactionsLaw): void {
  describe(`${shell} Reactions — what it is, what a press and a choice report, and how it draws`, () => {
    beforeAll(installTestTheme)

    async function row(props: Partial<ReactionsLawProps> = {}) {
      const onToggle = vi.fn<(emoji: string) => void>()
      await mount({ label: 'Reactions', reactions: MESSAGE, onToggle, ...props })
      await vi.waitFor(() => expect(pills()).toHaveLength(props.reactions?.length ?? 3))
      return onToggle
    }

    async function opened() {
      await userEvent.click(add())
      await vi.waitFor(() => expect(picker()).not.toBeNull())
      await vi.waitFor(() => expect(picker()?.contains(document.activeElement)).toBe(true))
    }

    /* ---------------------------------------------------------------------- */
    /* What it is                                                             */
    /* ---------------------------------------------------------------------- */

    it('is a group named by its label, with a toggle per reaction named by a sentence', async () => {
      await row()
      expect(getByRole(document.body, 'group', { name: 'Reactions' })).toBe(root())
      expect(
        pills().map((element) => [
          element.getAttribute('role') ?? element.tagName.toLowerCase(),
          element.getAttribute('aria-label'),
          element.getAttribute('aria-pressed'),
        ]),
      ).toEqual([
        ['button', '3 people reacted with 👍, including you', 'true'],
        ['button', '1 person reacted with 🎉', 'false'],
        ['button', '12 people reacted with 👀', 'false'],
      ])
      // The count a pill shows is the one its sentence says.
      expect(pills().map((element) => element.textContent?.replace(/\s/g, ''))).toEqual([
        '👍3',
        '🎉1',
        '👀12',
      ])
      expect(add().getAttribute('aria-haspopup')).toBe('dialog')
    })

    it('draws a pressed pill with an edge of its own, not by its colour alone', async () => {
      await row()
      const pressed = getComputedStyle(pill('👍'))
      const plain = getComputedStyle(pill('🎉'))
      expect(pressed.borderTopWidth).toBe(plain.borderTopWidth)
      expect(pressed.borderTopColor).not.toBe(plain.borderTopColor)
      expect(pressed.borderTopColor).not.toBe(pressed.backgroundColor)
      expect(pressed.borderTopColor).not.toBe('rgba(0, 0, 0, 0)')
      expect(plain.borderTopColor).toBe('rgba(0, 0, 0, 0)')
    })

    it('draws its counts in figures of one width, so a count that grows does not shift the row', async () => {
      await row()
      for (const element of pills()) {
        const count = element.lastElementChild as HTMLElement
        expect(getComputedStyle(count).fontVariantNumeric).toContain('tabular-nums')
      }
    })

    it('wraps onto a second line rather than overflowing a narrow container', async () => {
      const many = ['👍', '❤️', '😂', '🎉', '😮', '😢', '🙏', '👀', '🔥', '✅', '🚀', '💯'].map(
        (emoji, index) => ({ emoji, count: index + 1 }),
      )
      await row({ reactions: many })
      // The mount's own element at the end of the body: a shell's host element between it and the
      // row may draw no box.
      let container = root()
      while (container.parentElement !== null && container.parentElement !== document.body) {
        container = container.parentElement
      }
      container.style.inlineSize = '240px'
      await vi.waitFor(() => {
        const tops = new Set(pills().map((element) => element.getBoundingClientRect().top))
        expect(tops.size).toBeGreaterThan(1)
      })
      expect(root().scrollWidth).toBeLessThanOrEqual(root().clientWidth)
    })

    /* ---------------------------------------------------------------------- */
    /* A press                                                                */
    /* ---------------------------------------------------------------------- */

    it('reports the pressed pill’s emoji once, whether the person reacted with it or not', async () => {
      const onToggle = await row()
      await userEvent.click(pill('🎉'))
      await vi.waitFor(() => expect(onToggle).toHaveBeenCalledTimes(1))
      await userEvent.click(pill('👍'))
      await vi.waitFor(() => expect(onToggle).toHaveBeenCalledTimes(2))
      expect(onToggle.mock.calls).toEqual([['🎉'], ['👍']])
    })

    it('reports a pill with Enter and with Space', async () => {
      const onToggle = await row()
      pill('👀').focus()
      await vi.waitFor(() => expect(document.activeElement).toBe(pill('👀')))
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(onToggle).toHaveBeenCalledTimes(1))
      await userEvent.keyboard(' ')
      await vi.waitFor(() => expect(onToggle).toHaveBeenCalledTimes(2))
      expect(onToggle.mock.calls).toEqual([['👀'], ['👀']])
    })

    /* ---------------------------------------------------------------------- */
    /* The picker                                                             */
    /* ---------------------------------------------------------------------- */

    it('opens a picker from the add button, and reports the emoji chosen in it once', async () => {
      const onToggle = await row()
      await opened()
      expect(
        getByRole(picker() as HTMLElement, 'tablist', { name: 'Emoji categories' }),
      ).toBeTruthy()
      await userEvent.click(choice('😀'))
      await vi.waitFor(() => expect(onToggle).toHaveBeenCalledTimes(1))
      expect(onToggle).toHaveBeenCalledWith('😀')
      // The picker closes on a choice, and focus goes back to the add button.
      await vi.waitFor(() => expect(picker()).toBeNull())
      await vi.waitFor(() => expect(document.activeElement).toBe(add()))
    })

    it('reports nothing for a choice the person already reacted with, so the picker never removes one', async () => {
      const onToggle = await row({
        reactions: [{ emoji: '😀', count: 2, reacted: true }],
      })
      await opened()
      await userEvent.click(choice('😀'))
      await vi.waitFor(() => expect(picker()).toBeNull())
      // A beat for a report that should not come.
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(onToggle).not.toHaveBeenCalled()
    })

    it('closes the picker on Escape and gives focus back to the add button', async () => {
      const onToggle = await row()
      await opened()
      await userEvent.keyboard('{Escape}')
      await vi.waitFor(() => expect(picker()).toBeNull())
      await vi.waitFor(() => expect(document.activeElement).toBe(add()))
      expect(onToggle).not.toHaveBeenCalled()
    })

    it('shows the add button alone when nobody has reacted yet', async () => {
      await row({ reactions: [] })
      expect(pills()).toEqual([])
      expect(getAllByRole(root(), 'button')).toEqual([add()])
    })

    /* ---------------------------------------------------------------------- */
    /* Shown and disabled                                                     */
    /* ---------------------------------------------------------------------- */

    it('shows each reaction as an image named by its sentence when the caller handles no toggle', async () => {
      await mount({ label: 'Reactions', reactions: MESSAGE })
      await vi.waitFor(() => expect(pills()).toHaveLength(3))
      expect(
        getAllByRole(root(), 'img').map((element) => element.getAttribute('aria-label')),
      ).toEqual([
        '3 people reacted with 👍, including you',
        '1 person reacted with 🎉',
        '12 people reacted with 👀',
      ])
      expect(queryAllByRole(root(), 'button')).toEqual([])
      expect(root().querySelector('[tabindex]')).toBeNull()
    })

    it('renders nothing when it is shown and holds no reaction', async () => {
      await mount({ label: 'Reactions', reactions: [] })
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(document.querySelector('[data-member="reactions"]')).toBeNull()
    })

    it('disables every pill and the add button when disabled', async () => {
      // Read from the attributes: a disabled button takes no click.
      await row({ disabled: true })
      expect(root().getAttribute('data-disabled')).toBe('')
      for (const element of getAllByRole(root(), 'button')) {
        expect(element).toHaveProperty('disabled', true)
      }
      expect(queryByRole(root(), 'img')).toBeNull()
    })
  })
}
