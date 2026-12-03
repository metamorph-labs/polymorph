import { segmentedControlChipLaw } from '@polymorph/conformance/segmented-control-chip'
import {
  segmentedControlFitLaw,
  type SegmentedControlFitLaw,
} from '@polymorph/conformance/segmented-control-fit'

import { mountElement } from '../mount'
import './SegmentedControl'

/** The mount the fit law and the chip law share. */
const shell: SegmentedControlFitLaw = {
  shell: 'Elements',
  async mount(props) {
    await mountElement('poly-segmented-control', {
      options: [...props.options],
      label: props.label,
    })
  },
}

/**
 * A SegmentedControl offered less than its natural width as an element
 * (`design/components/segmented-control.md`, Recipe), as
 * `@polymorph/conformance/segmented-control-fit` states it for every web shell.
 */
segmentedControlFitLaw(shell)

/**
 * The chip that marks the checked segment, and its slide (`design/components/segmented-control.md`,
 * Motion), as `@polymorph/conformance/segmented-control-chip` states it for every web shell.
 */
segmentedControlChipLaw(shell)
