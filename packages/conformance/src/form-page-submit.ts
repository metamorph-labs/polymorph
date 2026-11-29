import { afterEach, describe, expect, it, vi } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for a submit FormPage's handler refuses (`design/archetypes/form-page.md`, A11y): a
 * handler that marks a field invalid has refused the submit, and once the page is drawn with the
 * error the first invalid field takes focus, unless the handler moved focus itself. A contract
 * statement cannot state a handler's work, so the law mounts the fixture entry whose page is a
 * real form through the shell's own adapter, with a handler that marks the field invalid as
 * FormField does, `aria-invalid="true"` on the control, and presses Enter in the field.
 * `conformanceLaw` calls it for every generated shell, and the React shell's law calls it beside
 * its contract statements.
 */

const FORM = 'a real form — Enter submits from any field'

/** Resolves after `count` animation frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
}

export function formPageSubmitLaw(shell: string, adapter: MountAdapter): void {
  describe(`FormPage focuses the field a refused submit marked, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null
    const made: HTMLElement[] = []

    afterEach(() => {
      mounted?.unmount()
      mounted = null
      for (const element of made.splice(0)) element.remove()
    })

    /** The page, with a handler that does `refuse` with the field when the page submits. */
    async function page(refuse: (field: HTMLInputElement) => void) {
      let field: HTMLInputElement | null = null
      const onSubmit = vi.fn(() => {
        if (field !== null) refuse(field)
      })
      const shown = await adapter.mount('FormPage', { state: FORM, overrides: { onSubmit } })
      mounted = shown
      field = shown.root.querySelector('input:not([type="hidden"])')
      expect(field, 'the form has a field').not.toBeNull()
      const submit = [...shown.root.querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => button.type === 'submit',
      ) as HTMLButtonElement
      return { field: field as HTMLInputElement, submit, onSubmit }
    }

    it('leaves focus where a handler that refused the submit moved it', async () => {
      const button = document.createElement('button')
      button.textContent = 'Elsewhere'
      document.body.append(button)
      made.push(button)
      const { field, onSubmit } = await page((input) => {
        input.setAttribute('aria-invalid', 'true')
        button.focus()
      })
      field.focus()
      await harness.keyboard('{Enter}')
      expect(onSubmit).toHaveBeenCalledTimes(1)
      // The page focuses the marked field a frame after the handler, so the law waits past it.
      await frames(3)
      expect(document.activeElement).toBe(button)
    })

    it('focuses the marked field when focus is still where the submit left it', async () => {
      const { field, submit, onSubmit } = await page((input) =>
        input.setAttribute('aria-invalid', 'true'),
      )
      submit.focus()
      await harness.click(submit)
      expect(onSubmit).toHaveBeenCalledTimes(1)
      await vi.waitFor(() => expect(document.activeElement).toBe(field))
    })
  })
}
