import { segmentedControlFitLaw } from '@polymorph/conformance/segmented-control-fit'

import { render } from '../mount'
import SegmentedControl from './SegmentedControl.svelte'

/**
 * A SegmentedControl offered less than its natural width in the Svelte shell
 * (`design/components/segmented-control.md`, Recipe), as
 * `@polymorph/conformance/segmented-control-fit` states it for every web shell.
 */
segmentedControlFitLaw({
  shell: 'Svelte',
  async mount(props) {
    await render(SegmentedControl, { options: [...props.options], label: props.label })
  },
})
