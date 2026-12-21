import { isActionType } from './action-type'
import {
  admitsNull,
  dataMisfit,
  readDataType,
  type DataMisfit,
  type SpecDataType,
} from './data-type'
import type { ScreenSpec } from './schema'

/**
 * A screen's states' data, read against the types it fills. The validator collects the props
 * bound to data as it walks the tree, and calls this with them when a caller passes it as a judge
 * (`SpecJudges.stateData` in `validate.ts`), so the type reader is loaded only where states are
 * checked: by the root entry and a design project's check, not by a page that checks what a model
 * writes.
 */

/** The items of the enclosing `$each`es, by name, each with the list it repeats over. */
type Scope = ReadonlyMap<string, { list: string }>

/** Long enough to recognise what was written, short enough to stay one line of a fault. */
function abbreviated(text: string): string {
  const flat = text.replace(/\s+/g, ' ')
  return flat.length <= 60 ? flat : `${flat.slice(0, 57)}…`
}

/** A prop bound to data: the member, the prop as the registry types it, and the path it reads. */
export interface Bound {
  component: string
  prop: { readonly name: string; readonly type: string; readonly optional: boolean }
  binding: string
  /** The items of the enclosing `$each`es, by name, so a path into an item reads the list. */
  scope: Scope
}

/** The check a caller hands the validator (`SpecJudges.stateData`): `checkStateData`. */
export type StateDataJudge = (
  spec: ScreenSpec,
  bound: readonly Bound[],
  dataTypes: readonly SpecDataType[],
  faults: { path: string; message: string }[],
) => void

/** The most values one binding is read at in one state's data: a list's items, through each list. */
const MAX_BOUND_VALUES = 1000

/** A path into a state's data, as a fault writes it below `$.states[n].data`. */
const dataPath = (at: readonly (string | number)[]): string =>
  at.map((step) => (typeof step === 'number' ? `[${step}]` : `.${step}`)).join('')

/** A value as a fault quotes it. */
const shownValue = (value: unknown): string =>
  `\`${abbreviated(JSON.stringify(value) ?? 'undefined')}\``

/**
 * The values a binding reads in a state's data, each with its path: the input's value and the
 * fields below it, or, for a path into an `$each`'s item, the field of each item of the list.
 */
function boundValues(
  binding: string,
  scope: Scope,
  data: Readonly<Record<string, unknown>>,
  depth = 0,
): { value: unknown; at: (string | number)[] }[] {
  const [head = binding, ...rest] = binding.split('.')
  const read = (value: unknown, at: (string | number)[]) => {
    let held = value
    const path = [...at]
    for (const key of rest) {
      if (typeof held !== 'object' || held === null || Array.isArray(held)) return []
      if (!Object.hasOwn(held, key)) return []
      held = (held as Record<string, unknown>)[key]
      path.push(key)
    }
    return [{ value: held, at: path }]
  }
  const item = scope.get(head)
  if (item !== undefined) {
    if (depth > MAX_DEPTH_OF_LISTS) return []
    const outer = new Map(scope)
    outer.delete(head)
    return boundValues(item.list, outer, data, depth + 1)
      .flatMap(({ value, at }) =>
        Array.isArray(value) ? value.flatMap((each, index) => read(each, [...at, index])) : [],
      )
      .slice(0, MAX_BOUND_VALUES)
  }
  if (!Object.hasOwn(data, head)) return []
  return read(data[head], [head])
}

/** How many `$each`es a binding is read through. */
const MAX_DEPTH_OF_LISTS = 16

/**
 * Each state's data, read against the types it fills. A state's value for an input is read
 * against the input's type, and the value a prop is bound to is read against the prop's type, as
 * the compiler reads the emitted states constant and the member reads the value it is handed.
 * A `null` where an input or a field that may be left out takes no `null` is read as left out:
 * the picture draws the prop's default and the emitted constant leaves it out (`absentNulls`).
 * Named data types are read from the vocabulary's `dataTypes`; a type the reader cannot read
 * takes any value.
 */
export function checkStateData(
  spec: ScreenSpec,
  bound: readonly Bound[],
  dataTypes: readonly SpecDataType[],
  faults: { path: string; message: string }[],
): void {
  const states = spec.states ?? []
  if (states.length === 0) return
  const inputs = new Map(spec.inputs.map((input) => [input.name, input]))
  states.forEach((state, index) => {
    if (typeof state.data !== 'object' || state.data === null) return
    const base = `$.states[${index}].data`
    const named = `“${abbreviated(state.name)}”`
    const reported = new Set<string>()
    const report = (at: readonly (string | number)[], message: string) => {
      const path = `${base}${dataPath(at)}`
      if (reported.has(path)) return
      reported.add(path)
      faults.push({ path, message })
    }
    const said = (misfit: DataMisfit, at: readonly (string | number)[], whose: string) => {
      const where = `\`${dataPath(at).slice(1)}\``
      if (misfit.holds === undefined) {
        return `the state ${named} leaves out ${where}, which ${whose} requires (${misfit.wants}) — give it a value`
      }
      if (misfit.wants.startsWith('no field')) {
        return `the state ${named} holds ${where}, and ${whose} has no such field — remove it from the state`
      }
      return `the state ${named} holds ${shownValue(misfit.holds)} at ${where}, and ${whose} wants ${misfit.wants} there — change the value, or leave it out`
    }
    for (const [name, value] of Object.entries(state.data)) {
      const input = inputs.get(name)
      // A key that names no input, or an action, is `checkStates`' fault.
      if (input === undefined || isActionType(input.type)) continue
      const shape = readDataType(input.type, dataTypes)
      // A null for a whole input whose type takes none leaves the input out of the state.
      if (value === null && !admitsNull(shape)) continue
      const misfit = dataMisfit(value, shape)
      if (misfit === null) continue
      const at = [name, ...misfit.at]
      report(at, said(misfit, at, `the input \`${name}\`, \`${abbreviated(input.type)}\`,`))
    }
    for (const place of bound) {
      const shape = readDataType(place.prop.type, dataTypes)
      for (const { value, at } of boundValues(place.binding, place.scope, state.data)) {
        if (value === undefined) continue
        if (value === null && place.prop.optional && !admitsNull(shape)) continue
        const misfit = dataMisfit(value, shape)
        if (misfit === null) continue
        const where = [...at, ...misfit.at]
        report(
          where,
          said(
            misfit,
            where,
            `\`${place.component}\`’s \`${place.prop.name}\`, which it is bound to,`,
          ),
        )
      }
    }
  })
}
