import { describe, expect, it } from 'vitest'

import { contentAddress, sourceDomain } from './address'
import { CONTENT_ADDRESS_CASES } from './address-cases'
import { safeHref } from './markdown/parse'
import { richTextHref } from './rich-text/href'

/**
 * The rule for an address from content (`address.ts`), and the callers that are only it:
 * Markdown's `safeHref` and a stored rich-text document's `richTextHref`. The run-time screen's
 * copy of the rule is held to the same table (`packages/screen/src/urls.test.ts`).
 */
describe('an address from content', () => {
  it('is allowed or refused as the shared table says, by every caller', () => {
    for (const { address, allowed } of CONTENT_ADDRESS_CASES) {
      const why = JSON.stringify(address)
      expect(contentAddress(address) !== null, why).toBe(allowed)
      expect(safeHref(address) !== null, why).toBe(allowed)
      expect(richTextHref(address) !== null, why).toBe(allowed)
    }
  })

  it('is returned without the spaces at its ends, and otherwise as written', () => {
    expect(contentAddress('  https://example.com/a  ')).toBe('https://example.com/a')
    expect(contentAddress('HTTPS://Example.com/A')).toBe('HTTPS://Example.com/A')
    expect(contentAddress('#total')).toBe('#total')
  })

  it('is refused when it is not text', () => {
    for (const value of [undefined, null, 7, ['https://example.com'], { href: '/a' }]) {
      expect(contentAddress(value)).toBeNull()
    }
  })

  it('turns a typed bare domain or email address into a link, and never a stored one', () => {
    expect(richTextHref('example.com', { typed: true })).toBe('https://example.com')
    expect(richTextHref(' a@example.com ', { typed: true })).toBe('mailto:a@example.com')
    expect(richTextHref('example.com')).toBeNull()
    expect(richTextHref('javascript:alert(1)', { typed: true })).toBeNull()
  })
})

describe('the domain a cited source shows', () => {
  const href = 'https://docs.example.org/webhooks/retries'

  it('is the application’s when it is the link’s host or a parent of it', () => {
    expect(sourceDomain(href, 'docs.example.org')).toBe('docs.example.org')
    expect(sourceDomain(href, 'example.org')).toBe('example.org')
    expect(sourceDomain('https://www.example.org/a', 'example.org')).toBe('example.org')
    expect(sourceDomain('https://example.org/a', 'www.example.org')).toBe('www.example.org')
    expect(sourceDomain('https://bücher.de/a', 'bücher.de')).toBe('bücher.de')
  })

  it('is the link’s own host when the application’s disagrees with it', () => {
    expect(sourceDomain('https://elsewhere.example.net/guide', 'docs.example.org')).toBe(
      'elsewhere.example.net',
    )
    // A child of the link's host names a place the link does not go.
    expect(sourceDomain('https://example.org/a', 'docs.example.org')).toBe('example.org')
    expect(sourceDomain('https://www.evil.example/a', 'example.org')).toBe('evil.example')
    expect(sourceDomain('https://notexample.org/a', 'example.org')).toBe('notexample.org')
    // A domain that reads as one host and names another.
    for (const written of [
      'example.org@evil.example',
      'example.org:pw@evil.example',
      'evil.example/example.org',
      'evil.example?example.org',
      'evil.example#example.org',
      'evil.example\\example.org',
      'example.org evil.example',
    ]) {
      expect(sourceDomain('https://evil.example/a', written)).toBe('evil.example')
    }
  })

  it('is the application’s when the source draws no link to disagree with', () => {
    expect(sourceDomain(undefined, 'example.org')).toBe('example.org')
    expect(sourceDomain('javascript:alert(1)', 'example.org')).toBe('example.org')
    expect(sourceDomain('/docs/retries', 'example.org')).toBe('example.org')
    expect(sourceDomain('mailto:a@example.org', 'example.org')).toBe('example.org')
  })

  it('is none when the application gives none', () => {
    expect(sourceDomain(href, undefined)).toBeUndefined()
  })
})
