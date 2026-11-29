import { h, type Component } from 'vue'

import { segmentTextLaw, type SegmentTextMember } from '@polymorph/conformance/segment-text'

import { mount } from '../mount'
import DatePicker from './DatePicker.vue'
import DateRangePicker from './DateRangePicker.vue'
import DurationInput from './DurationInput.vue'
import MonthInput from './MonthInput.vue'
import TimeInput from './TimeInput.vue'

/**
 * Text that arrives in a segmented field as one insertion, a pasted date among
 * it, in the Vue shell, as `@polymorph/conformance/segment-text` states it for
 * every web shell.
 */
const MEMBERS: Readonly<Record<SegmentTextMember, Component>> = {
  DatePicker,
  DateRangePicker,
  TimeInput,
  MonthInput,
  DurationInput,
}

segmentTextLaw({
  shell: 'Vue',
  mount: (member, props, onChange) => mount(() => h(MEMBERS[member], { ...props, onChange })),
})
