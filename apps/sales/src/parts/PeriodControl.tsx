import { Button, DateRangePicker, SegmentedControl } from '@polymorph/react-ui'

import { FORMAT } from '../format'
import { PRESETS, resolve, type Preset } from '../logic/period'
import { useApp } from '../state/store'
import { PERIOD } from '../words'
import { calendarOf, dayOfCalendar } from './dates'

/**
 * The period every figure on a page follows: a month, a quarter, a year or chosen dates, and
 * whether figures are set against the period before. It is one state for the whole app, so a
 * period chosen on the overview is the period the leaderboard opens in.
 */
export function PeriodControl() {
  const { state, dispatch, today } = useApp()
  const { period } = state
  const range = resolve(period, today, state.settings.fiscalStart)
  return (
    <>
      <SegmentedControl
        size="sm"
        label={PERIOD.label}
        options={PRESETS.map((value) => ({ value, label: PERIOD.presets[value] }))}
        value={period.preset}
        onChange={(value) => {
          const preset = value as Preset
          dispatch({
            type: 'period',
            patch:
              preset === 'custom' && period.custom === null
                ? { preset, custom: { start: today - 29, end: today } }
                : { preset },
          })
        }}
      />
      {period.preset === 'custom' ? (
        <DateRangePicker
          locale={FORMAT.locale}
          size="sm"
          aria-label={PERIOD.range}
          value={{ start: calendarOf(range.start), end: calendarOf(range.end) }}
          maxValue={calendarOf(today + 366)}
          onChange={(value) => {
            if (value === null) return
            dispatch({
              type: 'period',
              patch: {
                custom: { start: dayOfCalendar(value.start), end: dayOfCalendar(value.end) },
              },
            })
          }}
        />
      ) : null}
      <Button
        variant="outline"
        tone="neutral"
        size="sm"
        icon="diff"
        label={PERIOD.compare}
        pressed={period.compare}
        onClick={() => dispatch({ type: 'period', patch: { compare: !period.compare } })}
      />
    </>
  )
}
