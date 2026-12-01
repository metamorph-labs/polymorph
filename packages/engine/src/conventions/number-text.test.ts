import { describe, expect, it } from 'vitest'

import { readsAsFigure, withoutOtherCurrency } from './number-text'

/**
 * NumberInput's reading of typed or inserted text, which every framework's member asks before it
 * commits: a figure written the locale's way reads, and one written another locale's way does not.
 */
describe('a figure in its locale', () => {
  it.each([
    ['1,234.50', 'en-US'],
    ['1234.5', 'en-US'],
    ['.5', 'en-US'],
    ['-1,234', 'en-US'],
    ['1.234,50', 'de-DE'],
    ['1234,5', 'de-DE'],
    ['1 234,50', 'fr-FR'],
    ['1 234,50', 'fr-FR'],
    ['1,23,456.50', 'en-IN'],
  ])('reads %s in %s', (text, locale) => {
    expect(readsAsFigure(text, locale)).toBe(true)
  })

  it.each([
    ['1.234,50', 'en-US'],
    ['1,234.50', 'de-DE'],
    ['1.2.3,4', 'en-US'],
    ['12 34', 'en-US'],
    ['1,234.5.6', 'en-US'],
    ['', 'en-US'],
    ['abc', 'en-US'],
  ])('refuses %j in %s', (text, locale) => {
    expect(readsAsFigure(text, locale)).toBe(false)
  })

  it('takes the symbols its format writes around the figure', () => {
    const dollars = { style: 'currency', currency: 'USD' } as const
    expect(readsAsFigure('$1,234.50', 'en-US', dollars)).toBe(true)
    expect(readsAsFigure('-$1,234.50', 'en-US', dollars)).toBe(true)
    expect(readsAsFigure('1.234,50 €', 'de-DE', { style: 'currency', currency: 'EUR' })).toBe(true)
    expect(readsAsFigure('90%', 'en-US', { style: 'percent' })).toBe(true)
    expect(readsAsFigure('$1.234,50', 'en-US', dollars)).toBe(false)
  })
})

/**
 * A currency field reads a figure written with any of its currency's marks in its locale: the
 * symbol, the narrow symbol, the ISO code and the name. The marks the field's own format writes
 * stay for its parser; the others are taken out. In American English the Canadian dollar's
 * symbol is "CA$", its narrow symbol "$", its code "CAD" and its name "Canadian dollars".
 */
describe('a currency written another way', () => {
  const dollars = (currencyDisplay: 'symbol' | 'narrowSymbol' | 'code' | 'name') =>
    ({ style: 'currency', currency: 'CAD', currencyDisplay }) as const

  it.each([
    ['CAD 1,234.50', 'symbol', '1,234.50'],
    ['$1,234.50', 'symbol', '1,234.50'],
    ['1,234.50 Canadian dollars', 'symbol', '1,234.50'],
    ['CA$1,234.50', 'narrowSymbol', '1,234.50'],
    ['-CA$1,234.50', 'narrowSymbol', '-1,234.50'],
    ['CAD 1,234.50', 'narrowSymbol', '1,234.50'],
    ['CA$1,234.50', 'code', '1,234.50'],
    ['$1,234.50', 'code', '1,234.50'],
    ['1 Canadian dollar', 'code', '1'],
    ['CAD 1,234.50', 'name', '1,234.50'],
  ] as const)('takes the marks out of %j in a field that writes %s', (text, display, figure) => {
    expect(withoutOtherCurrency(text, 'en-US', dollars(display))).toBe(figure)
    expect(readsAsFigure(figure, 'en-US', dollars(display))).toBe(true)
  })

  it.each([
    ['CA$1,234.50', 'symbol'],
    ['$1,234.50', 'narrowSymbol'],
    ['CAD 1,234.50', 'code'],
    ['1,234.50 Canadian dollars', 'name'],
    ['€1,234.50', 'symbol'],
    ['1,234.50', 'code'],
  ] as const)('leaves %j as it is in a field that writes %s', (text, display) => {
    expect(withoutOtherCurrency(text, 'en-US', dollars(display))).toBe(text)
  })

  it('reads the marks of the field’s own locale', () => {
    expect(withoutOtherCurrency('1.234,50 CAD', 'de-DE', dollars('symbol'))).toBe('1.234,50')
  })

  it('leaves the text of a field that is not a currency as it is', () => {
    expect(withoutOtherCurrency('CAD 1,234.50', 'en-US')).toBe('CAD 1,234.50')
    expect(withoutOtherCurrency('$1,234.50', 'en-US', { style: 'percent' })).toBe('$1,234.50')
  })
})
