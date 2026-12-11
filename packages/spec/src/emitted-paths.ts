import type { Diagnostic } from '@polymorph/rules/verify'
import type { Framework } from '@polymorph/registry/frameworks'

import { angularMemberSelector } from './emit-angular'
import {
  branchesOf,
  isEach,
  isElement,
  isObjectValue,
  isWhen,
  type ScreenSpec,
  type SpecElement,
  type SpecValue,
} from './schema'
import type { SpecFault } from './validate'

/**
 * Where in a spec a red rule's report on the emitted file belongs.
 *
 * The red rules run over the file a spec emits, and they report a line and a
 * column of it. The author never sees that file, so a report is moved back to
 * the element of the spec it is about: the innermost member's element around
 * the place the rule reports. The file is read for its member tags alone, so
 * the reader works on every web framework's markup (`<Button`, `<Tabs.List`,
 * `<pm-tabs-list`). A tag is matched to the spec element of the same member by
 * its order among the elements of that member, and, when the counts disagree,
 * by the string values its opening tag holds. A report no element can be
 * found for stays at `$.root`, with its place in the emitted file.
 */
export function emittedFaults(
  spec: ScreenSpec,
  code: string,
  diagnostics: readonly Diagnostic[],
  framework: Framework = 'react',
): SpecFault[] {
  const elements = specElements(spec)
  const names = new Map<string, string>()
  for (const { element } of elements)
    names.set(tagOf(element.component, framework), element.component)
  const tags = memberTags(code, names)
  const starts = lineStarts(code)

  return diagnostics.map((diagnostic) => {
    const offset = offsetOf(starts, diagnostic.line, diagnostic.column)
    const tag = innermost(tags, offset)
    const placed = tag === undefined ? undefined : pathOf(tag, tags, elements)
    const prop =
      tag === undefined || placed === undefined ? null : propAt(tag, offset, placed.element)
    const path =
      placed === undefined
        ? undefined
        : prop === null
          ? placed.path
          : `${placed.path}.props.${prop}`
    const said = `${diagnostic.rule}: ${diagnostic.message}`
    return path === undefined
      ? {
          path: '$.root',
          message: `the emitted screen breaks ${said} (at ${diagnostic.line}:${diagnostic.column} of the emitted file)`,
        }
      : { path, message: `the emitted screen breaks ${said}` }
  })
}

/** One element of the spec, with its path. */
interface Placed {
  readonly element: SpecElement
  readonly path: string
}

/**
 * The spec's elements in the order the emitters write them: an element, then
 * the elements in its props in the order they are written, then its children.
 */
function specElements(spec: ScreenSpec): Placed[] {
  const found: Placed[] = []
  const value = (written: SpecValue, path: string): void => {
    if (Array.isArray(written)) {
      written.forEach((item, index) => value(item, `${path}[${index}]`))
    } else if (isObjectValue(written)) {
      for (const [key, field] of Object.entries(written.$object)) value(field, `${path}.${key}`)
    } else if (isEach(written)) {
      value(written.element, `${path}.element`)
    } else if (isWhen(written)) {
      for (const [key, branch] of branchesOf(written)) value(branch, `${path}.${key}`)
    } else if (isElement(written)) {
      element(written, path)
    }
  }
  const element = (written: SpecElement, path: string): void => {
    found.push({ element: written, path })
    for (const [name, held] of Object.entries(written.props ?? {})) {
      value(held, `${path}.props.${name}`)
    }
    ;(written.children ?? []).forEach((child, index) => value(child, `${path}.children[${index}]`))
  }
  element(spec.root, '$.root')
  return found
}

/** The tag a framework's emitted file writes for a member or a part. */
const tagOf = (component: string, framework: Framework): string =>
  framework === 'angular' ? angularMemberSelector(component) : component

/** A member's tag in the emitted file: where it opens, where it ends, and its opening tag's text. */
interface Tag {
  readonly component: string
  readonly start: number
  end: number
  readonly opening: string
}

/**
 * The member tags of an emitted file, each with the span it covers. A tag
 * opens at `<Name` and its opening tag ends at the first `>` outside quotes and
 * braces. One that ends `/>` covers its opening tag; another covers up to its
 * `</Name`. Tags of other names (`template`, `ng-container`) are not read.
 */
function memberTags(code: string, names: ReadonlyMap<string, string>): Tag[] {
  const tags: Tag[] = []
  const open: Tag[] = []
  const pattern = /<(\/?)([A-Za-z][\w.-]*)/g
  for (let match = pattern.exec(code); match !== null; match = pattern.exec(code)) {
    const [, closing, name = ''] = match
    const component = names.get(name)
    if (component === undefined) continue
    if (closing === '/') {
      const index = open.map((tag) => tag.component).lastIndexOf(component)
      if (index === -1) continue
      const [tag] = open.splice(index)
      if (tag !== undefined) tag.end = match.index
      continue
    }
    const end = openingEnd(code, pattern.lastIndex)
    const tag: Tag = {
      component,
      start: match.index,
      end,
      opening: code.slice(match.index, end + 1),
    }
    tags.push(tag)
    if (code[end - 1] !== '/') open.push(tag)
    pattern.lastIndex = end
  }
  return tags
}

/** Where an opening tag that starts before `from` ends: its `>`, outside quotes and braces. */
function openingEnd(code: string, from: number): number {
  let depth = 0
  let quote: string | null = null
  for (let index = from; index < code.length; index += 1) {
    const character = code[index]
    if (quote !== null) {
      if (character === '\\') index += 1
      else if (character === quote) quote = null
    } else if (character === '"' || character === "'" || character === '`') {
      quote = character
    } else if (character === '{') {
      depth += 1
    } else if (character === '}') {
      depth = Math.max(0, depth - 1)
    } else if (character === '>' && depth === 0) {
      return index
    }
  }
  return code.length
}

/** The innermost tag whose span holds the offset. */
function innermost(tags: readonly Tag[], offset: number): Tag | undefined {
  let found: Tag | undefined
  for (const tag of tags) {
    if (tag.start <= offset && offset <= tag.end) {
      if (found === undefined || tag.start >= found.start) found = tag
    }
  }
  return found
}

/**
 * The spec path of the element a tag was emitted from. The tags of a member
 * and the spec's elements of that member are matched in order. When their
 * counts differ, an `$each` or a `$when` was written in a way that draws more
 * or fewer, so the strings each spec element holds pick the one whose values
 * the opening tag shows, and a tag that matches none or several has no path.
 */
function pathOf(tag: Tag, tags: readonly Tag[], elements: readonly Placed[]): Placed | undefined {
  const same = elements.filter(({ element }) => element.component === tag.component)
  const emitted = tags.filter((other) => other.component === tag.component)
  if (same.length === emitted.length) return same[emitted.indexOf(tag)]
  const shown = same.filter(({ element }) =>
    Object.values(element.props ?? {}).every(
      (value) => typeof value !== 'string' || tag.opening.includes(value),
    ),
  )
  return shown.length === 1 ? shown[0] : undefined
}

/**
 * The prop a report inside an opening tag is about: the attribute it falls in
 * (`label="#7c3aed"`, `:label`, `[label]`, `@click`, `(click)`), when the spec
 * element gives that prop. A report anywhere else is about the element.
 */
function propAt(tag: Tag, offset: number, element: SpecElement): string | null {
  const within = offset - tag.start
  if (within < 0 || within >= tag.opening.length) return null
  const written = [
    ...tag.opening.slice(0, within + 1).matchAll(/\s([:@]?)([[(]?)([A-Za-z][\w-]*)[\])]?=/g),
  ]
  const last = written[written.length - 1]
  if (last === undefined) return null
  const [, sigil = '', bracket = '', name = ''] = last
  const event = sigil === '@' || bracket === '('
  const prop = event ? `on${name.charAt(0).toUpperCase()}${name.slice(1)}` : name
  return prop in (element.props ?? {}) ? prop : null
}

/** The offset each line starts at. */
function lineStarts(code: string): number[] {
  const starts = [0]
  for (let index = 0; index < code.length; index += 1) {
    if (code[index] === '\n') starts.push(index + 1)
  }
  return starts
}

/** A one-based line and column, as an offset. */
const offsetOf = (starts: readonly number[], line: number, column: number): number =>
  (starts[line - 1] ?? 0) + Math.max(0, column - 1)
