import { describe, expect, it } from 'vitest'

import { DEFAULT_PREFERENCES, makeFormat, zoneOffset } from './format'
import { dayOfIso } from './logic/time'

const day = dayOfIso('2026-08-04') ?? 0

describe('how the workspace writes numbers', () => {
  it('follows the number format and the currency', () => {
    const us = makeFormat(DEFAULT_PREFERENCES)
    const de = makeFormat({ ...DEFAULT_PREFERENCES, locale: 'de-DE', currency: 'EUR' })
    expect(us.value(1234567, 'count')).toBe('1,234,567')
    expect(de.value(1234567, 'count')).toBe('1.234.567')
    expect(us.value(1250, 'money')).toBe('$1,250')
    expect(de.value(1250, 'money')).toMatch(/1\.250\s€/)
    expect(de.rate).toBeLessThan(1)
  })

  it('writes Indian grouping, a share, a signed change and nothing as a dash', () => {
    const india = makeFormat({ ...DEFAULT_PREFERENCES, locale: 'en-IN' })
    expect(india.value(1234567, 'count')).toBe('12,34,567')
    expect(india.percent(0.4567)).toBe('45.7%')
    expect(india.change(0.124)).toBe('+12.4%')
    expect(india.change(-0.5)).toBe('-50%')
    expect(india.value(null, 'money')).toBe('–')
  })

  it('shortens large numbers and keeps small ones whole', () => {
    const us = makeFormat(DEFAULT_PREFERENCES)
    expect(us.short(148_600, 'count')).toBe('148.6K')
    expect(us.short(671, 'count')).toBe('671')
    expect(us.short(2.345, 'decimal')).toBe('2.35')
    expect(us.value(-0.001, 'decimal')).toBe('0.00')
    expect(us.short(-18_400, 'money')).toBe('-$18.4K')
  })

  it('names a day, a week and a month', () => {
    const us = makeFormat(DEFAULT_PREFERENCES)
    expect(us.day(day)).toBe('Aug 4, 2026')
    expect(us.bucket(day, 'week')).toBe('Week of Aug 4')
    expect(us.bucket(day, 'month')).toBe('Aug 2026')
    expect(makeFormat({ ...DEFAULT_PREFERENCES, locale: 'en-GB' }).day(day)).toBe('4 Aug 2026')
  })

  it('knows each zone’s offset and treats an unknown zone as UTC', () => {
    expect(zoneOffset('kolkata')).toBe(330)
    expect(zoneOffset('bogota')).toBe(-300)
    expect(zoneOffset('nowhere')).toBe(0)
  })
})
