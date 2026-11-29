import { render } from '@testing-library/react'

import { segmentTextLaw } from '@polymorph/conformance/segment-text'
import { DatePicker } from './DatePicker'
import { DateRangePicker } from './DateRangePicker'
import { DurationInput } from './DurationInput'
import { MonthInput } from './MonthInput'
import { TimeInput } from './TimeInput'

/**
 * Text that arrives in a segmented field as one insertion, a pasted date among it, is the law
 * every shell runs (`@polymorph/conformance/segment-text`). DatePicker, DateRangePicker and
 * TimeInput draw React Aria's segments, whose own listener reads an insertion as one key, so
 * their rows read the text first (`date-segments.tsx`). MonthInput and DurationInput draw the
 * engine's.
 */
segmentTextLaw({
  shell: 'React',
  async mount(member, props, onChange) {
    const { granularity, hourCycle, readOnly, ...shared } = props
    switch (member) {
      case 'DatePicker':
        render(
          granularity === undefined ? (
            <DatePicker {...shared} onChange={onChange} />
          ) : (
            <DatePicker {...shared} granularity={granularity} onChange={onChange} />
          ),
        )
        return
      case 'DateRangePicker':
        render(<DateRangePicker {...shared} onChange={onChange} />)
        return
      case 'TimeInput':
        render(
          <TimeInput {...shared} hourCycle={hourCycle} readOnly={readOnly} onChange={onChange} />,
        )
        return
      case 'MonthInput':
        render(<MonthInput {...shared} readOnly={readOnly} onChange={onChange} />)
        return
      case 'DurationInput':
        render(<DurationInput {...shared} readOnly={readOnly} onChange={onChange} />)
    }
  },
})
