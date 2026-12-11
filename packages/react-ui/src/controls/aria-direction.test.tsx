import { render } from '@testing-library/react'
import { I18nProvider, useLocale } from 'react-aria'
import { describe, expect, it } from 'vitest'

import { directedLocale } from './aria-direction'

/** The direction React Aria reads from a locale, as its own provider gives it. */
function readByReactAria(locale: string): string {
  function Probe() {
    return <output>{useLocale().direction}</output>
  }
  const { container, unmount } = render(
    <I18nProvider locale={locale}>
      <Probe />
    </I18nProvider>,
  )
  const read = container.textContent ?? ''
  unmount()
  return read
}

const READERS: [string, 'ltr' | 'rtl'][] = [
  ['en-US', 'ltr'],
  ['fr-FR', 'ltr'],
  ['ar-EG', 'rtl'],
  ['he-IL', 'rtl'],
]

/**
 * ColorInput's picker draws, takes a pointer and takes the arrows the way React Aria reads its
 * locale, so the locale it is given must be read the way the place around the member is, in this
 * browser. The browsers read a locale's direction differently (`aria-direction.ts`), so the law
 * asks React Aria in the browser it runs in.
 */
describe('directedLocale', () => {
  for (const [locale, localeDirection] of READERS) {
    for (const direction of ['ltr', 'rtl'] as const) {
      for (const page of [undefined, 'en', 'he']) {
        it(`gives React Aria a locale read ${direction} for a reader in ${locale}, page ${page ?? 'without lang'}`, () => {
          const tag = directedLocale(locale, localeDirection, direction, page)
          expect(readByReactAria(tag)).toBe(direction)
        })
      }
    }
  }

  it('keeps the reader’s locale where it is read the way the place is', () => {
    expect(directedLocale('en-US', 'ltr', 'ltr', 'ar')).toBe('en-US')
    expect(directedLocale('ar-EG', 'rtl', 'rtl', 'en')).toBe('ar-EG')
  })
})
