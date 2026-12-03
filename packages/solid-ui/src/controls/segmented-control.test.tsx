import { segmentedControlFitLaw } from '@polymorph/conformance/segmented-control-fit'

import { mount } from '../mount'
import SegmentedControl from './SegmentedControl'

/**
 * A SegmentedControl offered less than its natural width in the Solid shell
 * (`design/components/segmented-control.md`, Recipe), as
 * `@polymorph/conformance/segmented-control-fit` states it for every web shell.
 */
segmentedControlFitLaw({
  shell: 'Solid',
  async mount(props) {
    await mount(() => <SegmentedControl options={[...props.options]} label={props.label} />)
  },
})
