import type { Screen } from '@polymorph/project'

/**
 * A screen as the rebuild law compares it (`rebuild.fixture.tsx`): its file with every lasting id
 * replaced by the place it has. A screen rebuilt through Studio's page gets new ids for its
 * elements, placed blocks and states, so two screens built the same way are equal here whatever
 * ids they were given, and a difference names a place on the screen.
 *
 * Elements and placed blocks are numbered in the order a walk meets them, with each element's keys
 * in sorted order, nested value forms included (`#0` is the root); states are numbered in their order (`state#0`), and an element's `states`
 * names them by those numbers. The screen's own id is left out. Keys are compared in any order,
 * as the project's files write them in a fixed one.
 */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The screen with its ids replaced by their places, keys sorted. */
export function positional(screen: Screen): unknown {
  // Numbered in an order that does not hang on the order a file writes its keys in.
  const nodes = new Map<string, string>()
  const number = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) number(item)
      return
    }
    if (!isRecord(value)) return
    const isNode =
      typeof value['id'] === 'string' &&
      (typeof value['component'] === 'string' || typeof value['$block'] === 'string')
    if (isNode) nodes.set(value['id'] as string, `#${String(nodes.size)}`)
    for (const key of Object.keys(value).sort()) number(value[key])
  }
  number(screen.root)
  const states = new Map(
    (screen.states ?? []).map((state, index) => [state.id, `state#${String(index)}`]),
  )
  const walk = (value: unknown, key: string | null, inElement: boolean): unknown => {
    if (Array.isArray(value)) {
      // An element's `states` lists the states it shows in, by id.
      if (key === 'states' && inElement) {
        return value.map((id) => (typeof id === 'string' ? (states.get(id) ?? id) : id))
      }
      return value.map((item) => walk(item, null, false))
    }
    if (!isRecord(value)) return value
    const element = typeof value['component'] === 'string' || typeof value['$block'] === 'string'
    const out: Record<string, unknown> = {}
    for (const name of Object.keys(value).sort()) {
      const field = value[name]
      if (name === 'id' && typeof field === 'string') {
        out[name] = nodes.get(field) ?? states.get(field) ?? field
      } else {
        out[name] = walk(field, name, element)
      }
    }
    return out
  }
  const { id: _id, ...rest } = screen
  return walk(rest, null, false)
}

/** A value in a difference's line: its JSON, cut short. */
function shown(value: unknown): string {
  if (value === undefined) return 'nothing'
  const text = JSON.stringify(value)
  return text.length > 120 ? `${text.slice(0, 119)}…` : text
}

/**
 * Where two values differ, each as a line `path: expected … built …`, at most `limit` of them, in
 * document order. Empty when they are equal.
 */
export function differences(expected: unknown, built: unknown, limit = 12): string[] {
  const found: string[] = []
  const walk = (a: unknown, b: unknown, path: string) => {
    if (found.length >= limit) return
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
        walk(a[index], b[index], `${path}[${String(index)}]`)
      }
      return
    }
    if (isRecord(a) && isRecord(b)) {
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
      for (const key of keys) walk(a[key], b[key], `${path}.${key}`)
      return
    }
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      found.push(`${path}: expected ${shown(a)}, built ${shown(b)}`)
    }
  }
  walk(expected, built, '$')
  return found
}
