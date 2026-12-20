import type { Drawn, Screen, ScreenNode } from '@polymorph/screen/walk'

/**
 * How a screen frame draws a design project's assets from their bytes.
 *
 * The frame is sent each asset's bytes and makes a `blob:` address for it. The run-time walk
 * refuses a `blob:` address, as it refuses every scheme that shows content the application did
 * not write (`@polymorph/screen`'s `urls.ts`), and that refusal is right for a document a model
 * writes. So the walk is given a path for each asset, which it accepts, and the drawing is given
 * the `blob:` address in its place. The path is the asset's id under `PATH_PREFIX`. Only text the
 * frame itself put there is replaced, and only by an address the frame made from the host's bytes.
 * The document cannot reach a `blob:` address of its own through this.
 */

/** The folder the walk is told each asset is in. No server serves it. */
export const PATH_PREFIX = '/studio-asset/'

/** The path the walk is given for an asset, by its id. */
export const assetPath = (id: string): string => `${PATH_PREFIX}${encodeURIComponent(id)}`

/** Each asset's path, by its id, as the walk's `assets` option takes them. */
export function assetPaths(ids: Iterable<string>): Record<string, string> {
  const paths: Record<string, string> = {}
  for (const id of ids) Object.defineProperty(paths, id, { value: assetPath(id), enumerable: true })
  return paths
}

/** A value with each asset path in it replaced by its address. */
function replaced(value: unknown, addresses: ReadonlyMap<string, string>): unknown {
  if (typeof value === 'string') return addresses.get(value) ?? value
  if (Array.isArray(value)) {
    const items = value.map((item) => replaced(item, addresses))
    return items.every((item, index) => item === value[index]) ? value : items
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    let changed = false
    const entries = Object.entries(value).map(([key, item]) => {
      const next = replaced(item, addresses)
      if (next !== item) changed = true
      return [key, next] as const
    })
    return changed ? Object.fromEntries(entries) : value
  }
  return value
}

/**
 * A screen that draws what `screen` draws, with each asset path replaced by the address
 * `addresses` gives it. A node is mapped once for each set of addresses and keeps its object while
 * neither changes, so the drawing redraws only what changed, as it does for the walk's own nodes.
 */
export interface AddressedScreen extends Screen {
  /** Gives the addresses to draw from now on, by asset path. */
  setAddresses(addresses: ReadonlyMap<string, string>): void
}

export function withAddresses(screen: Screen): AddressedScreen {
  let addresses: ReadonlyMap<string, string> = new Map()
  let mapped = new WeakMap<ScreenNode, ScreenNode>()
  let lastRoot: ScreenNode | null = null
  let lastMapped: ScreenNode | null = null
  const listeners = new Set<() => void>()

  const drawn = (value: Drawn): Drawn => {
    switch (value.kind) {
      case 'value': {
        const next = replaced(value.value, addresses)
        return next === value.value ? value : { ...value, value: next }
      }
      case 'node': {
        const next = node(value.node)
        return next === value.node ? value : { kind: 'node', node: next }
      }
      case 'list': {
        const items = value.items.map(drawn)
        return items.every((item, index) => item === value.items[index])
          ? value
          : { kind: 'list', items }
      }
      case 'record': {
        let changed = false
        const fields: Record<string, Drawn> = {}
        for (const [key, field] of Object.entries(value.fields)) {
          const next = drawn(field)
          if (next !== field) changed = true
          Object.defineProperty(fields, key, { value: next, enumerable: true })
        }
        return changed ? { kind: 'record', fields } : value
      }
      default:
        return value
    }
  }

  const node = (source: ScreenNode): ScreenNode => {
    if (addresses.size === 0) return source
    const known = mapped.get(source)
    if (known !== undefined) return known
    let changed = false
    const props: Record<string, Drawn> = {}
    for (const [key, prop] of Object.entries(source.props)) {
      const next = drawn(prop)
      if (next !== prop) changed = true
      Object.defineProperty(props, key, { value: next, enumerable: true })
    }
    const children = source.children.map((child) => {
      const next = drawn(child)
      if (next !== child) changed = true
      return next
    })
    const result = changed ? { ...source, props, children } : source
    mapped.set(source, result)
    return result
  }

  const rootOf = (): ScreenNode | null => {
    const root = screen.root
    if (root !== lastRoot) {
      lastRoot = root
      lastMapped = root === null ? null : node(root)
    }
    return lastMapped
  }

  return {
    get root() {
      return rootOf()
    },
    get faults() {
      return screen.faults
    },
    get values() {
      return screen.values
    },
    get changed() {
      return screen.changed
    },
    get fills() {
      return screen.fills
    },
    get streaming() {
      return screen.streaming
    },
    update: (change) => screen.update(change),
    fail: (fault) => screen.fail(fault),
    subscribe(listener) {
      listeners.add(listener)
      const stop = screen.subscribe(listener)
      return () => {
        listeners.delete(listener)
        stop()
      }
    },
    setAddresses(next) {
      addresses = next
      mapped = new WeakMap()
      lastRoot = null
      for (const listener of listeners) listener()
    },
  }
}
