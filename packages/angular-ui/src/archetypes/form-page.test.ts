import { Component, computed, signal } from '@angular/core'

import { FORM_PAGE_LEADING, formPageRowLaw } from '@polymorph/conformance/form-page-row'
import {
  FORM_PAGE_STEPS,
  formPageStepsLaw,
  type FormPageStepsProps,
} from '@polymorph/conformance/form-page-steps'

import { Button } from '../controls/Button'
import { FormField } from '../controls/FormField'
import { Input } from '../controls/Input'
import { mount, mountComponent } from '../mount'
import { Card } from '../structure/Card'
import { Stepper } from '../structure/Stepper'
import { FormPage } from './FormPage'
import { states } from './form-page.states'

/**
 * FormPage's actions row with a leading action, at the row's start in either
 * direction and wrapping at a narrow width, as `@polymorph/conformance/form-page-row`
 * states it for every web shell.
 */
formPageRowLaw({
  shell: 'Angular',
  async mount() {
    return mount(states, FORM_PAGE_LEADING)
  },
})

/** The props the next mount starts with, read when the application component is made. */
let first: FormPageStepsProps = { step: 0 }

/** The application around the flow `@polymorph/conformance/form-page-steps` describes. */
@Component({
  selector: 'test-held-form-page-steps',
  imports: [Button, Card, FormField, FormPage, Input, Stepper],
  template: `<pm-form-page title="Set up Northwind" [stepFocus]="held().stepFocus">
    <pm-button slot="actions" variant="outline" tone="neutral" label="Back" />
    <pm-button slot="actions" label="Continue" />
    <pm-stepper [steps]="steps()" [activeIndex]="held().step" />
    <pm-card [title]="title()">
      <pm-form-field label="Name" [error]="held().invalid ? 'Name the file' : undefined">
        <pm-input />
      </pm-form-field>
    </pm-card>
  </pm-form-page>`,
})
class Held {
  readonly held = signal<FormPageStepsProps>(first)
  readonly steps = computed(() => {
    const { step, invalid } = this.held()
    return FORM_PAGE_STEPS.map((label, index) => ({
      label,
      ...(invalid === true && index === step ? { error: true } : {}),
    }))
  })
  readonly title = computed(() => FORM_PAGE_STEPS[this.held().step])
}

/**
 * Where focus goes when the step of a FormPage's flow changes, as
 * `@polymorph/conformance/form-page-steps` states it for every web shell.
 */
formPageStepsLaw({
  shell: 'Angular',
  async mount(props) {
    first = props
    const { ref } = await mountComponent(Held)
    const held = (ref.instance as Held).held
    return {
      set(next) {
        held.update((was) => ({ ...was, ...next }))
      },
    }
  },
})
