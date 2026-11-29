import type { Currency, CurrencyCode } from '../data/types'

/** The locale every amount and date is written in. The person lives in the United Kingdom. */
export const LOCALE = 'en-GB'

/** An amount held in pounds, in `currency`, at the fixed rate the data file gives. */
export function convert(amountGBP: number, currency: Currency): number {
  return amountGBP * currency.perGBP
}

/** The currency the data file lists under `code`. */
export function currencyFor(currencies: readonly Currency[], code: CurrencyCode): Currency {
  const found = currencies.find((currency) => currency.code === code)
  if (found === undefined) throw new Error(`trips: no rate for ${code}`)
  return found
}

/**
 * An amount held in pounds, written in `currency`. Every amount is rounded to a whole unit, so a
 * converted price reads like a listed one and a yen amount never shows a fraction. The symbol is
 * the currency's short one ("¥", not "JP¥"): the person chose the currency by its code, and a
 * large figure has to fit a phone's width on one line.
 */
export function formatMoney(amountGBP: number, currency: Currency): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: currency.code,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(Math.round(convert(amountGBP, currency)))
}
