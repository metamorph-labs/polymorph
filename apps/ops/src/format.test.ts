import { describe, expect, it } from 'vitest'

import {
  ago,
  clockTime,
  count,
  dayTime,
  logTime,
  millis,
  offset,
  percent,
  rate,
  span,
} from './format'

const AT = Date.UTC(2026, 11, 3, 9, 4, 7, 42)

describe('times', () => {
  it('writes a moment in UTC when the clock is UTC', () => {
    expect(logTime(AT, 'utc')).toBe('09:04:07.042')
    expect(clockTime(AT, 'utc')).toBe('09:04')
    expect(dayTime(AT, 'utc')).toBe('3 Dec, 09:04')
  })

  it('writes a length of time in its two largest units', () => {
    expect(span(42_000)).toBe('42s')
    expect(span(252_000)).toBe('4m 12s')
    expect(span(3 * 3_600_000)).toBe('3h')
    expect(span(52 * 3_600_000)).toBe('2d 4h')
  })

  it('writes how long ago in one unit', () => {
    expect(ago(AT - 2_000, AT)).toBe('just now')
    expect(ago(AT - 32_000, AT)).toBe('32s ago')
    expect(ago(AT - 26 * 60_000, AT)).toBe('26m ago')
    expect(ago(AT - 12 * 86_400_000, AT)).toBe('12d ago')
    expect(offset(12_400)).toBe('+012s')
  })
})

describe('numbers', () => {
  it('writes rates, shares, latencies and counts', () => {
    expect(rate(0.84)).toBe('0.8/s')
    expect(rate(54.4)).toBe('54/s')
    expect(rate(1840)).toBe('1.8k/s')
    expect(percent(0.0026)).toBe('0.26%')
    expect(percent(0.124)).toBe('12.4%')
    expect(millis(88)).toBe('88 ms')
    expect(millis(1420)).toBe('1.42 s')
    expect(count(12840)).toBe('12,840')
  })
})
