import type { Currency } from './types'

/** The countries the setup offers, each with the currency it invoices in by default. */
export const COUNTRIES: readonly { code: string; name: string; currency: Currency }[] = [
  { code: 'AT', name: 'Austria', currency: 'EUR' },
  { code: 'AU', name: 'Australia', currency: 'USD' },
  { code: 'BE', name: 'Belgium', currency: 'EUR' },
  { code: 'CA', name: 'Canada', currency: 'USD' },
  { code: 'CH', name: 'Switzerland', currency: 'EUR' },
  { code: 'CZ', name: 'Czechia', currency: 'EUR' },
  { code: 'DE', name: 'Germany', currency: 'EUR' },
  { code: 'DK', name: 'Denmark', currency: 'EUR' },
  { code: 'EE', name: 'Estonia', currency: 'EUR' },
  { code: 'ES', name: 'Spain', currency: 'EUR' },
  { code: 'FI', name: 'Finland', currency: 'EUR' },
  { code: 'FR', name: 'France', currency: 'EUR' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP' },
  { code: 'GR', name: 'Greece', currency: 'EUR' },
  { code: 'IE', name: 'Ireland', currency: 'EUR' },
  { code: 'IT', name: 'Italy', currency: 'EUR' },
  { code: 'LT', name: 'Lithuania', currency: 'EUR' },
  { code: 'LU', name: 'Luxembourg', currency: 'EUR' },
  { code: 'LV', name: 'Latvia', currency: 'EUR' },
  { code: 'NL', name: 'Netherlands', currency: 'EUR' },
  { code: 'NO', name: 'Norway', currency: 'EUR' },
  { code: 'NZ', name: 'New Zealand', currency: 'USD' },
  { code: 'PL', name: 'Poland', currency: 'EUR' },
  { code: 'PT', name: 'Portugal', currency: 'EUR' },
  { code: 'SE', name: 'Sweden', currency: 'EUR' },
  { code: 'SI', name: 'Slovenia', currency: 'EUR' },
  { code: 'US', name: 'United States', currency: 'USD' },
]

export const countryName = (code: string): string =>
  COUNTRIES.find((country) => country.code === code)?.name ?? code
