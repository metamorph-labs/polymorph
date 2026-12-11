import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { CONTENT_ADDRESS_CASES } from '../../engine/src/address-cases'

/**
 * The native ports of the engine's rule for an address from content (`PolymorphUI+Addresses.swift`,
 * `PolymorphUIAddresses.kt`) are tested on their platforms against a copy of the engine's table
 * of cases (`packages/engine/src/address-cases.ts`). This law reads the two copies from the
 * platforms' test sources and holds each to the table, case for case and in order, so a case
 * added to the engine's table fails here until both platforms test it.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const SWIFT = 'platforms/ios/Tests/PolymorphUITests/ContentAddressTests.swift'
const KOTLIN = 'platforms/android/ui/src/test/kotlin/dev/polymorph/ui/ContentAddressTest.kt'

/** The text of a Swift string literal's body: `\t`, `\n`, `\r`, `\0`, `\\`, `\"` and `\u{…}`. */
function swiftText(body: string): string {
  return body.replace(/\\(u\{([0-9a-fA-F]+)\}|[tnr0\\"])/g, (_, escape: string, code?: string) => {
    if (code !== undefined) return String.fromCodePoint(parseInt(code, 16))
    return { t: '\t', n: '\n', r: '\r', '0': '\u0000', '\\': '\\', '"': '"' }[escape] ?? escape
  })
}

/** The text of a Kotlin string literal's body: `\t`, `\n`, `\r`, `\\`, `\"`, `\$` and `\uXXXX`. */
function kotlinText(body: string): string {
  return body.replace(/\\(u([0-9a-fA-F]{4})|[tnr\\"$])/g, (_, escape: string, code?: string) => {
    if (code !== undefined) return String.fromCharCode(parseInt(code, 16))
    return { t: '\t', n: '\n', r: '\r', '\\': '\\', '"': '"', $: '$' }[escape] ?? escape
  })
}

/** The source between the list's opening line and the first line that closes it. */
function list(source: string, opening: string, closing: RegExp): string {
  const start = source.indexOf(opening)
  expect(start, opening).toBeGreaterThan(-1)
  const rest = source.slice(start + opening.length)
  const end = rest.search(closing)
  expect(end, String(closing)).toBeGreaterThan(-1)
  return rest.slice(0, end)
}

const LITERAL = String.raw`"((?:[^"\\]|\\.)*)"`

describe('the native ports test the engine’s table of address cases', () => {
  const table = CONTENT_ADDRESS_CASES.map(({ address, allowed }) => ({ address, allowed }))

  it('in Swift, case for case', () => {
    const source = readFileSync(resolve(ROOT, SWIFT), 'utf8')
    const body = list(source, 'private let cases: [(String, Bool)] = [', /\n {2}\]/)
    const cases = [...body.matchAll(new RegExp(String.raw`\(${LITERAL}, (true|false)\)`, 'g'))].map(
      (match) => ({ address: swiftText(match[1] ?? ''), allowed: match[2] === 'true' }),
    )
    expect(cases).toEqual(table)
  })

  it('in Kotlin, case for case', () => {
    const source = readFileSync(resolve(ROOT, KOTLIN), 'utf8')
    const body = list(source, 'listOf(', /\n {8}\)/)
    const cases = [...body.matchAll(new RegExp(String.raw`${LITERAL} to (true|false)`, 'g'))].map(
      (match) => ({ address: kotlinText(match[1] ?? ''), allowed: match[2] === 'true' }),
    )
    expect(cases).toEqual(table)
  })
})
