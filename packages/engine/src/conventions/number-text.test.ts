import { describe, expect, it } from 'vitest'

import { readsAsFigure } from './number-text'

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
