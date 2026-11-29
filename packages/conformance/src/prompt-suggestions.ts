import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for PromptInput's suggested prompts (`design/components/prompt-input.md`, Suggested
 * prompts), which every web shell's PromptInput test calls with a mount of its own, and the
 * React member's test too. A press sends the prompt through `onSubmit` and leaves the field's
 * text. The row is a group with its name at every width, scrolls sideways inside itself when its
 * Buttons do not fit, and never makes the page scroll sideways.
 */

/** What the law sets on the composer after it mounts. */
export interface SuggestedPromptsLawProps {
  suggestedPrompts: string[] | undefined
  streaming: boolean
  disabled: boolean
  /** The row's name. `undefined` keeps the default. */
  name: string | undefined
}

export interface SuggestedPromptsLawMount {
  /** The props the composer mounts with. */
  readonly props: SuggestedPromptsLawProps
  readonly onSubmit: (value: string) => void
}

export interface MountedSuggestedPrompts {
  /** Sets props on the composer, as its parent's state would. */
  set(next: Partial<SuggestedPromptsLawProps>): void | Promise<void>
}

export interface SuggestedPromptsLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts an uncontrolled PromptInput labelled `Message` with the props and handler given.
   * `name`, when set, is passed as `messages.suggestedPrompts`, with the other messages left to
   * their defaults where the shell allows it, and else given in English.
   */
  mount(options: SuggestedPromptsLawMount): Promise<MountedSuggestedPrompts>
}

const PROMPTS = [
  'Summarize this conversation',
  'Draft a reply to the last message',
  'List the open questions',
]

const BASE: SuggestedPromptsLawProps = {
  suggestedPrompts: PROMPTS,
  streaming: false,
  disabled: false,
  name: undefined,
}

const root = () =>
  document.querySelector<HTMLElement>('[data-member="prompt-input"]') as HTMLElement

const field = () => root().querySelector('textarea') as HTMLTextAreaElement

const row = () => root().querySelector<HTMLElement>('[data-prompt-part="prompts"]')

const buttons = () => [...(row()?.querySelectorAll<HTMLButtonElement>('button') ?? [])]

/** Two frames, in which a shell that commits after an event has committed. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

/** The group a test finds by its role and name. */
function group(name: string): HTMLElement | null {
  return (
    [...document.querySelectorAll<HTMLElement>('[role="group"]')].find(
      (element) => element.getAttribute('aria-label') === name,
    ) ?? null
  )
}

export function suggestedPromptsLaw({ shell, mount }: SuggestedPromptsLaw): void {
  describe(`${shell} PromptInput — suggested prompts`, () => {
    beforeAll(installTestTheme)

    afterEach(async () => {
      await page.viewport(1280, 800)
    })

    /** Mounts the composer and waits until the shell has drawn it. */
    async function start(
      props: Partial<SuggestedPromptsLawProps> = {},
      onSubmit = vi.fn(),
    ): Promise<MountedSuggestedPrompts> {
      const mounted = await mount({ props: { ...BASE, ...props }, onSubmit })
      await vi.waitFor(() =>
        expect(document.querySelector('[data-member="prompt-input"] textarea')).not.toBeNull(),
      )
      return mounted
    }

    it('is a group named by its default words at a desktop width and at a phone width', async () => {
      await start()
      await frames()
      expect(group('Suggested prompts')).toBe(row())
      expect(buttons().map((button) => button.textContent?.trim())).toEqual(PROMPTS)

      await page.viewport(375, 800)
      await frames()
      expect(group('Suggested prompts')).toBe(row())
    })

    it('takes its name from the messages', async () => {
      await start({ name: 'Propositions' })
      await frames()
      expect(group('Propositions')).toBe(row())
    })

    it('sends a prompt with one press and keeps the text in the field', async () => {
      const onSubmit = vi.fn()
      await start({}, onSubmit)
      await userEvent.click(field())
      await userEvent.keyboard('A draft')
      await frames()
      await userEvent.click(buttons()[1] as HTMLButtonElement)
      await frames()
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit).toHaveBeenCalledWith(PROMPTS[1])
      expect(field().value).toBe('A draft')
    })

    it('is disabled while a reply streams and while the composer is disabled', async () => {
      const onSubmit = vi.fn()
      const mounted = await start({ streaming: true }, onSubmit)
      await frames()
      expect(buttons().every((button) => button.disabled)).toBe(true)
      await mounted.set({ streaming: false, disabled: true })
      await frames()
      expect(buttons().every((button) => button.disabled)).toBe(true)
      await mounted.set({ disabled: false })
      await frames()
      expect(buttons().some((button) => button.disabled)).toBe(false)
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('scrolls sideways inside itself at a phone width, with every label whole', async () => {
      await page.viewport(375, 800)
      await start()
      await frames()
      const element = row() as HTMLElement
      expect(element.scrollWidth).toBeGreaterThan(element.clientWidth)
      const document_ = element.ownerDocument.documentElement
      expect(document_.scrollWidth).toBeLessThanOrEqual(document_.clientWidth)
      for (const button of buttons()) {
        const label = [...button.querySelectorAll<HTMLElement>('*')].find(
          (part) => part.textContent?.trim() === button.textContent?.trim(),
        )
        const box = label ?? button
        expect(box.scrollWidth, button.textContent ?? '').toBeLessThanOrEqual(box.clientWidth)
      }
    })

    it('draws no row for an empty list', async () => {
      await start({ suggestedPrompts: [] })
      await frames()
      expect(row()).toBeNull()
      expect(group('Suggested prompts')).toBeNull()
    })
  })
}
