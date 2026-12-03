import { segmentedControlFitLaw } from '@polymorph/conformance/segmented-control-fit'

import { mountComponent } from '../mount'
import { SegmentedControl } from './SegmentedControl'

/**
 * A SegmentedControl offered less than its natural width in the Angular shell
 * (`design/components/segmented-control.md`, Recipe), as
 * `@polymorph/conformance/segmented-control-fit` states it for every web shell.
 */
segmentedControlFitLaw({
  shell: 'Angular',
  async mount(props) {
    await mountComponent(SegmentedControl, { options: [...props.options], label: props.label })
  },
})
