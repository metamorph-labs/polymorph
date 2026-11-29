import { afterEach, describe, expect, it, vi } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for AuthPage's step (`design/archetypes/auth-page.md`, Steps of a flow): the way back
 * on its own line above the title, and the card's form a real `<form>` when the page is given
 * `onSubmit`, so Enter in a field submits it, and a submit while a field is invalid focuses that
 * field instead, as FormPage's does.
 *
 * A contract statement reads one part's role, name or focus; this law reads boxes and a form's
 * submission. So it mounts the member's fixture entries through the shell's own adapter, with a
 * spy in `onSubmit`. `conformanceLaw` calls it for every generated shell, and the React shell's
 * law calls it beside its contract statements.
 */

const STEP = 'a step of a flow — the way back above the title, a real form'
const REJECTED = 'rejected — the error is the field’s, not a banner’s'

export function authPageLaw(shell: string, adapter: MountAdapter): void {
  describe(`AuthPage's step, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    it('draws the way back on its own line above the title', async () => {
      mounted = await adapter.mount('AuthPage', { state: STEP })
      const title = mounted.root.querySelector('h1') as HTMLElement
      const back = [...mounted.root.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === 'Back',
      ) as HTMLElement
      expect(back, 'the step draws its Back').toBeDefined()
      expect(back.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        title.getBoundingClientRect().top + 0.5,
      )
    })

    it('submits from a field when it is given onSubmit', async () => {
      const onSubmit = vi.fn()
      mounted = await adapter.mount('AuthPage', { state: STEP, overrides: { onSubmit } })
      const field = mounted.root.querySelector('input') as HTMLInputElement
      field.focus()
      await harness.keyboard('{Enter}')
      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    })

    it('focuses the invalid field instead of submitting', async () => {
      const onSubmit = vi.fn()
      mounted = await adapter.mount('AuthPage', { state: REJECTED, overrides: { onSubmit } })
      const [email, password] = [...mounted.root.querySelectorAll('input')]
      email?.focus()
      await harness.keyboard('{Enter}')
      await vi.waitFor(() => expect(document.activeElement).toBe(password))
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })
}
