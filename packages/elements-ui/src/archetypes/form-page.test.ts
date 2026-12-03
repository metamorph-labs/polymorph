import { FORM_PAGE_LEADING, formPageRowLaw } from '@polymorph/conformance/form-page-row'
import {
  FORM_PAGE_STEPS,
  formPageStepsLaw,
  type FormPageStepsProps,
} from '@polymorph/conformance/form-page-steps'
import { assign, create } from '@polymorph/elements'

import '../controls/Button'
import '../controls/FormField'
import '../controls/Input'
import { mount, mountNodes } from '../mount'
import '../structure/Card'
import '../structure/Stepper'
import './FormPage'
import { states } from './form-page.states'

/**
 * FormPage's actions row with a leading action, at the row's start in either
 * direction and wrapping at a narrow width, as `@polymorph/conformance/form-page-row`
 * states it for every web shell.
 */
formPageRowLaw({
  shell: 'elements',
  async mount() {
    const entry = states.entries.find((candidate) => candidate.name === FORM_PAGE_LEADING)
    if (entry === undefined) throw new Error(`FormPage's fixture has no "${FORM_PAGE_LEADING}"`)
    return mount(entry)
  },
})

/**
 * Where focus goes when the step of a FormPage's flow changes, as
 * `@polymorph/conformance/form-page-steps` states it for every web shell. The
 * elements are made as a page's script makes them, and a step change sets the
 * Stepper's, the Card's and the FormField's properties, as the page's script
 * would.
 */
formPageStepsLaw({
  shell: 'elements',
  async mount(props) {
    let held: FormPageStepsProps = { ...props }
    const steps = () =>
      FORM_PAGE_STEPS.map((label, index) => ({
        label,
        ...(held.invalid === true && index === held.step ? { error: true } : {}),
      }))
    const error = () => (held.invalid === true ? 'Name the file' : undefined)
    const stepper = create('poly-stepper', { steps: steps(), activeIndex: held.step })
    const field = create('poly-form-field', { label: 'Name', error: error() }, [
      create('poly-input'),
    ])
    const card = create('poly-card', { title: FORM_PAGE_STEPS[held.step] }, [field])
    const page = create(
      'poly-form-page',
      { title: 'Set up Northwind', stepFocus: held.stepFocus },
      [
        create('poly-button', {
          slot: 'actions',
          variant: 'outline',
          tone: 'neutral',
          label: 'Back',
        }),
        create('poly-button', { slot: 'actions', label: 'Continue' }),
        stepper,
        card,
      ],
    )
    await mountNodes(page)
    return {
      set(next) {
        held = { ...held, ...next }
        assign(stepper, 'steps', steps())
        assign(stepper, 'activeIndex', held.step)
        assign(card, 'title', FORM_PAGE_STEPS[held.step])
        assign(field, 'error', error())
      },
    }
  },
})
