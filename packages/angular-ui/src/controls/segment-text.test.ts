import { type OutputRef, type Type } from '@angular/core'

import { segmentTextLaw, type SegmentTextMember } from '@polymorph/conformance/segment-text'

import { mountComponent } from '../mount'
import { DatePicker } from './DatePicker'
import { DateRangePicker } from './DateRangePicker'
import { DurationInput } from './DurationInput'
import { MonthInput } from './MonthInput'
import { TimeInput } from './TimeInput'

/**
 * Text that arrives in a segmented field as one insertion, a pasted date among
 * it, in the Angular shell, as `@polymorph/conformance/segment-text` states it
 * for every web shell.
 */
const MEMBERS: Readonly<Record<SegmentTextMember, Type<unknown>>> = {
  DatePicker,
  DateRangePicker,
  TimeInput,
  MonthInput,
  DurationInput,
}

segmentTextLaw({
  shell: 'Angular',
  // A prop the law leaves out is an input the test does not set. The handler is the member's
  // `change` output, which the test subscribes to as a template's `(change)` does.
  async mount(member, props, onChange) {
    const { ref } = await mountComponent(MEMBERS[member], { ...props })
    ;(ref.instance as { onChange: OutputRef<unknown> }).onChange.subscribe(onChange)
  },
})
