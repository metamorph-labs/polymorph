import { paletteSchema, systemSchema } from '@polymorph/theme'

import { checkProject, type CheckResult } from './check'
import { idMaker, isId, matchBlockIds, matchIds, type MatchOptions, type RandomBytes } from './ids'
import type {
  Asset,
  Block,
  Canvas,
  CommentThread,
  Fault,
  Project,
  ProjectFiles,
  ProjectRegistry,
  Screen,
} from './model'
import {
  ASSETS_FILE,
  assetFile,
  blockFile,
  CANVAS_FILE,
  COMMENTS_FILE,
  MANIFEST_FILE,
  paletteFile,
  screenFile,
  sortedAssets,
  systemFile,
} from './names'
import { LIMITS, readableSize, sanitiseSvg } from './safe'
import {
  isAssetReference,
  isElementValue,
  isEachValue,
  isObjectForm,
  isPlacement,
  isWhenValue,
} from './tree'
import { upgrade } from './upgrade'

/**
 * A project as the files of its folder, and back.
 *
 * Writing is deterministic: the same project gives the same bytes, whatever order its objects'
 * keys were built in, so a change is a small diff and a project kept in git reads well. Each
 * object's keys are written in a fixed order: the order this module names for the project's own
 * documents, the order of the theme's schema for a system or a palette (with `register` after
 * `name`, as the house systems in `design/systems/` have it), and alphabetical order for keys
 * that are data, such as props, a record or a state's sample values. Lists keep their order.
 * Every file is two-space JSON with a final newline, so a house system's file is byte-identical
 * to the one in `design/systems/`.
 *
 * `history/` is not written here: the history module writes it.
 */

/* -------------------------------------------------------------------------- */
/* Key order                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * The order of an object's keys and of what it holds. `keys` come first, in their order; any
 * other key follows in alphabetical order. `fields` orders what a key holds, `values` what each
 * key of a record holds and `items` what each item of a list holds. An object with no order
 * written for it is in alphabetical order, at every depth.
 */
export interface KeyOrder {
  keys?: readonly string[]
  fields?: Readonly<Record<string, KeyOrder>>
  values?: KeyOrder
  items?: KeyOrder
  /** A value whose form decides its order, such as an element or a binding. */
  form?: (value: Record<string, unknown>) => KeyOrder
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const alphabetical = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** A value rebuilt with its keys in order, at every depth. */
export function ordered(value: unknown, order?: KeyOrder): unknown {
  if (Array.isArray(value)) return value.map((item) => ordered(item, order?.items))
  if (!isRecord(value)) return value
  const shape = order?.form?.(value) ?? order
  const first = (shape?.keys ?? []).filter((key) => Object.hasOwn(value, key))
  const rest = Object.keys(value)
    .filter((key) => !first.includes(key))
    .sort(alphabetical)
  const out: Record<string, unknown> = {}
  for (const key of [...first, ...rest]) {
    const inner = shape?.fields?.[key] ?? shape?.values
    Object.defineProperty(out, key, {
      value: ordered(value[key], inner),
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  return out
}

/** A document as a file: two-space JSON with a final newline. */
export const jsonText = (value: unknown, order?: KeyOrder): string =>
  `${JSON.stringify(ordered(value, order), null, 2)}\n`

/* ---- the theme's documents, in the order of the theme's schemas ---------- */

interface ZodLike {
  _zod: { def: Record<string, unknown> & { type: string } }
}

/** The key order a zod schema declares, read from its definition. */
function zodOrder(schema: unknown, depth = 0): KeyOrder | undefined {
  if (depth > 32 || typeof schema !== 'object' || schema === null || !('_zod' in schema)) {
    return undefined
  }
  const def = (schema as ZodLike)._zod.def
  switch (def.type) {
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault':
    case 'readonly':
    case 'catch':
    case 'nonoptional':
      return zodOrder(def['innerType'], depth + 1)
    case 'pipe':
      return zodOrder(def['in'], depth + 1)
    case 'lazy':
      return zodOrder((def['getter'] as () => unknown)(), depth + 1)
    case 'array':
      return { items: zodOrder(def['element'], depth + 1) ?? {} }
    case 'record':
      return { values: zodOrder(def['valueType'], depth + 1) ?? {} }
    case 'object': {
      const shape = def['shape'] as Record<string, unknown>
      const fields: Record<string, KeyOrder> = {}
      for (const [key, field] of Object.entries(shape)) {
        const inner = zodOrder(field, depth + 1)
        if (inner !== undefined) fields[key] = inner
      }
      return { keys: Object.keys(shape), fields }
    }
    case 'union': {
      // Each option's keys in turn, each key once: a discriminated union's options share theirs.
      const options = (def['options'] as unknown[]).map((option) => zodOrder(option, depth + 1))
      const keys: string[] = []
      const fields: Record<string, KeyOrder> = {}
      for (const option of options) {
        for (const key of option?.keys ?? []) if (!keys.includes(key)) keys.push(key)
        for (const [key, field] of Object.entries(option?.fields ?? {})) fields[key] ??= field
      }
      return keys.length === 0 ? undefined : { keys, fields }
    }
    default:
      return undefined
  }
}

/** A system's key order: the schema's, with `register` after `name`, as the house files have it. */
export const SYSTEM_ORDER: KeyOrder = (() => {
  const order = zodOrder(systemSchema) ?? {}
  const keys = (order.keys ?? []).filter((key) => key !== 'register')
  keys.splice(keys.indexOf('name') + 1, 0, 'register')
  return { ...order, keys }
})()

export const PALETTE_ORDER: KeyOrder = zodOrder(paletteSchema) ?? {}

/* ---- the project's own documents ----------------------------------------- */

const PAIRING_ORDER: KeyOrder = { keys: ['system', 'palette'] }

export const MANIFEST_ORDER: KeyOrder = {
  keys: ['format', 'polymorph', 'name', 'main', 'screens', 'blocks'],
  fields: { main: PAIRING_ORDER },
}

/** The order of a value in a screen, by the form it is written in. A list of values holds values. */
const VALUE_ORDER: KeyOrder = {
  form: (value) => {
    if (isElementValue(value)) return ELEMENT_ORDER
    if (isPlacement(value)) return { keys: ['$block', 'id'] }
    if (isAssetReference(value)) return { keys: ['$asset'] }
    if (isEachValue(value)) {
      return { keys: ['$each', 'as', 'key', 'element'], fields: { element: VALUE_ORDER } }
    }
    if (isWhenValue(value)) {
      return { keys: ['$when', 'cases'], fields: { cases: { values: VALUE_ORDER } } }
    }
    if (isObjectForm(value)) {
      return { keys: ['$object'], fields: { $object: { values: VALUE_ORDER } } }
    }
    if (typeof value['$'] === 'string') return { keys: ['$', 'with'] }
    return { values: VALUE_ORDER }
  },
  get items(): KeyOrder {
    return VALUE_ORDER
  },
}

const ELEMENT_ORDER: KeyOrder = {
  keys: ['id', 'component', 'props', 'children', 'states', 'exception'],
  fields: {
    props: { values: VALUE_ORDER },
    children: { items: VALUE_ORDER },
    exception: { keys: ['rung', 'because'] },
  },
}

export const SCREEN_ORDER: KeyOrder = {
  keys: ['spec', 'id', 'name', 'purpose', 'platform', 'theme', 'types', 'inputs', 'states', 'root'],
  fields: {
    theme: PAIRING_ORDER,
    inputs: { items: { keys: ['name', 'type', 'doc'] } },
    states: { items: { keys: ['id', 'name', 'data'] } },
    root: ELEMENT_ORDER,
  },
}

export const BLOCK_ORDER: KeyOrder = {
  keys: ['id', 'name', 'purpose', 'root'],
  fields: { root: ELEMENT_ORDER },
}

const ASSET_ORDER: KeyOrder = { keys: ['id', 'kind', 'name', 'file', 'family', 'shareable'] }

export const CANVAS_ORDER: KeyOrder = {
  keys: ['frames', 'groups', 'arrows', 'notes'],
  fields: {
    frames: {
      items: {
        keys: ['id', 'screen', 'x', 'y', 'width', 'height', 'state', 'mode', 'dir', 'theme'],
        fields: { theme: PAIRING_ORDER },
      },
    },
    groups: { items: { keys: ['id', 'name', 'frames'] } },
    arrows: {
      items: {
        keys: ['id', 'from', 'to'],
        fields: { from: { keys: ['screen', 'element'] }, to: { keys: ['screen', 'state'] } },
      },
    },
    notes: { items: { keys: ['id', 'x', 'y', 'width', 'text', 'kind'] } },
  },
}

const THREAD_ORDER: KeyOrder = {
  keys: ['id', 'on', 'resolved', 'comments'],
  fields: {
    on: { keys: ['screen', 'element', 'state', 'note'] },
    comments: { items: { keys: ['id', 'author', 'at', 'text'] } },
  },
}

/* -------------------------------------------------------------------------- */
/* Writing                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The project as the files of its folder, by path: text files as strings, assets as bytes. The
 * paths come in a fixed order: the manifest, the systems and palettes by name, the screens and
 * blocks in the manifest's order, the assets, the canvas and the comments.
 */
export function toFiles(project: Project): Map<string, string | Uint8Array> {
  const files = new Map<string, string | Uint8Array>()
  files.set(MANIFEST_FILE, jsonText(project.manifest, MANIFEST_ORDER))
  for (const name of Object.keys(project.systems).sort(alphabetical)) {
    files.set(systemFile(name), jsonText(project.systems[name], SYSTEM_ORDER))
  }
  for (const name of Object.keys(project.palettes).sort(alphabetical)) {
    files.set(paletteFile(name), jsonText(project.palettes[name], PALETTE_ORDER))
  }
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined) files.set(screenFile(screen), jsonText(screen, SCREEN_ORDER))
  }
  for (const id of project.manifest.blocks) {
    const block = project.blocks[id]
    if (block !== undefined) files.set(blockFile(block), jsonText(block, BLOCK_ORDER))
  }
  const assets = sortedAssets(Object.values(project.assets))
  files.set(
    ASSETS_FILE,
    jsonText({ assets }, { keys: ['assets'], fields: { assets: { items: ASSET_ORDER } } }),
  )
  for (const asset of assets) {
    const bytes = project.files[asset.id]
    if (bytes !== undefined) files.set(assetFile(asset), bytes)
  }
  files.set(CANVAS_FILE, jsonText(project.canvas, CANVAS_ORDER))
  files.set(
    COMMENTS_FILE,
    jsonText(
      { threads: project.comments },
      { keys: ['threads'], fields: { threads: { items: THREAD_ORDER } } },
    ),
  )
  return files
}

/* -------------------------------------------------------------------------- */
/* Reading                                                                    */
/* -------------------------------------------------------------------------- */

export interface ReadOptions {
  /**
   * The project as it was before these files changed. A screen or block whose ids an agent or a
   * person removed takes the ids of its counterpart in it (`matchIds`); without it, such a part
   * gets new ids.
   */
  previous?: Project
  random?: RandomBytes
}

const SYSTEM_PATH = /^systems\/([^/]+)\.json$/
const PALETTE_PATH = /^palettes\/([^/]+)\.json$/
const SCREEN_PATH = /^screens\/[^/]+\.json$/
const BLOCK_PATH = /^blocks\/[^/]+\.json$/

const utf8 = new TextDecoder('utf-8', { fatal: true })
const encoder = new TextEncoder()

/** A file's text, or a fault when its bytes are not UTF-8. */
function textOf(content: string | Uint8Array): string | null {
  if (typeof content === 'string') return content
  try {
    return utf8.decode(content)
  } catch {
    return null
  }
}

/**
 * Reads a project from the files of its folder (or of a project file, `bundle.ts`), and checks
 * it.
 *
 * An older format is upgraded first, and a newer one is refused with the version that reads it
 * (`upgrade.ts`). A file the layout does not name, such as a README beside the systems, is left
 * alone. What a hand or an agent can leave out without doubt about what it meant is filled in:
 * an id on a screen, a block, a state or an element (from `previous` where it can be matched,
 * else new); a screen or block file the manifest does not list, which joins the end of its list
 * in the order of the file names; an empty canvas and no comments when their files are absent.
 * An SVG is read through `sanitiseSvg`. Anything else wrong is a fault.
 */
export function fromFiles(
  input: ProjectFiles,
  registry: ProjectRegistry,
  options: ReadOptions = {},
): CheckResult {
  let total = 0
  for (const content of input.values())
    total += typeof content === 'string' ? content.length : content.byteLength
  if (total > LIMITS.project) {
    return {
      faults: [
        {
          file: '',
          path: '$',
          message: `a project may be at most ${readableSize(LIMITS.project)}, and this one is ${readableSize(total)}`,
        },
      ],
    }
  }
  const upgraded = upgrade(input, options.random)
  if ('faults' in upgraded) return upgraded
  const files = upgraded.files

  const faults: Fault[] = []
  const json = (path: string): unknown => {
    const content = files.get(path)
    if (content === undefined) return undefined
    const text = textOf(content)
    if (text === null) {
      faults.push({ file: path, path: '$', message: 'the file is not UTF-8 text' })
      return undefined
    }
    try {
      return JSON.parse(text) as unknown
    } catch (error) {
      faults.push({
        file: path,
        path: '$',
        message: `the file is not JSON: ${(error as Error).message}`,
      })
      return undefined
    }
  }
  const paths = [...files.keys()].sort(alphabetical)
  const define = (record: Record<string, unknown>, key: string, value: unknown) =>
    Object.defineProperty(record, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    })

  const manifest = json(MANIFEST_FILE)
  if (!files.has(MANIFEST_FILE)) {
    faults.push({ file: MANIFEST_FILE, path: '$', message: 'a project has a `project.json`' })
  }

  const systems: Record<string, unknown> = {}
  const palettes: Record<string, unknown> = {}
  for (const path of paths) {
    const system = SYSTEM_PATH.exec(path)?.[1]
    if (system !== undefined) define(systems, system, json(path))
    const palette = PALETTE_PATH.exec(path)?.[1]
    if (palette !== undefined) define(palettes, palette, json(path))
  }

  // Screens and blocks, with their ids matched or made.
  const previous = options.previous
  const previousIds = new Set<string>()
  const claimed = new Set<string>()
  const claim = (ids: Iterable<string>) => {
    for (const id of ids) claimed.add(id)
  }
  const nodeIds = (root: unknown): string[] => {
    const out: string[] = []
    const walk = (at: unknown) => {
      if (Array.isArray(at)) at.forEach(walk)
      else if (isRecord(at)) {
        if ((isElementValue(at) || isPlacement(at)) && typeof at.id === 'string') out.push(at.id)
        Object.values(at).forEach(walk)
      }
    }
    walk(root)
    return out
  }
  if (previous !== undefined) {
    for (const screen of Object.values(previous.screens))
      for (const id of nodeIds(screen.root)) previousIds.add(id)
    for (const block of Object.values(previous.blocks))
      for (const id of nodeIds(block.root)) previousIds.add(id)
  }
  /** The ids another part of the previous project held, and those claimed by a file read already. */
  const takenFor = (ownPrevious: readonly string[]): MatchOptions['taken'] => {
    const mine = new Set(ownPrevious)
    return new Set([...claimed, ...[...previousIds].filter((id) => !mine.has(id))])
  }
  const matchOptions = (ownPrevious: readonly string[]): MatchOptions => ({
    taken: takenFor(ownPrevious),
    ...(options.random === undefined ? {} : { random: options.random }),
  })

  const fresh = idMaker(claimed, options.random)
  const screens: Record<string, unknown> = {}
  const screenOrder: string[] = []
  for (const path of paths.filter((candidate) => SCREEN_PATH.test(candidate))) {
    const raw = json(path)
    if (!isRecord(raw) || !isRecord(raw['root'])) {
      // The checker says what is wrong with it, under the id it names or one it is given.
      const id =
        isRecord(raw) && isId(raw['id'], 'screen')
          ? raw['id']
          : `scr_${String(screenOrder.length).padStart(8, '0')}`
      define(screens, id, raw)
      screenOrder.push(id)
      continue
    }
    const before =
      previous === undefined
        ? undefined
        : ((isId(raw['id'], 'screen') && Object.hasOwn(previous.screens, raw['id'])
            ? previous.screens[raw['id']]
            : undefined) ??
          Object.values(previous.screens).find((screen) => screenFile(screen) === path))
    const matched = matchIds(
      before,
      raw as unknown as Screen,
      matchOptions(before === undefined ? [] : nodeIds(before.root)),
    )
    // A screen file copied from another keeps that one's id; the copy, read second, gets its own.
    const screen = Object.hasOwn(screens, matched.id)
      ? { ...matched, id: fresh('screen') }
      : matched
    claim([screen.id, ...nodeIds(screen.root)])
    define(screens, screen.id, screen)
    screenOrder.push(screen.id)
  }

  const blocks: Record<string, unknown> = {}
  const blockOrder: string[] = []
  for (const path of paths.filter((candidate) => BLOCK_PATH.test(candidate))) {
    const raw = json(path)
    if (!isRecord(raw) || !isRecord(raw['root'])) {
      const id =
        isRecord(raw) && isId(raw['id'], 'block')
          ? raw['id']
          : `blk_${String(blockOrder.length).padStart(8, '0')}`
      define(blocks, id, raw)
      blockOrder.push(id)
      continue
    }
    const before =
      previous === undefined
        ? undefined
        : ((isId(raw['id'], 'block') && Object.hasOwn(previous.blocks, raw['id'])
            ? previous.blocks[raw['id']]
            : undefined) ??
          Object.values(previous.blocks).find((block) => blockFile(block) === path))
    const matched = matchBlockIds(
      before,
      raw as unknown as Block,
      matchOptions(before === undefined ? [] : nodeIds(before.root)),
    )
    const block = Object.hasOwn(blocks, matched.id) ? { ...matched, id: fresh('block') } : matched
    claim([block.id, ...nodeIds(block.root)])
    define(blocks, block.id, block)
    blockOrder.push(block.id)
  }

  // Assets and their bytes.
  const assetsDocument = json(ASSETS_FILE)
  const assets: Record<string, unknown> = {}
  const bytes: Record<string, unknown> = {}
  const entries =
    isRecord(assetsDocument) && Array.isArray(assetsDocument['assets'])
      ? assetsDocument['assets']
      : []
  if (
    assetsDocument !== undefined &&
    !(isRecord(assetsDocument) && Array.isArray(assetsDocument['assets']))
  ) {
    faults.push({ file: ASSETS_FILE, path: '$', message: 'the file holds `{ "assets": [ … ] }`' })
  }
  entries.forEach((entry, index) => {
    if (!isRecord(entry)) {
      faults.push({ file: ASSETS_FILE, path: `$.assets[${index}]`, message: 'expected an object' })
      return
    }
    const id =
      isId(entry['id'], 'asset') && !Object.hasOwn(assets, entry['id'])
        ? entry['id']
        : fresh('asset')
    const asset = { ...entry, id }
    define(assets, id, asset)
    if (typeof entry['kind'] !== 'string' || typeof entry['file'] !== 'string') return
    if (!['font', 'icon', 'image'].includes(entry['kind'])) return
    const path = assetFile({ kind: entry['kind'] as Asset['kind'], file: entry['file'] })
    const content = files.get(path)
    if (content === undefined) return
    let data = typeof content === 'string' ? encoder.encode(content) : content
    if (path.endsWith('.svg')) {
      const text = textOf(data)
      const clean = text === null ? null : sanitiseSvg(text)
      if (clean?.ok === true) data = encoder.encode(clean.text)
    }
    define(bytes, id, data)
  })

  // The manifest's lists, with the parts it does not list at their ends.
  const manifestOut = isRecord(manifest)
    ? (() => {
        const listed = (field: 'screens' | 'blocks', order: readonly string[]) => {
          const list = Array.isArray(manifest[field]) ? (manifest[field] as unknown[]) : []
          return [...list, ...order.filter((id) => !list.includes(id))]
        }
        return {
          ...manifest,
          screens: listed('screens', screenOrder),
          blocks: listed('blocks', blockOrder),
        }
      })()
    : manifest

  const canvasDocument = json(CANVAS_FILE)
  const canvas: unknown = files.has(CANVAS_FILE)
    ? canvasDocument
    : ({ frames: [], groups: [], arrows: [], notes: [] } satisfies Canvas)
  const commentsDocument = json(COMMENTS_FILE)
  let comments: unknown = [] satisfies CommentThread[]
  if (files.has(COMMENTS_FILE)) {
    if (
      isRecord(commentsDocument) &&
      Array.isArray(commentsDocument['threads']) &&
      Object.keys(commentsDocument).length === 1
    ) {
      comments = commentsDocument['threads']
    } else if (commentsDocument !== undefined) {
      faults.push({
        file: COMMENTS_FILE,
        path: '$',
        message: 'the file holds `{ "threads": [ … ] }`',
      })
    }
  }
  if (isRecord(assetsDocument) && Object.keys(assetsDocument).some((key) => key !== 'assets')) {
    faults.push({
      file: ASSETS_FILE,
      path: '$',
      message: 'the file holds `{ "assets": [ … ] }` and nothing else',
    })
  }
  if (faults.length > 0) return { faults }

  return checkProject(
    {
      manifest: manifestOut,
      systems,
      palettes,
      screens,
      blocks,
      assets,
      files: bytes,
      canvas,
      comments,
    },
    registry,
  )
}
