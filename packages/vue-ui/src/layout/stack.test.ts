import { userEvent } from 'vitest/browser'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'

import { installTestTheme } from '@polymorph/engine/testing'

import { mount } from '../mount'
import Stack from './Stack.vue'

/**
 * What a Vue member binds that it does not declare, which the Vue card states: nothing. The Vue
 * renderer declares every member with `inheritAttrs: false`, so a listener, a `class` or an
 * attribute the member has no prop or event for reaches no element, and vue-tsc reports none of
 * them. Stack declares no `submit` event, so `@submit` on a Stack drawn as a form is never called,
 * and the form the app handles is its own `<form>` around the Stack (`design/components/stack.md`).
 */

beforeAll(installTestTheme)

/** The window hears a submit last; it stops the browser's own, which would leave the test's page. */
const stop = (event: Event) => event.preventDefault()
beforeAll(() => window.addEventListener('submit', stop))
afterAll(() => window.removeEventListener('submit', stop))

describe('Stack binds nothing it does not declare', () => {
  it('calls no undeclared @submit, and puts no undeclared class or attribute on its element', async () => {
    const submit = vi.fn()
    const { host } = await mount(() =>
      h(
        Stack,
        { as: 'form', gap: 3, onSubmit: submit, class: 'mine', 'data-testid': 'settings' },
        () => [h('button', { type: 'submit' }, 'Save')],
      ),
    )
    const form = host.querySelector('[data-member="stack"]') as HTMLElement
    expect(form.tagName).toBe('FORM')
    await userEvent.click(host.querySelector('button') as HTMLElement)
    expect(submit).not.toHaveBeenCalled()
    expect(form.classList.contains('mine')).toBe(false)
    expect(form.hasAttribute('data-testid')).toBe(false)
  })
})
