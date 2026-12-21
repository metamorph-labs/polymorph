import { validate as validateShape, type Shape } from '@polymorph/registry/shape'
import { checkStateData, validateSpec } from '@polymorph/spec/validate'
import { paletteSchema, systemSchema, type Palette, type System } from '@polymorph/theme'

import { isId } from './ids'
import type {
  Asset,
  Block,
  Canvas,
  CommentThread,
  Fault,
  LostThread,
  Pairing,
  Project,
  ProjectManifest,
  ProjectRegistry,
  Screen,
} from './model'
import {
  ASSETS_FILE,
  assetFile,
  blockFile,
  CANVAS_FILE,
  COMMENTS_FILE,
  kebab,
  MANIFEST_FILE,
  paletteFile,
  screenFile,
  sortedAssets,
  systemFile,
} from './names'
import { EXTENSIONS, sanitiseSvg, sizeFault, sniff } from './safe'
import {
  ASSET_SHAPE,
  BLOCK_SHAPE,
  CANVAS_SHAPE,
  MANIFEST_SHAPE,
  SCREEN_ADDITIONS_SHAPE,
  THREAD_SHAPE,
} from './shape'

/**
 * The project checker: whether a value is a lawful project, and every way it is not.
 *
 * It checks the manifest, each system and palette with the theme's own schemas, each screen with
 * the screen spec's validator and the fields a project adds, each block, the assets and their
 * bytes, the canvas and the comments; that every id is well formed and unique in the project;
 * and that every reference resolves: a frame's screen, state and pairing, an arrow's element, a
 * thread's screen or note, a placed block, a named asset, a screen's pairing, the main pairing, a
 * system's default palette. A reference that does not resolve is a fault, except a thread's
 * element or state: the thread is kept and listed as having lost its place, never dropped.
 *
 * It never throws, whatever the value. The registry is an argument, so a page, a worker and a
 * server check with the vocabulary they hold.
 */

export interface Checked {
  /** The project, with each system and palette as the theme's schema reads it. */
  project: Project
  /** Threads whose element or state is no longer on their screen. */
  lost: LostThread[]
}

export type CheckResult = Checked | { faults: Fault[] }

/** How deep a screen or block may nest, in JSON levels. Deeper is refused before it is walked. */
export const MAX_DEPTH = 256

const PROJECT_KEYS = [
  'manifest',
  'systems',
  'palettes',
  'screens',
  'blocks',
  'assets',
  'files',
  'canvas',
  'comments',
] as const

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const SCREEN_NAME = /^[A-Z][A-Za-z0-9]*$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(record, key) ? record[key] : undefined

/** A shape's faults as the checker's, in a file. */
function shapeFaults(shape: Shape, value: unknown, file: string, path = '$'): Fault[] {
  return validateShape(shape, value, path).map((line) => {
    const split = line.indexOf(': ')
    return split === -1
      ? { file, path, message: line }
      : { file, path: line.slice(0, split), message: line.slice(split + 2) }
  })
}

/** A theme schema's issues as faults, in a file. */
function zodFaults(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
  file: string,
): Fault[] {
  return issues.map((issue) => ({
    file,
    path: issue.path.reduce<string>(
      (path, key) => (typeof key === 'number' ? `${path}[${key}]` : `${path}.${String(key)}`),
      '$',
    ),
    message: issue.message,
  }))
}

/** How deep a value nests, counted without recursion, up to one past `limit`. */
function deeperThan(value: unknown, limit: number): boolean {
  const stack: [unknown, number][] = [[value, 0]]
  while (stack.length > 0) {
    const [at, depth] = stack.pop() as [unknown, number]
    if (depth > limit) return true
    if (Array.isArray(at)) for (const item of at) stack.push([item, depth + 1])
    else if (isRecord(at)) for (const item of Object.values(at)) stack.push([item, depth + 1])
  }
  return false
}

/** Whether `path` is `prefix` or a place inside it. */
const within = (path: string, prefix: string): boolean =>
  path === prefix ||
  (path.startsWith(prefix) && (path[prefix.length] === '.' || path[prefix.length] === '['))

/* -------------------------------------------------------------------------- */
/* Reading a screen's tree                                                    */
/* -------------------------------------------------------------------------- */

/** What the checker needs of the rest of the project to read a screen or a block. */
export interface ScreenContext {
  blocks: Record<string, unknown>
  assets: Record<string, Asset>
}

interface TreeRead {
  /** The tree with the project's fields taken out, placed blocks inlined and assets as paths. */
  lowered: unknown
  faults: Fault[]
  /** The id of each node, by its path in the lowered tree. */
  ids: Map<string, string>
  /** The ids of the nodes the tree itself holds, each with the path of its `id`, in document order. */
  own: { id: string; path: string }[]
  /** Every node id the tree shows, its placed blocks' included. */
  reachable: Set<string>
  /** Each placed block, by its path in the lowered tree. */
  placements: { path: string; block: string }[]
  /** The paths where an asset stood. */
  assetPaths: Set<string>
  /** Every block and asset id the tree names, at any depth, those the project lacks included. */
  named: Named
}

/** The blocks and assets a tree names. */
interface Named {
  blocks: Set<string>
  assets: Set<string>
}

/**
 * Reads a tree as written, whatever its shape, and lowers it for the spec's validator: each
 * element's `id` and `states` checked and taken out, each `$block` checked and replaced by the
 * block's own tree, each `$asset` checked and replaced by the asset's path. What is not one of
 * the project's fields is left as written, so the validator reports it.
 *
 * `states` is the screen's state ids, or `null` for a block, whose elements show in every state
 * of the screen they are placed on.
 */
function readTree(
  root: unknown,
  file: string,
  states: ReadonlySet<string> | null,
  context: ScreenContext,
): TreeRead {
  const read: TreeRead = {
    lowered: undefined,
    faults: [],
    ids: new Map(),
    own: [],
    reachable: new Set(),
    placements: [],
    assetPaths: new Set(),
    named: { blocks: new Set(), assets: new Set() },
  }
  /** The blocks being inlined, outermost first. Inside one, its own faults are its file's. */
  const inside: string[] = []
  // The placements the walk is inside, outermost first. An element inside a placed block is
  // reached as `<placement id>/<element id>`, as the spec's lowering names it, because a block
  // placed twice holds the same element ids twice.
  const placedAt: string[] = []
  const fault = (path: string, message: string, id?: string) => {
    if (inside.length > 0) return
    read.faults.push({ file, path, message, ...(id === undefined ? {} : { id }) })
  }
  const node = (id: unknown, path: string): void => {
    if (!isId(id, 'element')) {
      fault(
        `${path}.id`,
        id === undefined
          ? 'an element has no `id` — every element of a project has a lasting id (`n_` and eight base-36 characters)'
          : `\`${String(id)}\` is not an element’s id — an element’s id is \`n_\` and eight base-36 characters`,
      )
      return
    }
    read.ids.set(path, id)
    read.reachable.add([...placedAt, id].join('/'))
    if (inside.length === 0) read.own.push({ id, path: `${path}.id` })
  }

  const walk = (value: unknown, path: string): unknown => {
    if (Array.isArray(value)) return value.map((item, index) => walk(item, `${path}[${index}]`))
    if (!isRecord(value)) return value

    if (Object.hasOwn(value, '$block')) {
      const extra = Object.keys(value).filter((key) => key !== '$block' && key !== 'id')
      if (extra.length > 0) {
        fault(
          path,
          `a placed block holds \`$block\` and \`id\`, and this one has ${extra.map((key) => `\`${key}\``).join(', ')} too`,
        )
      }
      node(value['id'], path)
      const id = value['$block']
      if (typeof id === 'string') read.named.blocks.add(id)
      if (!isId(id, 'block')) {
        fault(
          `${path}.$block`,
          `\`${String(id)}\` is not a block’s id — a block’s id is \`blk_\` and eight base-36 characters`,
        )
        return null
      }
      const block = own(context.blocks, id)
      if (block === undefined) {
        fault(
          `${path}.$block`,
          `\`${id}\` is no block of the project — place a block the project holds`,
        )
        return null
      }
      // A block that places itself is its own file's fault (`blockCycles`); here it draws nothing.
      if (inside.includes(id)) return null
      read.placements.push({ path, block: id })
      inside.push(id)
      const placement = value['id']
      if (typeof placement === 'string') placedAt.push(placement)
      const lowered = walk(isRecord(block) ? block['root'] : undefined, path)
      if (typeof placement === 'string') placedAt.pop()
      inside.pop()
      return lowered
    }

    if (Object.hasOwn(value, '$asset')) {
      const extra = Object.keys(value).filter((key) => key !== '$asset')
      if (extra.length > 0) {
        fault(
          path,
          `an asset reference holds \`$asset\` and nothing else, and this one has ${extra.map((key) => `\`${key}\``).join(', ')} too`,
        )
      }
      const id = value['$asset']
      if (typeof id === 'string') read.named.assets.add(id)
      const asset = typeof id === 'string' ? own(context.assets, id) : undefined
      if (!isId(id, 'asset') || asset === undefined) {
        fault(
          `${path}.$asset`,
          `\`${String(id)}\` is no asset of the project — name an asset the project holds`,
        )
        return ''
      }
      if (asset.kind === 'font') {
        fault(
          path,
          `\`${asset.name}\` is a font, which a system’s \`fonts\` names — a screen names an image or an icon`,
        )
      }
      read.assetPaths.add(path)
      return assetFile(asset)
    }

    if (typeof value['component'] === 'string') {
      node(value['id'], path)
      const shows = value['states']
      if (shows !== undefined) {
        if (states === null) {
          fault(
            `${path}.states`,
            'an element of a block shows in every state of the screen it is placed on — leave out `states`',
          )
        } else if (!Array.isArray(shows) || shows.length === 0) {
          fault(
            `${path}.states`,
            '`states` lists the ids of the states the element shows in — leave it out to show the element in every state',
          )
        } else {
          shows.forEach((state, index) => {
            if (typeof state !== 'string' || !states.has(state)) {
              fault(
                `${path}.states[${index}]`,
                `\`${String(state)}\` is no state of this screen — name a state the screen declares in \`states\``,
              )
            }
          })
        }
      }
      const lowered: Record<string, unknown> = {}
      for (const [key, item] of Object.entries(value)) {
        if (key === 'id' || key === 'states') continue
        if (key === 'props' && isRecord(item)) {
          lowered[key] = Object.fromEntries(
            Object.entries(item).map(([name, prop]) => [name, walk(prop, `${path}.props.${name}`)]),
          )
        } else if (key === 'children' && Array.isArray(item)) {
          lowered[key] = item.map((child, index) => walk(child, `${path}.children[${index}]`))
        } else {
          Object.defineProperty(lowered, key, {
            value: item,
            enumerable: true,
            writable: true,
            configurable: true,
          })
        }
      }
      return lowered
    }

    if (typeof value['$each'] === 'string') {
      return { ...value, element: walk(value['element'], `${path}.element`) }
    }
    if (typeof value['$when'] === 'string' && isRecord(value['cases'])) {
      return {
        ...value,
        cases: Object.fromEntries(
          Object.entries(value['cases']).map(([literal, branch]) => [
            literal,
            walk(branch, `${path}.cases.${literal}`),
          ]),
        ),
      }
    }
    if (isRecord(value['$object'])) {
      return {
        ...value,
        $object: Object.fromEntries(
          Object.entries(value['$object']).map(([key, item]) => [
            key,
            walk(item, `${path}.${key}`),
          ]),
        ),
      }
    }
    return value
  }

  read.lowered = walk(root, '$.root')
  return read
}

/* -------------------------------------------------------------------------- */
/* A screen                                                                   */
/* -------------------------------------------------------------------------- */

interface ScreenCheck {
  faults: Fault[]
  /** The screen's own ids (itself, its states, its nodes), each with its path, to hold unique. */
  ids: { id: string; path: string }[]
  /** Every element id the screen shows, its placed blocks' included. */
  reachable: Set<string>
  states: Set<string>
  /** The blocks the screen places, at any depth. */
  places: Set<string>
}

/**
 * Checks one screen as written: the fields a project adds, then the rest with the screen spec's
 * validator, its placed blocks inlined. A fault inside a placed block is reported in the block's
 * file, saying which screen places it where.
 *
 * `validates` says, from the blocks and assets the screen names, whether the spec's validator
 * runs: a scoped check (`CheckOptions.only`) leaves it out for a screen the change did not reach.
 * Everything else is read whatever it says, because the project's ids and references are read
 * from it.
 */
function checkScreenDocument(
  raw: unknown,
  registry: ProjectRegistry,
  context: ScreenContext,
  pairings: ((pairing: Pairing, file: string, path: string) => Fault[]) | null,
  validates: (named: Named) => boolean = () => true,
): ScreenCheck & { file: string } {
  const result: ScreenCheck & { file: string } = {
    file: 'screens/',
    faults: [],
    ids: [],
    reachable: new Set(),
    states: new Set(),
    places: new Set(),
  }
  if (!isRecord(raw)) {
    result.faults.push({
      file: result.file,
      path: '$',
      message: 'a screen is an object: a screen spec',
    })
    return result
  }
  const name = raw['name']
  const file =
    typeof name === 'string' && SCREEN_NAME.test(name) ? screenFile({ name }) : 'screens/'
  result.file = file
  if (deeperThan(raw, MAX_DEPTH)) {
    result.faults.push({
      file,
      path: '$',
      message: `a screen nests deeper than ${MAX_DEPTH} levels`,
    })
    return result
  }

  // The fields a project adds to the spec.
  const additions = Object.fromEntries(
    (['id', 'theme', 'states'] as const)
      .filter((key) => Object.hasOwn(raw, key))
      .map((key) => [key, raw[key]]),
  )
  const added = shapeFaults(SCREEN_ADDITIONS_SHAPE, additions, file)
  result.faults.push(...added)
  if (isId(raw['id'], 'screen')) result.ids.push({ id: raw['id'], path: '$.id' })

  const inputs = new Set(
    Array.isArray(raw['inputs'])
      ? raw['inputs'].flatMap((input) =>
          isRecord(input) && typeof input['name'] === 'string' ? [input['name']] : [],
        )
      : [],
  )
  const states = Array.isArray(raw['states']) ? raw['states'] : []
  const stateNames = new Map<string, number>()
  states.forEach((state, index) => {
    if (!isRecord(state)) return
    const path = `$.states[${index}]`
    if (isId(state['id'], 'state')) {
      result.states.add(state['id'])
      result.ids.push({ id: state['id'], path: `${path}.id` })
    }
    if (typeof state['name'] === 'string') {
      const stem = kebab(state['name'])
      const first = stateNames.get(stem)
      if (stem === '') {
        result.faults.push({
          file,
          path: `${path}.name`,
          message: 'a state’s name holds a letter or a digit',
        })
      } else if (first !== undefined) {
        result.faults.push({
          file,
          path: `${path}.name`,
          message: `\`${state['name']}\` is the name of \`$.states[${first}]\` too — each state of a screen has a name of its own`,
        })
      } else stateNames.set(stem, index)
    }
    if (isRecord(state['data'])) {
      for (const key of Object.keys(state['data'])) {
        if (!inputs.has(key)) {
          result.faults.push({
            file,
            path: `${path}.data.${key}`,
            message: `\`${key}\` is no input of the screen — a state holds values for the inputs the screen declares`,
          })
        }
      }
    }
  })
  const theme = raw['theme']
  if (pairings !== null && isRecord(theme) && added.length === 0) {
    result.faults.push(...pairings(theme as unknown as Pairing, file, '$.theme'))
  }

  // The tree, lowered for the spec's validator.
  const tree = readTree(raw['root'], file, result.states, context)
  result.faults.push(...tree.faults)
  for (const entry of tree.own) result.ids.push(entry)
  result.reachable = tree.reachable
  for (const { block } of tree.placements) result.places.add(block)
  if (!validates(tree.named)) return result

  // The states stay, so the validator reads their data against the types it fills; what it says
  // of a state at a path this check has spoken of already is not said twice.
  const lowered = Object.fromEntries(
    Object.entries(raw).filter(([key]) => key !== 'id' && key !== 'theme'),
  )
  if (Object.hasOwn(raw, 'root')) lowered['root'] = tree.lowered
  const placements = [...tree.placements].sort((a, b) => b.path.length - a.path.length)
  const idAt = (path: string): string | undefined => {
    let best: string | undefined
    let length = -1
    for (const [at, id] of tree.ids) {
      if (at.length > length && within(path, at)) {
        best = id
        length = at.length
      }
    }
    return best
  }
  const said = new Set(result.faults.map((fault) => fault.path))
  for (const reported of validateSpec(registry, lowered, { stateData: checkStateData }).faults) {
    // The validator knows no asset: what it says of the path an asset stood at is about the path.
    if (tree.assetPaths.has(reported.path)) continue
    if (reported.path.startsWith('$.states[') && said.has(reported.path)) continue
    const id = idAt(reported.path)
    const placement = placements.find((placed) => within(reported.path, placed.path))
    const block = placement === undefined ? undefined : own(context.blocks, placement.block)
    if (placement !== undefined && isRecord(block) && typeof block['name'] === 'string') {
      result.faults.push({
        file: blockFile({ name: block['name'] }),
        path: `$.root${reported.path.slice(placement.path.length)}`,
        message: `where ${typeof name === 'string' ? `\`${name}\`` : 'a screen'} places it at \`${placement.path}\`: ${reported.message}`,
        ...(id === undefined ? {} : { id }),
      })
    } else {
      result.faults.push({
        file,
        path: reported.path,
        message: reported.message,
        ...(id === undefined ? {} : { id }),
      })
    }
  }
  return result
}

/**
 * Checks one screen by itself, as a link carries it: the fields a project adds, the spec, and the
 * blocks and assets it names in `context`. Its pairing is not resolved, as no project is at hand.
 */
export function checkScreen(
  input: unknown,
  registry: ProjectRegistry,
  context: ScreenContext = { blocks: {}, assets: {} },
): { screen: Screen } | { faults: Fault[] } {
  const checked = checkScreenDocument(input, registry, context, null)
  const seen = new Set<string>()
  for (const { id, path } of checked.ids) {
    if (seen.has(id)) {
      checked.faults.push({
        file: checked.file,
        path,
        message: `\`${id}\` is the id of another part of the screen too — every id names one thing`,
      })
    }
    seen.add(id)
  }
  return checked.faults.length > 0 ? { faults: checked.faults } : { screen: input as Screen }
}

/* -------------------------------------------------------------------------- */
/* The project                                                                */
/* -------------------------------------------------------------------------- */

/** The member names a registry knows: members, their compound parts, and the exception primitives. */
function knownNames(registry: ProjectRegistry): Set<string> {
  const names = new Set<string>()
  for (const member of registry.components) {
    names.add(member.name)
    for (const part of member.parts) names.add(`${member.name}.${part.name}`)
  }
  for (const primitive of registry.exceptions.primitives) names.add(primitive.name)
  return names
}

/**
 * The parts of a project a change touched, by the files they are kept in: the manifest, each
 * system and palette by name, each screen, block and asset by id (its entry or its bytes), the
 * canvas and the comments. A part the change removed is named too, so what pointed at it is read
 * again. `changedParts` finds them.
 */
export interface CheckScope {
  manifest?: boolean
  systems?: readonly string[]
  palettes?: readonly string[]
  screens?: readonly string[]
  blocks?: readonly string[]
  assets?: readonly string[]
  canvas?: boolean
  comments?: boolean
}

export interface CheckOptions {
  /**
   * Checks only what a change touched, for a project the whole check accepted before the change.
   * Each part the scope names is checked in full. A part it leaves out is taken to be as the
   * check before found it, lawful, so its own checks are not run again: the theme's schema for a
   * system or palette, the spec's validator for a screen, the shape of a file, an asset's bytes.
   * What reads more than one part is checked over the whole project as always: every id unique,
   * every reference resolved, the manifest's lists, and the spec's validator for a screen that
   * places a block or names an asset the scope names. So for such a project the scoped check
   * reports exactly the faults the whole check reports (`check-scope.test.ts`), and the cost of
   * a change grows with what it touches, not with the project.
   */
  only?: CheckScope
}

/** The keys of a record whose value is not the same object in another, either way round. */
function differing(before: object, after: object): string[] {
  const a = before as Record<string, unknown>
  const b = after as Record<string, unknown>
  const keys = Object.keys(b).filter((key) => !Object.hasOwn(a, key) || a[key] !== b[key])
  for (const key of Object.keys(a)) if (!Object.hasOwn(b, key)) keys.push(key)
  return keys
}

/**
 * The parts `after` holds that are not the very objects `before` holds, and the parts it no
 * longer holds: the scope of the change from one to the other. The operations never change an
 * object in place and keep every part they do not change as the same object, so comparing by
 * identity finds what a group of operations touched without reading what it holds.
 */
export function changedParts(before: Project, after: Project): CheckScope {
  const assets = new Set([
    ...differing(before.assets, after.assets),
    ...differing(before.files, after.files),
  ])
  return {
    manifest: before.manifest !== after.manifest,
    systems: differing(before.systems, after.systems),
    palettes: differing(before.palettes, after.palettes),
    screens: differing(before.screens, after.screens),
    blocks: differing(before.blocks, after.blocks),
    assets: [...assets],
    canvas: before.canvas !== after.canvas,
    comments: before.comments !== after.comments,
  }
}

/**
 * The projects a whole check accepted, each with the registry it was checked with, so a change
 * to one of them is checked in its scope (`ops.ts`). A project is never changed in place, so an
 * object accepted once stays lawful.
 */
const accepted = new WeakMap<object, ProjectRegistry>()

/** Whether the whole check accepted this very project object with this registry. */
export const wasAccepted = (project: object, registry: ProjectRegistry): boolean =>
  accepted.get(project) === registry

/**
 * Records a project as accepted with a registry: one a whole check accepted, or one a scoped
 * check accepted that was made from an accepted project.
 */
export function rememberAccepted(project: object, registry: ProjectRegistry): void {
  accepted.set(project, registry)
}

/**
 * Checks a project in memory: `Project`'s shape, read from any value. The faults name the file
 * each is in, as the folder lays the project out (`names.ts`), and the JSON path in it. With
 * `only`, it checks what a change touched (`CheckOptions`).
 */
export function checkProject(
  input: unknown,
  registry: ProjectRegistry,
  options: CheckOptions = {},
): CheckResult {
  if (!isRecord(input)) {
    return { faults: [{ file: '', path: '$', message: 'a project is an object' }] }
  }
  const scope = options.only
  /** Whether the part of a kind is checked in full: always, unless the scope leaves it out. */
  const inScope = (kind: 'systems' | 'palettes' | 'screens' | 'blocks' | 'assets') => {
    if (scope === undefined) return () => true
    const named = new Set(scope[kind] ?? [])
    return (key: string) => named.has(key)
  }
  const systemInScope = inScope('systems')
  const paletteInScope = inScope('palettes')
  const screenInScope = inScope('screens')
  const blockInScope = inScope('blocks')
  const assetInScope = inScope('assets')
  const fileInScope = (part: 'manifest' | 'canvas' | 'comments') =>
    scope === undefined || scope[part] === true
  const faults: Fault[] = []
  const top = (key: string, message: string) => faults.push({ file: '', path: `$.${key}`, message })
  for (const key of PROJECT_KEYS) {
    if (!Object.hasOwn(input, key)) top(key, 'missing')
  }
  for (const key of Object.keys(input)) {
    if (!(PROJECT_KEYS as readonly string[]).includes(key)) {
      top(
        key,
        `\`${key}\` is no part of a project — the parts are ${PROJECT_KEYS.map((name) => `\`${name}\``).join(', ')}`,
      )
    }
  }
  const record = (key: (typeof PROJECT_KEYS)[number]): Record<string, unknown> => {
    const value = input[key]
    if (isRecord(value)) return value
    if (Object.hasOwn(input, key)) top(key, 'expected an object, keyed by name or id')
    return {}
  }
  const systemsIn = record('systems')
  const palettesIn = record('palettes')
  const screensIn = record('screens')
  const blocksIn = record('blocks')
  const assetsIn = record('assets')
  const filesIn = record('files')

  /** Each id and where it was first seen, to hold every id unique in the project. */
  const seen = new Map<string, string>()
  const claim = (id: unknown, file: string, path: string) => {
    if (typeof id !== 'string' || !isId(id)) return
    const first = seen.get(id)
    if (first !== undefined) {
      faults.push({
        file,
        path,
        message: `\`${id}\` is also the id at ${first} — every id names one thing in a project`,
        id,
      })
    } else seen.set(id, `\`${file}\` \`${path}\``)
  }

  // The manifest.
  const manifestIn = input['manifest']
  const manifestFaults = fileInScope('manifest')
    ? shapeFaults(MANIFEST_SHAPE, manifestIn, MANIFEST_FILE)
    : []
  faults.push(...manifestFaults)
  const manifest = manifestFaults.length === 0 ? (manifestIn as ProjectManifest) : null
  if (manifest !== null && manifest.name.trim() === '') {
    faults.push({ file: MANIFEST_FILE, path: '$.name', message: 'a project has a name' })
  }

  // Systems and palettes, by the theme's own schemas.
  const systems: Record<string, System> = {}
  for (const [name, raw] of Object.entries(systemsIn)) {
    if (!NAME.test(name)) {
      faults.push({
        file: 'systems/',
        path: '$',
        message: `\`${name}\` is not a system’s name — a system is named in kebab case`,
      })
      continue
    }
    const file = systemFile(name)
    const parsed = systemInScope(name)
      ? systemSchema.safeParse(raw)
      : { success: true as const, data: raw as System }
    if (!parsed.success) faults.push(...zodFaults(parsed.error.issues, file))
    else if (parsed.data.name !== name) {
      faults.push({
        file,
        path: '$.name',
        message: `the system is named \`${parsed.data.name}\`, and the project holds it as \`${name}\``,
      })
    } else
      Object.defineProperty(systems, name, {
        value: parsed.data,
        enumerable: true,
        writable: true,
        configurable: true,
      })
  }
  const palettes: Record<string, Palette> = {}
  for (const [name, raw] of Object.entries(palettesIn)) {
    if (!NAME.test(name)) {
      faults.push({
        file: 'palettes/',
        path: '$',
        message: `\`${name}\` is not a palette’s name — a palette is named in kebab case`,
      })
      continue
    }
    const file = paletteFile(name)
    const parsed = paletteInScope(name)
      ? paletteSchema.safeParse(raw)
      : { success: true as const, data: raw as Palette }
    if (!parsed.success) faults.push(...zodFaults(parsed.error.issues, file))
    else if (parsed.data.name !== name) {
      faults.push({
        file,
        path: '$.name',
        message: `the palette is named \`${parsed.data.name}\`, and the project holds it as \`${name}\``,
      })
    } else
      Object.defineProperty(palettes, name, {
        value: parsed.data,
        enumerable: true,
        writable: true,
        configurable: true,
      })
  }
  const hasSystem = (name: string) => Object.hasOwn(systemsIn, name)
  const hasPalette = (name: string) => Object.hasOwn(palettesIn, name)
  for (const [name, system] of Object.entries(systems)) {
    if (!hasPalette(system.defaultPalette)) {
      faults.push({
        file: systemFile(name),
        path: '$.defaultPalette',
        message: `\`${system.defaultPalette}\` is no palette of the project — add it, or name a palette the project holds`,
      })
    }
  }
  for (const [name, palette] of Object.entries(palettes)) {
    if (palette.moreContrast !== undefined && !hasPalette(palette.moreContrast)) {
      faults.push({
        file: paletteFile(name),
        path: '$.moreContrast',
        message: `\`${palette.moreContrast}\` is no palette of the project — add it, or leave \`moreContrast\` out`,
      })
    }
  }
  const pairingFaults = (pairing: Pairing, file: string, path: string): Fault[] => [
    ...(hasSystem(pairing.system)
      ? []
      : [
          {
            file,
            path: `${path}.system`,
            message: `\`${pairing.system}\` is no system of the project — name a system the project holds`,
          },
        ]),
    ...(hasPalette(pairing.palette)
      ? []
      : [
          {
            file,
            path: `${path}.palette`,
            message: `\`${pairing.palette}\` is no palette of the project — name a palette the project holds`,
          },
        ]),
  ]
  if (manifest !== null) faults.push(...pairingFaults(manifest.main, MANIFEST_FILE, '$.main'))

  // Assets and their bytes.
  const assets: Record<string, Asset> = {}
  const assetFiles = new Map<string, string>()
  const order = sortedAssets(
    Object.values(assetsIn).filter(
      (raw): raw is Asset =>
        isRecord(raw) && typeof raw['kind'] === 'string' && typeof raw['file'] === 'string',
    ),
  )
  for (const [key, raw] of Object.entries(assetsIn)) {
    const index = order.indexOf(raw as Asset)
    const path = `$.assets[${index === -1 ? key : index}]`
    const full = assetInScope(key)
    const shaped = full ? shapeFaults(ASSET_SHAPE, raw, ASSETS_FILE, path) : []
    faults.push(...shaped)
    if (shaped.length > 0) continue
    const asset = raw as Asset
    if (asset.id !== key) {
      faults.push({
        file: ASSETS_FILE,
        path: `${path}.id`,
        message: `the asset is \`${asset.id}\`, and the project holds it as \`${key}\``,
      })
      continue
    }
    claim(asset.id, ASSETS_FILE, `${path}.id`)
    Object.defineProperty(assets, key, {
      value: asset,
      enumerable: true,
      writable: true,
      configurable: true,
    })
    const file = assetFile(asset)
    const twin = assetFiles.get(file)
    if (twin !== undefined) {
      faults.push({
        file: ASSETS_FILE,
        path: `${path}.file`,
        message: `\`${file}\` is the file of \`${twin}\` too — each asset has a file of its own`,
      })
    }
    assetFiles.set(file, asset.id)
    // What is left reads the asset and its bytes alone.
    if (!full) continue
    if (asset.kind === 'font' && (asset.family === undefined || asset.family.trim() === '')) {
      faults.push({
        file: ASSETS_FILE,
        path: `${path}.family`,
        message: 'a font names its family, which a system’s `fonts` slot names',
      })
    }
    const extension = asset.file.slice(asset.file.lastIndexOf('.') + 1)
    const type = own(EXTENSIONS[asset.kind], extension)
    if (type === undefined) {
      faults.push({
        file: ASSETS_FILE,
        path: `${path}.file`,
        message: `\`.${extension}\` is no ${asset.kind}’s extension — ${Object.keys(
          EXTENSIONS[asset.kind],
        )
          .map((name) => `\`.${name}\``)
          .join(', ')}`,
      })
      continue
    }
    const bytes = own(filesIn, key)
    if (!(bytes instanceof Uint8Array)) {
      faults.push({ file, path: '$', message: `the project holds no bytes for \`${asset.name}\`` })
      continue
    }
    const size = sizeFault(asset.kind, bytes.length)
    if (size !== null) {
      faults.push({ file, path: '$', message: size })
      continue
    }
    const sniffed = sniff(bytes)
    if (sniffed !== type) {
      faults.push({
        file,
        path: '$',
        message: `the file is named \`.${extension}\`, and its bytes are ${sniffed === null ? 'none of the types an asset may be' : `a ${sniffed} file`}`,
      })
      continue
    }
    if (type === 'svg') {
      let text: string | null = null
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      } catch {
        text = null
      }
      const clean = text === null ? null : sanitiseSvg(text)
      if (clean === null || !clean.ok) {
        faults.push({
          file,
          path: '$',
          message: clean === null ? 'the SVG is not UTF-8 text' : clean.fault,
        })
      } else if (clean.text !== text) {
        faults.push({
          file,
          path: '$',
          message:
            clean.removed.length > 0
              ? `the SVG holds what a project’s SVG may not: ${clean.removed.join('; ')} — read it in through \`sanitiseSvg\``
              : 'the SVG is not in the form a project keeps — read it in through `sanitiseSvg`',
        })
      }
    }
  }
  for (const key of Object.keys(filesIn)) {
    if (!Object.hasOwn(assetsIn, key)) {
      faults.push({
        file: 'assets/',
        path: '$',
        message: `the project holds bytes for \`${key}\`, which no asset names`,
      })
    }
  }

  const context: ScreenContext = { blocks: blocksIn, assets }

  // Blocks.
  const blockFiles = new Map<string, string>()
  const placedBy = new Map<string, Set<string>>()
  const blockFileOf = (raw: unknown): string =>
    isRecord(raw) && typeof raw['name'] === 'string' && kebab(raw['name']) !== ''
      ? blockFile({ name: raw['name'] })
      : 'blocks/'
  for (const [key, raw] of Object.entries(blocksIn)) {
    const file = blockFileOf(raw)
    if (deeperThan(raw, MAX_DEPTH)) {
      faults.push({ file, path: '$', message: `a block nests deeper than ${MAX_DEPTH} levels` })
      continue
    }
    const shaped = blockInScope(key) ? shapeFaults(BLOCK_SHAPE, raw, file) : []
    faults.push(...shaped)
    if (shaped.length > 0) continue
    const block = raw as Block
    if (block.id !== key) {
      faults.push({
        file,
        path: '$.id',
        message: `the block is \`${block.id}\`, and the project holds it as \`${key}\``,
      })
      continue
    }
    claim(block.id, file, '$.id')
    if (file === 'blocks/') {
      faults.push({ file, path: '$.name', message: 'a block’s name holds a letter or a digit' })
    } else {
      const twin = blockFiles.get(file)
      if (twin !== undefined) {
        faults.push({
          file,
          path: '$.name',
          message: `\`${block.name}\` writes \`${file}\`, as \`${twin}\` does — each block has a name of its own`,
        })
      }
      blockFiles.set(file, block.id)
    }
    const tree = readTree(block.root, file, null, context)
    faults.push(...tree.faults)
    for (const { id, path } of tree.own) claim(id, file, path)
    placedBy.set(block.id, new Set(tree.placements.map((placed) => placed.block)))
  }
  // A block may not place itself, at any depth.
  for (const [id, places] of placedBy) {
    const reach = new Set<string>()
    const visit = (from: string) => {
      for (const next of placedBy.get(from) ?? []) {
        if (reach.has(next)) continue
        reach.add(next)
        visit(next)
      }
    }
    for (const start of places) {
      reach.add(start)
      visit(start)
    }
    if (reach.has(id)) {
      faults.push({
        file: blockFileOf(own(blocksIn, id)),
        path: '$.root',
        message:
          'the block places itself, through the blocks it places — a block cannot hold itself',
      })
    }
  }

  // Screens.
  const screenFiles = new Map<string, string>()
  const screenInfo = new Map<string, { reachable: Set<string>; states: Set<string> }>()
  const placedAnywhere = new Set<string>()
  for (const [key, raw] of Object.entries(screensIn)) {
    const checked = checkScreenDocument(
      raw,
      registry,
      context,
      pairingFaults,
      (named) =>
        screenInScope(key) ||
        [...named.blocks].some(blockInScope) ||
        [...named.assets].some(assetInScope),
    )
    faults.push(...checked.faults)
    const id = isRecord(raw) ? raw['id'] : undefined
    if (isId(id, 'screen') && id !== key) {
      faults.push({
        file: checked.file,
        path: '$.id',
        message: `the screen is \`${id}\`, and the project holds it as \`${key}\``,
      })
    }
    for (const entry of checked.ids) claim(entry.id, checked.file, entry.path)
    screenInfo.set(key, { reachable: checked.reachable, states: checked.states })
    for (const block of checked.places) placedAnywhere.add(block)
    if (checked.file !== 'screens/') {
      const twin = screenFiles.get(checked.file)
      if (twin !== undefined) {
        faults.push({
          file: checked.file,
          path: '$.name',
          message: `the screen writes \`${checked.file}\`, as \`${twin}\` does — each screen has a name of its own`,
        })
      }
      screenFiles.set(checked.file, key)
    }
  }

  // A block no screen places is checked by its members' names; a placed one, where it is placed.
  const names = knownNames(registry)
  const reached = new Set(placedAnywhere)
  for (const start of placedAnywhere) {
    const stack = [start]
    while (stack.length > 0) {
      for (const next of placedBy.get(stack.pop() as string) ?? []) {
        if (!reached.has(next)) {
          reached.add(next)
          stack.push(next)
        }
      }
    }
  }
  for (const [key, raw] of Object.entries(blocksIn)) {
    if (reached.has(key) || !placedBy.has(key)) continue
    const file = blockFileOf(raw)
    const visit = (value: unknown, path: string): void => {
      if (Array.isArray(value)) value.forEach((item, index) => visit(item, `${path}[${index}]`))
      else if (isRecord(value)) {
        if (typeof value['component'] === 'string' && !names.has(value['component'])) {
          faults.push({
            file,
            path,
            message: `\`${value['component']}\` is no member, part or exception primitive of the vocabulary`,
            ...(isId(value['id'], 'element') ? { id: value['id'] } : {}),
          })
        }
        for (const [field, item] of Object.entries(value)) {
          if (field === 'props' && isRecord(item)) {
            for (const [name, prop] of Object.entries(item)) visit(prop, `${path}.props.${name}`)
          } else if (field === 'children' || field === 'element') {
            visit(item, `${path}.${field}`)
          } else if (field === 'cases' && isRecord(item)) {
            for (const [literal, branch] of Object.entries(item))
              visit(branch, `${path}.cases.${literal}`)
          } else if (field === '$object' && isRecord(item)) {
            for (const [name, entry] of Object.entries(item)) visit(entry, `${path}.${name}`)
          }
        }
      }
    }
    visit((raw as Block).root, '$.root')
  }

  // The manifest's lists against what the project holds.
  if (manifest !== null) {
    const listed = (
      list: readonly string[],
      held: Record<string, unknown>,
      field: 'screens' | 'blocks',
      what: string,
    ) => {
      const once = new Set<string>()
      list.forEach((id, index) => {
        if (once.has(id)) {
          faults.push({
            file: MANIFEST_FILE,
            path: `$.${field}[${index}]`,
            message: `\`${id}\` is listed twice`,
          })
        } else if (!Object.hasOwn(held, id)) {
          faults.push({
            file: MANIFEST_FILE,
            path: `$.${field}[${index}]`,
            message: `\`${id}\` is no ${what} of the project`,
          })
        }
        once.add(id)
      })
      for (const id of Object.keys(held)) {
        if (!once.has(id)) {
          faults.push({
            file: MANIFEST_FILE,
            path: `$.${field}`,
            message: `the ${what} \`${id}\` is not listed — list every ${what} once`,
          })
        }
      }
    }
    listed(manifest.screens, screensIn, 'screens', 'screen')
    listed(manifest.blocks, blocksIn, 'blocks', 'block')
  }

  // The canvas.
  const canvasIn = input['canvas']
  const canvasFaults = fileInScope('canvas') ? shapeFaults(CANVAS_SHAPE, canvasIn, CANVAS_FILE) : []
  faults.push(...canvasFaults)
  if (canvasFaults.length === 0) {
    const canvas = canvasIn as Canvas
    const at = (file: string, path: string, message: string) => faults.push({ file, path, message })
    const screen = (id: string, path: string) => {
      const info = screenInfo.get(id)
      if (info === undefined || !Object.hasOwn(screensIn, id)) {
        at(CANVAS_FILE, path, `\`${id}\` is no screen of the project`)
      }
      return info
    }
    const frames = new Set<string>()
    canvas.frames.forEach((frame, index) => {
      const path = `$.frames[${index}]`
      claim(frame.id, CANVAS_FILE, `${path}.id`)
      frames.add(frame.id)
      for (const field of ['x', 'y', 'width', 'height'] as const) {
        if (!Number.isFinite(frame[field]))
          at(CANVAS_FILE, `${path}.${field}`, 'expected a finite number')
      }
      if (frame.width <= 0 || frame.height <= 0) {
        at(CANVAS_FILE, path, 'a frame has a width and a height above zero')
      }
      const info = screen(frame.screen, `${path}.screen`)
      if (info !== undefined && frame.state !== undefined && !info.states.has(frame.state)) {
        at(CANVAS_FILE, `${path}.state`, `\`${frame.state}\` is no state of the screen`)
      }
      if (frame.theme !== undefined)
        faults.push(...pairingFaults(frame.theme, CANVAS_FILE, `${path}.theme`))
    })
    const grouped = new Set<string>()
    canvas.groups.forEach((group, index) => {
      claim(group.id, CANVAS_FILE, `$.groups[${index}].id`)
      group.frames.forEach((frame, position) => {
        const path = `$.groups[${index}].frames[${position}]`
        if (!frames.has(frame)) at(CANVAS_FILE, path, `\`${frame}\` is no frame of the canvas`)
        else if (grouped.has(frame))
          at(
            CANVAS_FILE,
            path,
            `\`${frame}\` is in another group already — a frame is in one group at most`,
          )
        grouped.add(frame)
      })
    })
    canvas.arrows.forEach((arrow, index) => {
      const path = `$.arrows[${index}]`
      claim(arrow.id, CANVAS_FILE, `${path}.id`)
      const from = screen(arrow.from.screen, `${path}.from.screen`)
      if (from !== undefined && !from.reachable.has(arrow.from.element)) {
        at(
          CANVAS_FILE,
          `${path}.from.element`,
          `\`${arrow.from.element}\` is no element of the screen`,
        )
      }
      const to = screen(arrow.to.screen, `${path}.to.screen`)
      if (to !== undefined && arrow.to.state !== undefined && !to.states.has(arrow.to.state)) {
        at(CANVAS_FILE, `${path}.to.state`, `\`${arrow.to.state}\` is no state of the screen`)
      }
    })
    canvas.notes.forEach((note, index) => {
      const path = `$.notes[${index}]`
      claim(note.id, CANVAS_FILE, `${path}.id`)
      for (const field of ['x', 'y', 'width'] as const) {
        if (!Number.isFinite(note[field]))
          at(CANVAS_FILE, `${path}.${field}`, 'expected a finite number')
      }
      if (note.width <= 0) at(CANVAS_FILE, `${path}.width`, 'a note has a width above zero')
    })
  }

  // Comments.
  const lost: LostThread[] = []
  const commentsIn = input['comments']
  const commentFaults = !fileInScope('comments')
    ? []
    : Array.isArray(commentsIn)
      ? commentsIn.flatMap((thread, index) =>
          shapeFaults(THREAD_SHAPE, thread, COMMENTS_FILE, `$.threads[${index}]`),
        )
      : Object.hasOwn(input, 'comments')
        ? [{ file: '', path: '$.comments', message: 'expected an array of threads' }]
        : []
  faults.push(...commentFaults)
  if (commentFaults.length === 0 && Array.isArray(commentsIn)) {
    const notes = new Set(
      canvasFaults.length === 0 ? (canvasIn as Canvas).notes.map((note) => note.id) : [],
    )
    ;(commentsIn as CommentThread[]).forEach((thread, index) => {
      const path = `$.threads[${index}]`
      claim(thread.id, COMMENTS_FILE, `${path}.id`)
      thread.comments.forEach((comment, position) =>
        claim(comment.id, COMMENTS_FILE, `${path}.comments[${position}].id`),
      )
      const on = thread.on
      if ('note' in on) {
        if (canvasFaults.length === 0 && !notes.has(on.note)) {
          faults.push({
            file: COMMENTS_FILE,
            path: `${path}.on.note`,
            message: `\`${on.note}\` is no note of the canvas`,
          })
        }
        return
      }
      const info = screenInfo.get(on.screen)
      if (info === undefined || !Object.hasOwn(screensIn, on.screen)) {
        faults.push({
          file: COMMENTS_FILE,
          path: `${path}.on.screen`,
          message: `\`${on.screen}\` is no screen of the project`,
        })
        return
      }
      const element = on.element !== undefined && !info.reachable.has(on.element)
      const state = on.state !== undefined && !info.states.has(on.state)
      if (element || state) {
        lost.push({
          thread: thread.id,
          screen: on.screen,
          ...(element ? { element: on.element } : {}),
          ...(state ? { state: on.state } : {}),
        })
      }
    })
  }

  if (faults.length > 0) return { faults }
  const project: Project = {
    manifest: manifest as ProjectManifest,
    systems,
    palettes,
    screens: screensIn as Record<string, Screen>,
    blocks: blocksIn as Record<string, Block>,
    assets,
    files: filesIn as Record<string, Uint8Array>,
    canvas: canvasIn as Canvas,
    comments: commentsIn as CommentThread[],
  }
  if (scope === undefined) {
    rememberAccepted(input, registry)
    rememberAccepted(project, registry)
  }
  return { project, lost }
}
