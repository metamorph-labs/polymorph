import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { buildRegistry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { GENERATED } from './contracts'
import { KOTLIN_GENERATED } from './kotlin'
import { camel, renderedMembers, UNIONS, type NativePlatform } from './mapping'
import { branches, isKeyword, parseType } from './typescript-type'

/**
 * The law of plain values: an app passes its own state to a member as it is.
 *
 * - No type in a generated contract has two levels of optionality: no `T??`
 *   in Swift, and no wrapper around a nullable type in Kotlin.
 * - A controlled value that takes `null` (Select's `value`) is stored as
 *   `PMHeld`, and a call reaches it through two initialisers, or two
 *   composables: one without `value`, where the member holds its own, and one
 *   that takes `value` as the one optional, required, where the app holds it.
 * - A value whose type another prop decides (Slider's `range`) is taken as its
 *   case's own type, in initialisers of that case, which set the prop.
 * - No initialiser or composable takes a `PMHeld`, or a moded member's union:
 *   those are what the props store, never what a call writes.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry = buildRegistry(ROOT)
const read = (path: string) => readFileSync(resolve(ROOT, path), 'utf8')
const swift = read(`${GENERATED}/Contracts.swift`)
const kotlin = read(`${KOTLIN_GENERATED}/Contracts.kt`)
const members = read(`${KOTLIN_GENERATED}/Members.kt`)

interface Callable {
  /** The props struct it writes. */
  struct: string
  params: { label: string; type: string; defaulted: boolean }[]
}

/** Every Swift initialiser of a props struct. */
function swiftInits(): Callable[] {
  const found: Callable[] = []
  const lines = swift.split('\n')
  let struct = ''
  for (let at = 0; at < lines.length; at += 1) {
    const opened = /^public struct (\w+)/.exec(lines[at] as string)
    if (opened !== null) struct = opened[1] as string
    if (lines[at] !== '  public init(') continue
    const params: Callable['params'] = []
    for (at += 1; at < lines.length && lines[at] !== '  ) {'; at += 1) {
      const param = /^ {4}`?(\w+)`?: (?:@escaping )?(.+?)( = nil)?,?$/.exec(lines[at] as string)
      if (param !== null) {
        params.push({ label: param[1] as string, type: param[2] as string, defaulted: !!param[3] })
      }
    }
    found.push({ struct, params })
  }
  return found
}

/** Every composable `Members.kt` declares, with the props class its body draws. */
function composables(): Callable[] {
  const found: Callable[] = []
  const lines = members.split('\n')
  for (let at = 0; at < lines.length; at += 1) {
    if (!/^fun (?:<[^>]*> )?PM\w+\($/.test(lines[at] as string)) continue
    const params: Callable['params'] = []
    for (at += 1; at < lines.length && lines[at] !== ') {'; at += 1) {
      const param = /^ {4}`?(\w+)`?: (.+?)( = null)?,$/.exec(lines[at] as string)
      if (param !== null) {
        params.push({ label: param[1] as string, type: param[2] as string, defaulted: !!param[3] })
      }
    }
    const struct = /\.Render\w*\((PM\w+)/.exec(lines[at + 1] ?? '')?.[1] ?? ''
    found.push({ struct, params })
  }
  return found
}

const CALLS: Record<NativePlatform, Callable[]> = { ios: swiftInits(), android: composables() }

/** The members whose `value` takes `null` beside a `defaultValue`: the held ones. */
function heldMembers(platform: NativePlatform): string[] {
  return renderedMembers(registry, platform)
    .filter((member) => {
      const value = member.props.find((prop) => prop.name === 'value')
      if (value === undefined || !member.props.some((prop) => prop.name === 'defaultValue')) {
        return false
      }
      return (
        (value.optional ||
          branches(parseType(value.type)).some((b) => isKeyword(b, 'undefined'))) &&
        branches(parseType(value.type)).some((branch) => isKeyword(branch, 'null'))
      )
    })
    .map((member) => member.name)
}

/** The members with a value whose type a mode prop decides, and the union each stores. */
function modedMembers(platform: NativePlatform): { member: string; union: string }[] {
  return renderedMembers(registry, platform).flatMap((member) =>
    Object.entries(UNIONS).flatMap(([name, union]) => {
      if (union.mode === undefined) return []
      const mode = member.props.some((prop) => union.mode?.props.includes(prop.name))
      const value = member.props.find((prop) => prop.name === 'value')
      const takes =
        value !== undefined &&
        union.cases.every((entry) => value.type.split(' | ').includes(entry.type))
      return mode && takes ? [{ member: member.name, union: `PM${name}` }] : []
    }),
  )
}

describe('a controlled value', () => {
  it('has one level of optionality in every generated type', () => {
    expect(swift.match(/[\w>\])]\?\?/g) ?? []).toEqual([])
    expect(kotlin).not.toMatch(/PMSome|\?\?/)
    expect(members).not.toMatch(/PMSome|\?\?/)
  })

  it('is never what a call writes as a wrapper: no initialiser or composable takes a PMHeld', () => {
    for (const [platform, calls] of Object.entries(CALLS)) {
      const wrapped = calls.flatMap((call) =>
        call.params
          .filter((param) => param.type.includes('PMHeld'))
          .map((p) => `${call.struct}.${p.label}`),
      )
      expect(wrapped, platform).toEqual([])
    }
  })

  for (const platform of ['ios', 'android'] as const) {
    it(`that takes null is held, and called with or without its value, on ${platform}`, () => {
      const held = heldMembers(platform)
      expect(held.length).toBeGreaterThan(10)
      for (const member of held) {
        const stored = platform === 'ios' ? swift : kotlin
        expect(stored, member).toMatch(
          new RegExp(
            platform === 'ios'
              ? `public struct PM${member}Props[^]*?public var value: PMHeld<[^>]+\\?>\\n`
              : `data class PM${member}Props\\([^]*?val value: PMHeld<[^>]+\\?> = PMHeld\\.Member,`,
          ),
        )
        const calls = CALLS[platform].filter((call) => call.struct === `PM${member}Props`)
        const without = calls.filter(
          (call) => !call.params.some((param) => param.label === 'value'),
        )
        const withValue = calls.filter((call) =>
          call.params.some(
            (param) => param.label === 'value' && !param.defaulted && /\?$/.test(param.type),
          ),
        )
        expect([without.length, withValue.length], member).toEqual([1, 1])
      }
    })

    it(`whose type a mode decides is taken as its case's own type, on ${platform}`, () => {
      const moded = modedMembers(platform)
      expect(moded.map((entry) => entry.member).sort()).toEqual([
        'Accordion',
        'ChoiceCard',
        'Slider',
      ])
      for (const { member, union } of moded) {
        const calls = CALLS[platform].filter((call) => call.struct === `PM${member}Props`)
        const mode = registry.components
          .find((component) => component.name === member)
          ?.props.find((prop) => UNIONS[union.slice(2)]?.mode?.props.includes(prop.name))
        expect(calls.length, member).toBe(4)
        for (const call of calls) {
          expect(
            call.params.filter((param) => param.type.includes(union)),
            member,
          ).toEqual([])
          expect(
            call.params.some((param) => param.label === camel(mode?.name ?? '')),
            member,
          ).toBe(false)
        }
      }
    })
  }
})
