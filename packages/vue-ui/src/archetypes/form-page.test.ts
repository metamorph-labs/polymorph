import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'

import { FORM_PAGE_LEADING, formPageRowLaw } from '@polymorph/conformance/form-page-row'
import {
  FORM_PAGE_STEPS,
  formPageStepsLaw,
  type FormPageStepsProps,
} from '@polymorph/conformance/form-page-steps'
import { installTestTheme } from '@polymorph/engine/testing'

import Button from '../controls/Button.vue'
import FormField from '../controls/FormField.vue'
import Input from '../controls/Input.vue'
import { mount } from '../mount'
import Card from '../structure/Card.vue'
import Stepper from '../structure/Stepper.vue'
import FormPage from './FormPage.vue'
import { states } from './form-page.states'

/**
 * FormPage's own behaviour (`design/archetypes/form-page.md`), as the React
 * archetype's test holds it: with `submit` handled it is a real form, so Enter
 * submits from a field, and a failed submit focuses the first invalid field
 * instead of submitting.
 */

beforeAll(installTestTheme)

const page = (onSubmit: () => void, fields: ReturnType<typeof h>[]) =>
  mount(() =>
    h(
      FormPage,
      { title: 'New ticket', onSubmit },
      {
        actions: () => [h(Button, { label: 'Create', type: 'submit' })],
        default: () => [h(Card, null, { default: () => fields })],
      },
    ),
  )

const field = (label: string, error?: string) =>
  h(FormField, { label, ...(error === undefined ? {} : { error }) }, { default: () => [h(Input)] })

describe('FormPage', () => {
  it('is a real form when it is given a submit, so Enter works from a field', async () => {
    const onSubmit = vi.fn()
    await page(onSubmit, [field('Subject')])
    await userEvent.click(document.querySelector('input') as HTMLElement)
    await userEvent.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('moves focus to the first invalid field', async () => {
    const onSubmit = vi.fn()
    await page(onSubmit, [field('Subject'), field('Requester', 'Who reported this?')])
    await userEvent.click(
      [...document.querySelectorAll('button')].find((button) =>
        button.textContent?.includes('Create'),
      ) as HTMLElement,
    )
    expect(onSubmit).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(document.querySelectorAll('input')[1])
  })

  it('keeps the actions row inside the form', async () => {
    await page(() => {}, [])
    const form = document.querySelector('form') as HTMLElement
    expect(form.querySelector('button[type="submit"]')).not.toBeNull()
  })
})

/**
 * FormPage's actions row with a leading action, at the row's start in either
 * direction and wrapping at a narrow width, as `@polymorph/conformance/form-page-row`
 * states it for every web shell.
 */
formPageRowLaw({
  shell: 'Vue',
  async mount() {
    const entry = states.entries.find((candidate) => candidate.name === FORM_PAGE_LEADING)
    if (entry === undefined) throw new Error(`FormPage's fixture has no "${FORM_PAGE_LEADING}"`)
    return mount(() => entry.render())
  },
})

/**
 * Where focus goes when the step of a FormPage's flow changes, as
 * `@polymorph/conformance/form-page-steps` states it for every web shell. The
 * flow's props are state the render reads, as an application holds them.
 */
formPageStepsLaw({
  shell: 'Vue',
  async mount(props) {
    const held = reactive<FormPageStepsProps>({ ...props })
    await mount(() =>
      h(
        FormPage,
        { title: 'Set up Northwind', stepFocus: held.stepFocus },
        {
          actions: () => [
            h(Button, { variant: 'outline', tone: 'neutral', label: 'Back' }),
            h(Button, { label: 'Continue' }),
          ],
          default: () => [
            h(Stepper, {
              steps: FORM_PAGE_STEPS.map((label, index) => ({
                label,
                ...(held.invalid === true && index === held.step ? { error: true } : {}),
              })),
              activeIndex: held.step,
            }),
            h(
              Card,
              { title: FORM_PAGE_STEPS[held.step] },
              {
                default: () => [
                  h(
                    FormField,
                    {
                      label: 'Name',
                      ...(held.invalid === true ? { error: 'Name the file' } : {}),
                    },
                    { default: () => [h(Input)] },
                  ),
                ],
              },
            ),
          ],
        },
      ),
    )
    return {
      set(next) {
        Object.assign(held, next)
        return nextTick()
      },
    }
  },
})
