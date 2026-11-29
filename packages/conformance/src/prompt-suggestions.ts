import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for PromptInput's suggested prompts (`design/components/prompt-input.md`, Suggested
 * prompts), which every web shell's PromptInput test calls with a mount of its own, and the
 * React member's test too. A press writes the prompt into the field as one change, moves focus
 * there with the caret after the last word, and sends nothing. The row is offered only while the
 * field is empty, is a group with its name at every width, scrolls sideways inside itself when
 * its Buttons do not fit, and never makes the page scroll sideways.
 */

/** What the law sets on the composer after it mounts. */
export interface SuggestedPromptsLawProps {
  suggestedPrompts: string[] | undefined
  streaming: boolean
  disabled: boolean
  /** The row's name. `undefined` keeps the default. */
  name: string | undefined
  /** The prompt, while the application holds it. `undefined` hands it to the composer. */
  value: string | undefined
}

export interface SuggestedPromptsLawMount {
  /** The props the composer mounts with. */
  readonly props: SuggestedPromptsLawProps
  readonly onChange: (value: string) => void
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
   * Mounts a PromptInput labelled `Message` with the props and handlers given. `name`, when set,
   * is passed as `messages.suggestedPrompts`, with the other messages left to their defaults
   * where the shell allows it, and else given in English.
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
  value: undefined,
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
      handlers: { onChange?: (value: string) => void; onSubmit?: (value: string) => void } = {},
    ): Promise<MountedSuggestedPrompts> {
      const mounted = await mount({
        props: { ...BASE, ...props },
        onChange: handlers.onChange ?? vi.fn(),
        onSubmit: handlers.onSubmit ?? vi.fn(),
      })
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

    it('fills the field with one press, focuses it with the caret at the end, and sends nothing', async () => {
      const onChange = vi.fn()
      const onSubmit = vi.fn()
      await start({}, { onChange, onSubmit })
      await userEvent.click(buttons()[1] as HTMLButtonElement)
      const prompt = PROMPTS[1] as string
      await vi.waitFor(() => expect(field().value).toBe(prompt))
      await vi.waitFor(() => expect(document.activeElement).toBe(field()))
      await vi.waitFor(() => expect(field().selectionStart).toBe(prompt.length))
      expect(field().selectionEnd).toBe(prompt.length)
      expect(onChange.mock.calls).toEqual([[prompt]])
      expect(onSubmit).not.toHaveBeenCalled()
      // A prompt in the field is words in the field, so the row has left.
      await vi.waitFor(() => expect(row()).toBeNull())
    })

    it('reports one change, the whole prompt, to an application that holds the value', async () => {
      const onChange = vi.fn()
      const mounted = await start({ value: '' }, { onChange })
      await userEvent.click(buttons()[0] as HTMLButtonElement)
      const prompt = PROMPTS[0] as string
      await vi.waitFor(() => expect(onChange.mock.calls).toEqual([[prompt]]))
      await mounted.set({ value: prompt })
      await vi.waitFor(() => expect(field().value).toBe(prompt))
      await vi.waitFor(() => expect(row()).toBeNull())
      expect(document.activeElement).toBe(field())
    })

    it('is offered only while the field is empty, so a press never writes over the reader’s words', async () => {
      await start()
      await userEvent.click(field())
      await userEvent.keyboard('A draft')
      await vi.waitFor(() => expect(row()).toBeNull())
      await userEvent.clear(field())
      await vi.waitFor(() => expect(row()).not.toBeNull())
      expect(buttons()).toHaveLength(PROMPTS.length)
    })

    it('is disabled while a reply streams and while the composer is disabled', async () => {
      const onChange = vi.fn()
      const onSubmit = vi.fn()
      const mounted = await start({ streaming: true }, { onChange, onSubmit })
      await frames()
      expect(buttons().every((button) => button.disabled)).toBe(true)
      await mounted.set({ streaming: false, disabled: true })
      await frames()
      expect(buttons().every((button) => button.disabled)).toBe(true)
      await mounted.set({ disabled: false })
      await frames()
      expect(buttons().some((button) => button.disabled)).toBe(false)
      expect(onChange).not.toHaveBeenCalled()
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
