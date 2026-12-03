<script lang="ts">
  /**
   * The flow `@polymorph/conformance/form-page-steps` describes, at the props it
   * holds, for `archetypes/form-page.test.ts`: a FormPage with a Stepper and the
   * current step's Card, and "Back" and "Continue" Buttons without handlers.
   */
  import { FORM_PAGE_STEPS } from '@polymorph/conformance/form-page-steps'

  import Button from '../controls/Button.svelte'
  import FormField from '../controls/FormField.svelte'
  import Input from '../controls/Input.svelte'
  import FormPage from '../archetypes/FormPage.svelte'
  import Card from '../structure/Card.svelte'
  import Stepper from '../structure/Stepper.svelte'

  let {
    step,
    stepFocus,
    invalid,
  }: { step: number; stepFocus?: 'heading' | 'none'; invalid?: boolean } = $props()

  const steps = $derived(
    FORM_PAGE_STEPS.map((label, index) => ({
      label,
      ...(invalid === true && index === step ? { error: true } : {}),
    })),
  )
</script>

<FormPage title="Set up Northwind" {stepFocus}>
  {#snippet actions()}
    <Button variant="outline" tone="neutral" label="Back" />
    <Button label="Continue" />
  {/snippet}
  <Stepper {steps} activeIndex={step} />
  <Card title={FORM_PAGE_STEPS[step]}>
    <FormField label="Name" error={invalid === true ? 'Name the file' : undefined}><Input /></FormField>
  </Card>
</FormPage>
