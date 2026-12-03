import { h } from 'vue'

import { segmentedControlFitLaw } from '@polymorph/conformance/segmented-control-fit'

import { mount } from '../mount'
import SegmentedControl from './SegmentedControl.vue'

/**
 * A SegmentedControl offered less than its natural width in the Vue shell
 * (`design/components/segmented-control.md`, Recipe), as
 * `@polymorph/conformance/segmented-control-fit` states it for every web shell.
 */
segmentedControlFitLaw({
  shell: 'Vue',
  async mount(props) {
    await mount(() => h(SegmentedControl, { options: [...props.options], label: props.label }))
  },
})
