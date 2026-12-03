import { getByRole } from '@testing-library/dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for where focus goes when the step of a FormPage's flow changes
 * (`design/archetypes/form-page.md`, A flow of steps), which every web shell's
 * FormPage test calls with a mount of its own. A contract statement starts
 * from one states entry and cannot change the page's props, so it cannot say a
 * step change. This law mounts a flow, sets its step as the application's
 * state does, and reads where focus is once the new step is drawn.
 *
 * The flow is the one `FORM_PAGE_STEPS` describes. The law presses nothing:
 * it focuses a Button from a script, because Tab passes over buttons in
 * WebKit, and sets the step itself.
 */

/** The steps, in order. Each step's Card is titled with its label. */
export const FORM_PAGE_STEPS = ['Collection', 'First file', 'Served URL'] as const

/** The props the law mounts the flow with, and may set again after it mounts. */
export interface FormPageStepsProps {
  /** The current step, an index of `FORM_PAGE_STEPS`. */
  step: number
  /** FormPage's `stepFocus`. Left out, it is not passed. */
  stepFocus?: 'heading' | 'none'
  /** Whether the step's field shows the error "Name the file" and its Stepper step is `error`. */
  invalid?: boolean
}

export interface MountedFormPageSteps {
  /** Sets props on the flow, as the application's state would. */
  set(next: Partial<FormPageStepsProps>): void | Promise<void>
}

export interface FormPageStepsLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one FormPage titled "Set up Northwind", with `stepFocus` when the props give it.
   * Its children are a Stepper of `FORM_PAGE_STEPS`, each `{ label }` with `error: true` on
   * the current step while `invalid`, at `activeIndex` `step`; then one Card titled with the
   * current step's label, holding a FormField labelled "Name" around an Input, with the error
   * "Name the file" while `invalid`. Its actions are two Buttons without handlers, "Back" and
   * "Continue". It has no `onSubmit`.
   */
  mount(props: FormPageStepsProps): Promise<MountedFormPageSteps>
}

/** Resolves after `count` animation frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
}

/** The one FormPage on the page. */
const page = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('[data-member="form-page"]')
  if (element === null) throw new Error('no FormPage rendered')
  return element
}

const button = (name: string): HTMLElement => getByRole(page(), 'button', { name })

const heading = (name: string): HTMLElement => getByRole(page(), 'heading', { name })

/** Waits until the step's Card is drawn, then for the frames the page waits before it moves focus. */
async function drawn(step: number): Promise<void> {
  await vi.waitFor(() => heading(FORM_PAGE_STEPS[step] as string))
  await frames(3)
}

export function formPageStepsLaw(law: FormPageStepsLaw): void {
  describe(`${law.shell} FormPage — focus when the step changes`, () => {
    const made: HTMLElement[] = []

    beforeAll(installTestTheme)

    afterEach(() => {
      for (const element of made.splice(0)) element.remove()
    })

    it('moves focus to the new step’s heading when the flow moves on', async () => {
      const flow = await law.mount({ step: 0 })
      await drawn(0)
      button('Continue').focus()
      await flow.set({ step: 1 })
      await vi.waitFor(() => expect(document.activeElement).toBe(heading('First file')))
      expect(document.activeElement?.getAttribute('tabindex')).toBe('-1')
    })

    it('moves focus to the new step’s heading when the flow goes back', async () => {
      const flow = await law.mount({ step: 2 })
      await drawn(2)
      button('Back').focus()
      await flow.set({ step: 1 })
      await vi.waitFor(() => expect(document.activeElement).toBe(heading('First file')))
    })

    it('moves no focus when the page is first drawn', async () => {
      ;(document.activeElement as HTMLElement | null)?.blur()
      await law.mount({ step: 1 })
      await drawn(1)
      expect(document.activeElement).toBe(document.body)
    })

    it('moves no focus when the page changes and the step does not', async () => {
      const flow = await law.mount({ step: 1 })
      await drawn(1)
      const continuing = button('Continue')
      continuing.focus()
      await flow.set({ invalid: true })
      await vi.waitFor(() => expect(page().textContent).toContain('Name the file'))
      await frames(3)
      expect(document.activeElement).toBe(continuing)
    })

    it('leaves focus where it is with `stepFocus="none"`', async () => {
      const flow = await law.mount({ step: 0, stepFocus: 'none' })
      await drawn(0)
      const continuing = button('Continue')
      continuing.focus()
      await flow.set({ step: 1 })
      await drawn(1)
      expect(document.activeElement).toBe(continuing)
    })

    it('leaves focus that is outside the page', async () => {
      const outside = document.createElement('button')
      outside.textContent = 'Elsewhere'
      document.body.append(outside)
      made.push(outside)
      const flow = await law.mount({ step: 0 })
      await drawn(0)
      outside.focus()
      await flow.set({ step: 1 })
      await drawn(1)
      expect(document.activeElement).toBe(outside)
    })
  })
}
