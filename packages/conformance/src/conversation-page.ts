import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for what ConversationPage keeps while its aside comes and goes
 * (`design/archetypes/conversation-page.md`, The aside's two arrangements),
 * which every web shell's ConversationPage test calls with a mount of its own.
 * A contract statement starts from a fixture entry and changes no prop, and
 * the grammar cannot state a width (`docs/conformance.md`). So the law mounts
 * the page in a host of a width it sets, and gives and takes away the aside
 * itself, as the application and the window around the page would.
 *
 * The thread and the composer are the application's, and what they hold is
 * theirs: a draft the application does not keep, the field that has focus, the
 * place the reader has scrolled to. The page keeps them by keeping the same
 * elements, so the law reads the elements as well as what they hold.
 */

/** What the law sets on the page and its host. */
export interface ConversationPageLawProps {
  /** The host's width in px. */
  width: number
  /** Whether the page has an aside. */
  aside: boolean
}

export interface ConversationPageLawMount {
  /** The props the page mounts with. */
  readonly props: ConversationPageLawProps
}

export interface MountedConversationPage {
  /** Sets props on the page and its host, as the application and the window would. */
  set(next: Partial<ConversationPageLawProps>): void | Promise<void>
}

export interface ConversationPageLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts, in a host `width` px wide and 480px high, one ConversationPage
   * titled `Chat`. Its `thread` is a `<div role="log" aria-label="Turns"
   * tabindex="0">` that scrolls (`block-size: 100%; overflow-y: auto`) and
   * holds one `<div>` 2000px high. Its `composer` is a `<textarea>` named
   * `Message` whose value the page's caller does not hold. While `aside`
   * holds, its `aside` is a `<p>` that reads `artifact` and its `asideLabel` is
   * `Artifact`; otherwise it has neither.
   */
  mount(options: ConversationPageLawMount): Promise<MountedConversationPage>
}

/** Above the page's breakpoint (48rem), and below it. */
const WIDE = 1000
const NARROW = 600

/** Where the law leaves the thread scrolled to. */
const SCROLLED = 300

const DRAFT = 'A question about'

const page = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('[data-member="conversation-page"]')
  if (element === null) throw new Error('the ConversationPage rendered nothing')
  return element
}

const field = (): HTMLTextAreaElement => {
  const element = page().querySelector<HTMLTextAreaElement>('textarea')
  if (element === null) throw new Error('the composer’s field is not drawn')
  return element
}

const log = (): HTMLElement => {
  const element = page().querySelector<HTMLElement>('[role="log"]')
  if (element === null) throw new Error('the thread is not drawn')
  return element
}

/** Two frames, in which a shell has drawn a change and run what follows it. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

export function conversationPageLaw({ shell, mount }: ConversationPageLaw): void {
  describe(`${shell} ConversationPage — what the thread and the composer keep while the aside comes and goes`, () => {
    beforeAll(installTestTheme)

    /** The page, drawn in the arrangement its props decide. */
    async function draw(props: Partial<ConversationPageLawProps> = {}) {
      const held: ConversationPageLawProps = { width: WIDE, aside: false, ...props }
      const mounted = await mount({ props: { ...held } })
      await arranged(held)
      return {
        async set(next: Partial<ConversationPageLawProps>) {
          Object.assign(held, next)
          await mounted.set(next)
          await arranged(held)
          await frames()
        },
      }
    }

    /** Waits until the page draws the arrangement its props decide. */
    async function arranged({ width, aside }: ConversationPageLawProps) {
      await vi.waitFor(() => {
        const expected = aside ? (width < 768 ? 'drawer' : 'split') : null
        expect(page().getAttribute('data-aside')).toBe(expected)
        expect(page().querySelector('[role="separator"]') !== null).toBe(expected === 'split')
      })
    }

    /** A draft typed into the composer, focus left in it, and the thread scrolled. */
    async function write(): Promise<{ input: HTMLTextAreaElement; thread: HTMLElement }> {
      const input = field()
      input.focus()
      await vi.waitFor(() => expect(document.activeElement).toBe(input))
      await userEvent.keyboard(DRAFT)
      await vi.waitFor(() => expect(input.value).toBe(DRAFT))
      const thread = log()
      thread.scrollTop = SCROLLED
      await vi.waitFor(() => expect(thread.scrollTop).toBe(SCROLLED))
      return { input, thread }
    }

    /** The same field with the same draft and focus, and the same thread at the same place. */
    function kept({ input, thread }: { input: HTMLTextAreaElement; thread: HTMLElement }) {
      expect(field()).toBe(input)
      expect(input.value).toBe(DRAFT)
      expect(document.activeElement).toBe(input)
      expect(log()).toBe(thread)
      expect(thread.scrollTop).toBe(SCROLLED)
    }

    it('keeps the draft, the focus and the thread’s place when the aside arrives beside the thread', async () => {
      const { set } = await draw()
      const written = await write()
      await set({ aside: true })
      kept(written)
    })

    it('keeps them when the aside leaves the split', async () => {
      const { set } = await draw({ aside: true })
      const written = await write()
      await set({ aside: false })
      kept(written)
    })

    it('keeps them when the aside arrives and leaves below the breakpoint', async () => {
      const { set } = await draw({ width: NARROW })
      const written = await write()
      await set({ aside: true })
      kept(written)
      await set({ aside: false })
      kept(written)
    })

    it('keeps them when the page crosses its breakpoint with an aside', async () => {
      const { set } = await draw({ aside: true })
      const written = await write()
      await set({ width: NARROW })
      kept(written)
      await set({ width: WIDE })
      kept(written)
    })
  })
}
