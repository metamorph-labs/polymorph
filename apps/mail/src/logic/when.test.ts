import { describe, expect, it } from 'vitest'

import { instantOf, presets } from './when'

/** A local time as an instant, so the test holds in any time zone. */
const local = (year: number, month: number, day: number, hour: number, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).toISOString()

describe('presets', () => {
  it('offers later today, tomorrow, the weekend and next week on a Wednesday morning', () => {
    const list = presets(local(2026, 3, 4, 9, 20))
    expect(list.map((preset) => preset.id)).toEqual([
      'laterToday',
      'tomorrow',
      'weekend',
      'nextWeek',
    ])
    expect(list[0]?.at).toBe(local(2026, 3, 4, 12))
    expect(list[1]?.at).toBe(local(2026, 3, 5, 8))
    expect(list[2]?.at).toBe(local(2026, 3, 7, 8))
    expect(list[3]?.at).toBe(local(2026, 3, 9, 8))
  })

  it('drops later today in the evening', () => {
    expect(presets(local(2026, 3, 4, 17)).map((preset) => preset.id)).not.toContain('laterToday')
  })

  it('does not offer the weekend on a Friday, when it is tomorrow', () => {
    const ids = presets(local(2026, 3, 6, 9)).map((preset) => preset.id)
    expect(ids).toEqual(['laterToday', 'tomorrow', 'nextWeek'])
  })

  it('does not offer next week on a Sunday, when it is tomorrow', () => {
    expect(presets(local(2026, 3, 8, 9)).map((preset) => preset.id)).not.toContain('nextWeek')
  })
})

describe('a chosen moment', () => {
  const now = local(2026, 3, 4, 14, 30)

  it('is an instant when it is still to come', () => {
    expect(instantOf('2026-03-05', '08:00', now)).toBe(local(2026, 3, 5, 8))
  })

  it('is refused when it has passed or is not a moment', () => {
    expect(instantOf('2026-03-04', '09:00', now)).toBeNull()
    expect(instantOf('', '09:00', now)).toBeNull()
  })
})
