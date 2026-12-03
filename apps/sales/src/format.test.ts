import { describe, expect, it } from 'vitest'

import { FORMAT } from './format'
import { dayOfYmd } from './logic/days'

describe('how Plumbline writes figures', () => {
  it('writes money in full and short', () => {
    expect(FORMAT.money(48_500)).toBe('$48,500')
    expect(FORMAT.short(1_245_000)).toBe('$1.2M')
    expect(FORMAT.short(77_500)).toBe('$77.5K')
    expect(FORMAT.money(null)).toBe('–')
  })

  it('writes a share, coarse and fine', () => {
    expect(FORMAT.percent(0.526)).toBe('53%')
    expect(FORMAT.percent(0.526, true)).toBe('52.6%')
    expect(FORMAT.percent(null)).toBe('–')
  })

  it('writes a day and a range of days', () => {
    const start = dayOfYmd(2026, 9, 1)
    const end = dayOfYmd(2026, 11, 31)
    expect(FORMAT.day(end)).toBe('Dec 31, 2026')
    expect(FORMAT.dayShort(start)).toBe('Oct 1')
    expect(FORMAT.month(start)).toBe('October 2026')
    expect(FORMAT.range({ start, end })).toBe('Oct 1 – Dec 31, 2026')
    expect(FORMAT.range({ start, end: dayOfYmd(2027, 0, 31) })).toBe('Oct 1, 2026 – Jan 31, 2027')
  })
})
