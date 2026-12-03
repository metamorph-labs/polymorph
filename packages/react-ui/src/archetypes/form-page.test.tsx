import { cleanup, render } from '@testing-library/react'

import { FORM_PAGE_LEADING, formPageRowLaw } from '@polymorph/conformance/form-page-row'
import {
  FORM_PAGE_STEPS,
  formPageStepsLaw,
  type FormPageStepsProps,
} from '@polymorph/conformance/form-page-steps'
import { Button } from '../controls/Button'
import { FormField } from '../controls/FormField'
import { Input } from '../controls/Input'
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
  shell: 'React',
  async mount() {
    const entry = states.entries.find((candidate) => candidate.name === FORM_PAGE_LEADING)
    if (entry === undefined) throw new Error(`FormPage's fixture has no "${FORM_PAGE_LEADING}"`)
    const { container } = render(entry.render())
    return { host: container, unmount: cleanup }
  },
})

/** The flow `@polymorph/conformance/form-page-steps` describes, at the props it holds. */
function Flow({ step, stepFocus, invalid = false }: FormPageStepsProps) {
  const label = FORM_PAGE_STEPS[step] as string
  return (
    <FormPage
      title="Set up Northwind"
      stepFocus={stepFocus}
      actions={
        <>
          <Button variant="outline" tone="neutral" label="Back" />
          <Button label="Continue" />
        </>
      }
    >
      <Stepper
        steps={FORM_PAGE_STEPS.map((name, index) => ({
          label: name,
          ...(invalid && index === step ? { error: true } : {}),
        }))}
        activeIndex={step}
      />
      <Card title={label}>
        <FormField label="Name" error={invalid ? 'Name the file' : undefined}>
          <Input />
        </FormField>
      </Card>
    </FormPage>
  )
}

/**
 * Where focus goes when the step of a FormPage's flow changes, as
 * `@polymorph/conformance/form-page-steps` states it for every web shell.
 */
formPageStepsLaw({
  shell: 'React',
  async mount(props) {
    let held: FormPageStepsProps = props
    const { rerender } = render(<Flow {...held} />)
    return {
      set(next) {
        held = { ...held, ...next }
        rerender(<Flow {...held} />)
      },
    }
  },
})
