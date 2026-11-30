import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { buildRegistry, type RegistryProp } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { GENERATED } from './contracts'
import { KOTLIN_GENERATED } from './kotlin'
import { camel, renderedMembers, type NativeMember, type NativePlatform } from './mapping'
import { specPropOrder } from '../../rules/src/spec-api'

/**
 * The order law: every generated initialiser, constructor and composable takes
 * a member's props in one order, the same on both platforms. A page
 * archetype's `loadStatus` and `onRetry` come first and `children` last.
 * Between them the props the web's type requires come before the optional
 * ones, and each group is in the order the member's spec names its props in
 * its API section, the props it does not name after those it does, by name.
 * `appearance` stands where the first of `variant` and `tone` does.
 *
 * The order is read here from the spec's own text, not from the registry's
 * `specOrder`, so a registry that read the spec wrongly fails this law too.
 * Swift's initialiser labels must be written in declaration order, so the
 * order is API: a change to a spec's table moves an argument in every call.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry = buildRegistry(ROOT)

/** Each struct's parameter lists, one per initialiser or constructor, by struct name. */
function swiftParameters(source: string): Map<string, string[][]> {
  const structs = new Map<string, string[][]>()
  const lines = source.split('\n')
  for (let at = 0; at < lines.length; at += 1) {
    const struct = /^public struct (\w+)(?:<[^>]*>)? \{$/.exec(lines[at] as string)
    if (struct === null) continue
    const shapes: string[][] = []
    for (at += 1; at < lines.length && lines[at] !== '}'; at += 1) {
      if (lines[at] !== '  public init(') continue
      const labels: string[] = []
      for (at += 1; at < lines.length && lines[at] !== '  ) {'; at += 1) {
        const param = /^ {4}`?(\w+)`?: /.exec(lines[at] as string)
        if (param !== null) labels.push(param[1] as string)
      }
      shapes.push(labels)
    }
    structs.set(struct[1] as string, shapes)
  }
  return structs
}

function kotlinParameters(source: string): Map<string, string[][]> {
  const structs = new Map<string, string[][]>()
  const lines = source.split('\n')
  for (let at = 0; at < lines.length; at += 1) {
    const struct = /^data class (\w+)(?:<[^>]*>)?\($/.exec(lines[at] as string)
    if (struct === null) continue
    const labels: string[] = []
    for (at += 1; at < lines.length && !/^\)/.test(lines[at] as string); at += 1) {
      const param = /^ {4}val `?(\w+)`?: /.exec(lines[at] as string)
      if (param !== null) labels.push(param[1] as string)
    }
    structs.set(struct[1] as string, [labels])
  }
  return structs
}

/** A member's structs, the root's and each part's, with the registry's props each holds. */
function structsOf(member: NativeMember): { name: string; part: string; props: RegistryProp[] }[] {
  const parts = new Map<string, RegistryProp[]>([['', []]])
  for (const prop of member.props) {
    const dot = prop.name.lastIndexOf('.')
    const part = dot === -1 ? '' : prop.name.slice(0, dot)
    parts.set(part, [...(parts.get(part) ?? []), { ...prop, name: prop.name.slice(dot + 1) }])
  }
  return [...parts].map(([part, props]) => ({
    name: `PM${member.name}${part.replace(/\./g, '')}Props`,
    part,
    props,
  }))
}

/** Whether `labels` are in the contract's order for a struct of `member`. */
function outOfOrder(
  member: NativeMember,
  part: string,
  props: readonly RegistryProp[],
  labels: readonly string[],
): string | null {
  const spec = member.spec === null ? '' : readFileSync(resolve(ROOT, member.spec), 'utf8')
  const partNames = [
    ...new Set(
      member.props
        .filter((prop) => prop.name.includes('.'))
        .map((prop) => prop.name.slice(0, prop.name.indexOf('.'))),
    ),
  ]
  const named = (member.spec === null ? [] : specPropOrder(spec, member.name, partNames))
    .filter((name) => (part === '' ? !name.includes('.') : name.startsWith(`${part}.`)))
    .map((name) => camel(part === '' ? name : name.slice(part.length + 1)))
  const optional = new Map(props.map((prop) => [camel(prop.name), prop.optional]))
  const place = (label: string): number => {
    const at = (name: string) => (named.includes(name) ? named.indexOf(name) : Infinity)
    return label === 'appearance' ? Math.min(at('variant'), at('tone')) : at(label)
  }
  const group = (label: string): number => {
    if (part === '' && label === 'loadStatus') return 0
    if (part === '' && label === 'onRetry') return 1
    if (label === 'children') return 4
    return optional.get(label) === false ? 2 : 3
  }
  for (let index = 1; index < labels.length; index += 1) {
    const a = labels[index - 1] as string
    const b = labels[index] as string
    const order =
      group(a) - group(b) ||
      (place(a) === place(b) ? 0 : place(a) < place(b) ? -1 : 1) ||
      (a < b ? -1 : a > b ? 1 : 0)
    if (order > 0) return `\`${b}\` comes after \`${a}\``
  }
  return null
}

const PLATFORMS: { platform: NativePlatform; file: string; read: typeof swiftParameters }[] = [
  { platform: 'ios', file: `${GENERATED}/Contracts.swift`, read: swiftParameters },
  { platform: 'android', file: `${KOTLIN_GENERATED}/Contracts.kt`, read: kotlinParameters },
]

describe('the order of a member’s props in its generated initialisers', () => {
  for (const { platform, file, read } of PLATFORMS) {
    it(`is the contract order on ${platform}: the spec’s, required first, children last`, () => {
      const structs = read(readFileSync(resolve(ROOT, file), 'utf8'))
      const faults: string[] = []
      let checked = 0
      for (const member of renderedMembers(registry, platform)) {
        for (const { name, part, props } of structsOf(member)) {
          for (const labels of structs.get(name) ?? []) {
            checked += 1
            const fault = outOfOrder(member, part, props, labels)
            if (fault !== null) faults.push(`${name}: ${fault}`)
          }
        }
      }
      expect(checked).toBeGreaterThan(100)
      expect(faults).toEqual([])
    })
  }

  it('takes a prop the spec names before one it does not, and holds a row’s props in its order', () => {
    const slider = renderedMembers(registry, 'ios').find((member) => member.name === 'Slider')
    expect(slider?.specOrder.slice(0, 4)).toEqual(['value', 'defaultValue', 'onChange', 'onCommit'])
    const button = renderedMembers(registry, 'ios').find((member) => member.name === 'Button')
    const labels = swiftParameters(
      readFileSync(resolve(ROOT, `${GENERATED}/Contracts.swift`), 'utf8'),
    ).get('PMButtonProps')?.[0]
    // `label` is the one prop Button's type requires, so it leads; `variant` and `tone` are one
    // `appearance`, where the spec's table names `variant`.
    expect(labels?.slice(0, 3)).toEqual(['label', 'appearance', 'size'])
    expect(button?.specOrder.indexOf('variant')).toBe(0)
  })
})
