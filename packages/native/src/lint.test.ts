import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { LINT_GENERATOR, LINT_TABLES, lintTables } from './lint'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const read = (path: string) => readFileSync(resolve(ROOT, path), 'utf8')

const SWIFT_RULES = 'platforms/ios/Lint/Sources/PolymorphLintRules/Rules.swift'
const KOTLIN_ISSUES = 'platforms/android/lint/src/main/kotlin/dev/polymorph/lint/Issues.kt'
const KOTLIN_CHECKS =
  'platforms/android/lint/src/main/kotlin/dev/polymorph/lint/PolymorphDetector.kt'

/**
 * The rules with no web twin. The web fails an undeclared exception in `pnpm inventory`, not in
 * a lint rule, and lists the declared ones there; a native build has no inventory step, so the
 * native rules report both.
 */
const NATIVE_ONLY = ['declared-exception', 'no-undeclared-exceptions']

/** The web's red rules, by name, from the ladder that lists every one (`packages/rules/src/ladder.ts`). */
const webRules = () =>
  [...read('packages/rules/src/ladder.ts').matchAll(/'polymorph\/([a-z-]+)'/g)].map(
    (match) => match[1] as string,
  )

const swiftRules = () =>
  [...read(SWIFT_RULES).matchAll(/Rule\(\s*name: "([a-z-]+)"/g)].map((match) => match[1] as string)

const kotlinRules = () =>
  [...read(KOTLIN_ISSUES).matchAll(/PolymorphRule\(\s*"([a-z-]+)"/g)].map(
    (match) => match[1] as string,
  )

describe('the native red rules', () => {
  it(`read icon tables that are what \`${LINT_GENERATOR}\` writes from design/icons.json`, () => {
    for (const [path, text] of Object.entries(lintTables(ROOT))) expect(read(path), path).toBe(text)
    expect(Object.keys(lintTables(ROOT))).toEqual(Object.values(LINT_TABLES))
  })

  // A rule is the same decision on every platform, so it has one name everywhere it is read.
  it('are the same rules on iOS and Android, each named as its web twin', () => {
    const swift = swiftRules()
    const kotlin = kotlinRules()
    expect(swift.length).toBeGreaterThan(5)
    expect(kotlin.filter((name) => name !== 'declared-exception')).toEqual(swift)
    const web = new Set(webRules())
    for (const name of new Set([...swift, ...kotlin]))
      expect(web.has(name) || NATIVE_ONLY.includes(name), name).toBe(true)
  })

  // A report that names a member a platform does not have sends its reader nowhere.
  it('name in their reports only members the platform has', () => {
    const named = (path: string) =>
      new Set([...read(path).matchAll(/`PM([A-Z][A-Za-z]+)`/g)].map((match) => match[1] as string))
    const members = (platform: string) =>
      Object.entries(
        (
          JSON.parse(read(`design/platforms/${platform}.json`)) as {
            members: Record<string, { status: string }>
          }
        ).members,
      )
        .filter(([, entry]) => entry.status !== 'absent')
        .map(([name]) => name)
    const ios = new Set(members('ios'))
    for (const name of named(SWIFT_RULES)) expect(ios.has(name), `PM${name} on iOS`).toBe(true)
    const android = new Set(members('android'))
    for (const path of [KOTLIN_ISSUES, KOTLIN_CHECKS])
      for (const name of named(path)) expect(android.has(name), `PM${name} on Android`).toBe(true)
  })
})
