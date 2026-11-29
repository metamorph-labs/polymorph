import { segmentTextLaw, type SegmentTextMember } from '@polymorph/conformance/segment-text'

import { mountElement } from '../mount'
import './DatePicker'
import './DateRangePicker'
import './DurationInput'
import './MonthInput'
import './TimeInput'

/**
 * Text that arrives in a segmented field as one insertion, a pasted date among
 * it, as `@polymorph/conformance/segment-text` states it for every shell. Each
 * element is made with the law's props, as a page's script makes one, and the
 * handler hears its change event.
 */
const TAGS: Readonly<Record<SegmentTextMember, string>> = {
  DatePicker: 'poly-date-picker',
  DateRangePicker: 'poly-date-range-picker',
  TimeInput: 'poly-time-input',
  MonthInput: 'poly-month-input',
  DurationInput: 'poly-duration-input',
}

segmentTextLaw({
  shell: 'Elements',
  mount: (member, props, onChange) => mountElement(TAGS[member], { ...props, onChange }),
})
