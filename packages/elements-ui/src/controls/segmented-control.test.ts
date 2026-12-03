import { segmentedControlFitLaw } from '@polymorph/conformance/segmented-control-fit'

import { mountElement } from '../mount'
import './SegmentedControl'

/**
 * A SegmentedControl offered less than its natural width as an element
 * (`design/components/segmented-control.md`, Recipe), as
 * `@polymorph/conformance/segmented-control-fit` states it for every web shell.
 */
segmentedControlFitLaw({
  shell: 'Elements',
  async mount(props) {
    await mountElement('poly-segmented-control', {
      options: [...props.options],
      label: props.label,
    })
  },
})
