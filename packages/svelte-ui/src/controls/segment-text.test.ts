import { type Component } from 'svelte'

import {
  segmentTextLaw,
  type SegmentTextMember,
  type SegmentTextProps,
} from '@polymorph/conformance/segment-text'

import { render } from '../mount'
import DatePicker from './DatePicker.svelte'
import DateRangePicker from './DateRangePicker.svelte'
import DurationInput from './DurationInput.svelte'
import MonthInput from './MonthInput.svelte'
import TimeInput from './TimeInput.svelte'

/**
 * Text that arrives in a segmented field as one insertion, a pasted date among
 * it, in the Svelte shell, as `@polymorph/conformance/segment-text` states it
 * for every web shell.
 */
type Field = Component<SegmentTextProps & { onChange: (value: unknown) => void }>

const MEMBERS: Readonly<Record<SegmentTextMember, Field>> = {
  DatePicker: DatePicker as unknown as Field,
  DateRangePicker: DateRangePicker as unknown as Field,
  TimeInput: TimeInput as unknown as Field,
  MonthInput: MonthInput as unknown as Field,
  DurationInput: DurationInput as unknown as Field,
}

segmentTextLaw({
  shell: 'Svelte',
  mount: (member, props, onChange) => render(MEMBERS[member], { ...props, onChange }),
})
