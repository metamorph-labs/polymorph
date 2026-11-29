import { type Component } from 'solid-js'
import { Dynamic } from 'solid-js/web'

import {
  segmentTextLaw,
  type SegmentTextMember,
  type SegmentTextProps,
} from '@polymorph/conformance/segment-text'

import { mount } from '../mount'
import DatePicker from './DatePicker'
import DateRangePicker from './DateRangePicker'
import DurationInput from './DurationInput'
import MonthInput from './MonthInput'
import TimeInput from './TimeInput'

/**
 * Text that arrives in a segmented field as one insertion, a pasted date among
 * it, in the Solid shell, as `@polymorph/conformance/segment-text` states it
 * for every web shell.
 */
type Field = Component<SegmentTextProps & { onChange: (value: unknown) => void }>

const MEMBERS: Readonly<Record<SegmentTextMember, Field>> = {
  DatePicker: DatePicker as Field,
  DateRangePicker: DateRangePicker as Field,
  TimeInput: TimeInput as Field,
  MonthInput: MonthInput as Field,
  DurationInput: DurationInput as Field,
}

segmentTextLaw({
  shell: 'Solid',
  mount: (member, props, onChange) =>
    mount(() => <Dynamic component={MEMBERS[member]} {...props} onChange={onChange} />),
})
