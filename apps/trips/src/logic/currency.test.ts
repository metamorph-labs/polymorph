import { describe, expect, it } from 'vitest'

import { DATA } from '../test/fixtures'
import { convert, currencyFor, formatMoney } from './currency'

const of = (code: 'GBP' | 'EUR' | 'USD' | 'JPY') => currencyFor(DATA.currencies, code)

describe('currency', () => {
  it('converts at the rate the data file holds', () => {
    expect(convert(100, of('GBP'))).toBe(100)
    expect(convert(100, of('EUR'))).toBeCloseTo(117)
    expect(convert(100, of('JPY'))).toBe(19000)
  })

  it('writes a whole amount in the currency, with its sign', () => {
    expect(formatMoney(118, of('GBP'))).toBe('£118')
    expect(formatMoney(118, of('EUR'))).toBe('€138')
    expect(formatMoney(118, of('USD'))).toBe('US$150')
    expect(formatMoney(118, of('JPY'))).toBe('JP¥22,420')
  })

  it('rounds to a whole unit and never shows a fraction', () => {
    expect(formatMoney(9.4, of('GBP'))).toBe('£9')
    expect(formatMoney(9.5, of('GBP'))).toBe('£10')
    expect(formatMoney(72, of('EUR'))).toBe('€84')
  })

  it('refuses a currency the data file does not list', () => {
    expect(() => currencyFor(DATA.currencies, 'CHF' as 'GBP')).toThrow(/no rate/)
  })
})
