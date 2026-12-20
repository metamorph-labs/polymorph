/**
 * What an operation is checked against before it applies: that each screen and block it touches
 * is still a lawful screen in the registry, that each system and palette it touches still parses,
 * and that every id in the project is well formed and unique and every reference resolves.
 *
 * A screen is checked as the spec validator checks any screen, after the fields a project adds are
 * taken out: ids and states dropped, a placed block replaced by the block's tree, an asset by the
 * path of its file. The additions themselves are checked here: an element's states name the
 * screen's states, a state's data names the screen's inputs, a placed block and an asset resolve.
 *
 * Every function returns faults, each a path into the project and a sentence; none throws.
 */

import { paletteSchema, systemSchema } from '@polymorph/theme'
import type { Registry } from '@polymorph/registry'
import { auditExceptions } from '@polymorph/registry/exceptions'
import { validateSpec } from '@polymorph/spec/validate'

import type { Fault, Project, Screen } from './model'
import {
  assetsIn,
  blocksIn,
  isAssetReference,
  isElementNode,
  isPlacement,
  isRecord,
  isTreeNode,
  places,
} from './places'

/**
 * What the core reads of the registry: the members with their props, parts and the tokens their
 * stylesheets read, the exception primitives, the icon roles, the named data types and the theme
 * catalogue. The registry the docs site loads (`registry/registry.json`) is one; the MCP server's
 * is another.
 */
export type ProjectRegistry = Pick<
  Registry,
  'components' | 'exceptions' | 'icons' | 'theme' | 'dataTypes'
>

/** A lasting id: a prefix of letters, an underscore and eight base-36 characters. */
export const ID_PATTERN = /^[a-z]+_[a-z0-9]{8}$/

/** The kebab-case form of a name, which names its file: `InboxView` is `inbox-view`. */
export function kebab(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
}

/** The path an asset's bytes are kept at, which a screen names where it names the asset. */
export function assetPath(project: Project, id: string): string | undefined {
  const asset = project.assets[id]
  return asset === undefined ? undefined : `assets/${asset.kind}s/${asset.file}`
}

/* -------------------------------------------------------------------------- */
/* Screens and blocks                                                         */
/* -------------------------------------------------------------------------- */

/**
 * A value with the project's additions taken out, as the spec validator reads it: no ids, no
 * element states, each placed block replaced by its tree and each asset by its file's path. A
 * block that does not resolve, or that places itself, is left as it is, and the reference check
 * reports it.
 */
function lowered(value: unknown, project: Project, stack: readonly string[]): unknown {
  if (Array.isArray(value)) return value.map((item) => lowered(item, project, stack))
  if (!isRecord(value)) return value
  if (isPlacement(value)) {
    const block = project.blocks[value.$block]
    if (block === undefined || stack.includes(value.$block)) return value
    return lowered(block.root, project, [...stack, value.$block])
  }
  if (isAssetReference(value)) return assetPath(project, value.$asset) ?? value
  const next: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(value)) {
    if (isElementNode(value) && (key === 'id' || key === 'states')) continue
    next[key] = lowered(field, project, stack)
  }
  return next
}

/** The faults of the blocks and assets a tree names: each resolves, and no block places itself. */
function referenceFaults(
  root: unknown,
  project: Project,
  at: string,
  stack: readonly string[],
): Fault[] {
  const faults: Fault[] = []
  for (const id of new Set(blocksIn(root))) {
    const block = project.blocks[id]
    if (block === undefined) {
      faults.push({ path: at, message: `places the block \`${id}\`, which the project lacks` })
    } else if (stack.includes(id)) {
      faults.push({ path: at, message: `places the block \`${id}\` inside itself` })
    } else {
      faults.push(...referenceFaults(block.root, project, at, [...stack, id]))
    }
  }
  for (const id of new Set(assetsIn(root))) {
    if (project.assets[id] === undefined) {
      faults.push({ path: at, message: `names the asset \`${id}\`, which the project lacks` })
    }
  }
  return faults
}

/** The spec validator's faults, each with its path moved under `at`. */
function specFaults(registry: ProjectRegistry, document: unknown, at: string): Fault[] {
  return validateSpec(registry, document).faults.map((fault) => ({
    path: `${at}${fault.path.slice(1)}`,
    message: fault.message,
  }))
}

/**
 * The faults of one screen: its additions, the blocks and assets it names, and the spec
 * validator's verdict on the screen with the additions taken out.
 */
export function screenFaults(project: Project, screen: Screen, registry: ProjectRegistry): Fault[] {
  const at = `screens.${screen.id}`
  const faults: Fault[] = []
  const inputs = new Set((screen.inputs ?? []).map((input) => input.name))
  const states = new Set<string>()
  ;(screen.states ?? []).forEach((state, index) => {
    states.add(state.id)
    for (const key of Object.keys(isRecord(state.data) ? state.data : {})) {
      if (!inputs.has(key)) {
        faults.push({
          path: `${at}.states[${index}].data.${key}`,
          message: `gives a value to \`${key}\`, which is not one of the screen's inputs`,
        })
      }
    }
  })
  for (const place of places(screen.root)) {
    const shown = isElementNode(place.node) ? place.node.states : undefined
    for (const state of shown ?? []) {
      if (!states.has(state)) {
        faults.push({
          path: `${at}.${place.path}.states`,
          message: `shows in the state \`${state}\`, which the screen does not have`,
        })
      }
    }
  }
  faults.push(...referenceFaults(screen.root, project, at, []))
  if (faults.length > 0) return faults
  const { id: _id, theme: _theme, states: _states, ...spec } = screen
  return specFaults(registry, { ...spec, root: lowered(screen.root, project, []) }, at)
}

/**
 * The faults of one block, checked as the tree of a screen with no inputs: a block is a fragment
 * that takes the look of the screen it sits on, and binds nothing of that screen's.
 */
export function blockFaults(project: Project, id: string, registry: ProjectRegistry): Fault[] {
  const block = project.blocks[id]
  const at = `blocks.${id}`
  if (block === undefined) return [{ path: at, message: 'the project has no such block' }]
  const faults = referenceFaults(block.root, project, at, [id])
  for (const place of places(block.root)) {
    if (isElementNode(place.node) && place.node.states !== undefined) {
      faults.push({
        path: `${at}.${place.path}.states`,
        message: 'an element in a block shows in every state of the screen it sits on',
      })
    }
  }
  if (faults.length > 0) return faults
  return specFaults(
    registry,
    {
      spec: 'polymorph-screen/1',
      name: 'Block',
      purpose: block.purpose ?? block.name,
      inputs: [],
      root: lowered(block.root, project, [id]),
    },
    at,
  )
}

/* -------------------------------------------------------------------------- */
/* Systems and palettes                                                       */
/* -------------------------------------------------------------------------- */

/** The faults of one system: the theme's schema, and the registry's half of the exceptions law. */
export function systemFaults(project: Project, name: string, registry: ProjectRegistry): Fault[] {
  const system = project.systems[name]
  const at = `systems.${name}`
  if (system === undefined) return [{ path: at, message: 'the project has no such system' }]
  const parsed = systemSchema.safeParse(system)
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      path: [at, ...issue.path].join('.'),
      message: issue.message,
    }))
  }
  const faults: Fault[] = []
  if (system.name !== name) {
    faults.push({ path: `${at}.name`, message: `names itself \`${system.name}\`` })
  }
  ;(system.overrides?.exceptions ?? []).forEach((exception, index) => {
    for (const message of auditExceptions(registry.components, [exception])) {
      faults.push({ path: `${at}.overrides.exceptions[${index}]`, message })
    }
  })
  return faults
}

/** The faults of one palette: the theme's schema. */
export function paletteFaults(project: Project, name: string): Fault[] {
  const palette = project.palettes[name]
  const at = `palettes.${name}`
  if (palette === undefined) return [{ path: at, message: 'the project has no such palette' }]
  const parsed = paletteSchema.safeParse(palette)
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      path: [at, ...issue.path].join('.'),
      message: issue.message,
    }))
  }
  return palette.name === name
    ? []
    : [{ path: `${at}.name`, message: `names itself \`${palette.name}\`` }]
}

/* -------------------------------------------------------------------------- */
/* Ids and references                                                         */
/* -------------------------------------------------------------------------- */

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/**
 * The faults of the project as a whole: every id well formed and once in the project, every
 * record keyed by what it holds, the manifest's lists the same as what the project holds, and
 * every reference resolved. A comment's element is the one reference that may not resolve: its
 * thread has lost its place, and is kept.
 */
export function integrityFaults(project: Project): Fault[] {
  const faults: Fault[] = []
  const fault = (path: string, message: string) => faults.push({ path, message })
  const seen = new Map<string, string>()
  const own = (id: unknown, path: string) => {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
      fault(path, `\`${String(id)}\` is not an id: a prefix, an underscore and eight characters`)
      return
    }
    const first = seen.get(id)
    if (first !== undefined) fault(path, `the id \`${id}\` is already used at ${first}`)
    else seen.set(id, path)
  }
  const pairing = (value: unknown, path: string) => {
    if (!isRecord(value)) return fault(path, 'a pairing is a system and a palette')
    if (project.systems[String(value['system'])] === undefined) {
      fault(`${path}.system`, `names the system \`${String(value['system'])}\`, which is not here`)
    }
    if (project.palettes[String(value['palette'])] === undefined) {
      fault(
        `${path}.palette`,
        `names the palette \`${String(value['palette'])}\`, which is not here`,
      )
    }
  }

  const { manifest } = project
  if (typeof manifest.name !== 'string' || manifest.name.trim() === '') {
    fault('manifest.name', 'a project has a name')
  }
  pairing(manifest.main, 'manifest.main')
  const sameSet = (listed: readonly string[], held: readonly string[], path: string) => {
    const set = new Set(listed)
    if (set.size !== listed.length) fault(path, 'lists an id twice')
    if (listed.length !== held.length || held.some((id) => !set.has(id))) {
      fault(path, 'lists other ids than the project holds')
    }
  }
  sameSet(manifest.screens, Object.keys(project.screens), 'manifest.screens')
  sameSet(manifest.blocks, Object.keys(project.blocks), 'manifest.blocks')

  for (const [name, system] of Object.entries(project.systems)) {
    if (system.name !== name) fault(`systems.${name}.name`, `names itself \`${system.name}\``)
  }
  for (const [name, palette] of Object.entries(project.palettes)) {
    if (palette.name !== name) fault(`palettes.${name}.name`, `names itself \`${palette.name}\``)
  }

  const screenNames = new Map<string, string>()
  const statesOf = new Map<string, Set<string>>()
  const elementsOf = new Map<string, Set<string>>()
  for (const [key, screen] of Object.entries(project.screens)) {
    const at = `screens.${key}`
    if (screen.id !== key) fault(`${at}.id`, `is keyed \`${key}\` and has the id \`${screen.id}\``)
    own(screen.id, `${at}.id`)
    const file = kebab(String(screen.name))
    const other = screenNames.get(file)
    if (other !== undefined)
      fault(`${at}.name`, `shares its file name with the screen \`${other}\``)
    screenNames.set(file, key)
    if (screen.theme !== undefined) pairing(screen.theme, `${at}.theme`)
    const states = new Set<string>()
    ;(screen.states ?? []).forEach((state, index) => {
      own(state.id, `${at}.states[${index}].id`)
      states.add(state.id)
      if (typeof state.name !== 'string' || state.name.trim() === '') {
        fault(`${at}.states[${index}].name`, 'a state has a name')
      }
    })
    statesOf.set(key, states)
    const elements = new Set<string>()
    for (const place of places(screen.root)) {
      if (isElementNode(place.node) || place.node.id !== undefined) {
        own(place.node.id, `${at}.${place.path}.id`)
      }
      if (typeof place.node.id === 'string') elements.add(place.node.id)
    }
    elementsOf.set(key, elements)
  }

  const blockNames = new Map<string, string>()
  for (const [key, block] of Object.entries(project.blocks)) {
    const at = `blocks.${key}`
    if (block.id !== key) fault(`${at}.id`, `is keyed \`${key}\` and has the id \`${block.id}\``)
    own(block.id, `${at}.id`)
    const file = kebab(String(block.name))
    if (file === '') fault(`${at}.name`, 'a block has a name')
    const other = blockNames.get(file)
    if (other !== undefined) fault(`${at}.name`, `shares its file name with the block \`${other}\``)
    blockNames.set(file, key)
    if (!isElementNode(block.root)) fault(`${at}.root`, 'a block holds one element')
    else {
      for (const place of places(block.root)) {
        if (isElementNode(place.node) || place.node.id !== undefined) {
          own(place.node.id, `${at}.${place.path}.id`)
        }
      }
    }
  }

  const assetFiles = new Set<string>()
  for (const [key, asset] of Object.entries(project.assets)) {
    const at = `assets.${key}`
    if (asset.id !== key) fault(`${at}.id`, `is keyed \`${key}\` and has the id \`${asset.id}\``)
    own(asset.id, `${at}.id`)
    if (!['font', 'icon', 'image'].includes(asset.kind)) {
      fault(`${at}.kind`, 'an asset is a font, an icon or an image')
    }
    if (typeof asset.file !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(asset.file)) {
      fault(`${at}.file`, 'a file name is letters, digits, dots, dashes and underscores')
    }
    const path = `${asset.kind}/${asset.file}`
    if (assetFiles.has(path)) fault(`${at}.file`, 'another asset of its kind has this file name')
    assetFiles.add(path)
    if (!(project.files[key] instanceof Uint8Array)) fault(`files.${key}`, 'the asset has no bytes')
  }
  for (const key of Object.keys(project.files)) {
    if (project.assets[key] === undefined) fault(`files.${key}`, 'bytes with no asset')
  }

  const frames = new Set<string>()
  project.canvas.frames.forEach((frame, index) => {
    const at = `canvas.frames[${index}]`
    own(frame.id, `${at}.id`)
    frames.add(frame.id)
    if (project.screens[frame.screen] === undefined) {
      fault(`${at}.screen`, `draws the screen \`${frame.screen}\`, which is not here`)
    } else if (frame.state !== undefined && !statesOf.get(frame.screen)?.has(frame.state)) {
      fault(`${at}.state`, `shows the state \`${frame.state}\`, which its screen does not have`)
    }
    for (const field of ['x', 'y', 'width', 'height'] as const) {
      if (!isNumber(frame[field])) fault(`${at}.${field}`, 'is a number')
    }
    if (!(frame.width > 0 && frame.height > 0)) fault(at, 'a frame has a width and a height')
    if (frame.mode !== undefined && frame.mode !== 'light' && frame.mode !== 'dark') {
      fault(`${at}.mode`, 'a mode is light or dark')
    }
    if (frame.dir !== undefined && frame.dir !== 'ltr' && frame.dir !== 'rtl') {
      fault(`${at}.dir`, 'a direction is ltr or rtl')
    }
    if (frame.theme !== undefined) pairing(frame.theme, `${at}.theme`)
  })
  project.canvas.groups.forEach((group, index) => {
    const at = `canvas.groups[${index}]`
    own(group.id, `${at}.id`)
    if (typeof group.name !== 'string') fault(`${at}.name`, 'a group has a name')
    if (new Set(group.frames).size !== group.frames.length)
      fault(`${at}.frames`, 'lists a frame twice')
    for (const frame of group.frames) {
      if (!frames.has(frame))
        fault(`${at}.frames`, `holds the frame \`${frame}\`, which is not here`)
    }
  })
  project.canvas.arrows.forEach((arrow, index) => {
    const at = `canvas.arrows[${index}]`
    own(arrow.id, `${at}.id`)
    if (!elementsOf.get(arrow.from.screen)?.has(arrow.from.element)) {
      fault(`${at}.from`, `starts at \`${arrow.from.element}\`, which its screen does not hold`)
    }
    if (project.screens[arrow.to.screen] === undefined) {
      fault(`${at}.to.screen`, `opens the screen \`${arrow.to.screen}\`, which is not here`)
    } else if (
      arrow.to.state !== undefined &&
      !statesOf.get(arrow.to.screen)?.has(arrow.to.state)
    ) {
      fault(`${at}.to.state`, `opens the state \`${arrow.to.state}\`, which its screen lacks`)
    }
  })
  const notes = new Set<string>()
  project.canvas.notes.forEach((note, index) => {
    const at = `canvas.notes[${index}]`
    own(note.id, `${at}.id`)
    notes.add(note.id)
    for (const field of ['x', 'y', 'width'] as const) {
      if (!isNumber(note[field])) fault(`${at}.${field}`, 'is a number')
    }
    if (typeof note.text !== 'string') fault(`${at}.text`, 'a note holds text')
    if (note.kind !== 'note' && note.kind !== 'label') fault(`${at}.kind`, 'is a note or a label')
  })
  project.comments.forEach((thread, index) => {
    const at = `comments[${index}]`
    own(thread.id, `${at}.id`)
    if ('note' in thread.on) {
      if (!notes.has(thread.on.note)) fault(`${at}.on.note`, 'is on a note that is not here')
    } else if (project.screens[thread.on.screen] === undefined) {
      fault(`${at}.on.screen`, `is on the screen \`${thread.on.screen}\`, which is not here`)
    } else if (
      thread.on.state !== undefined &&
      !statesOf.get(thread.on.screen)?.has(thread.on.state)
    ) {
      fault(`${at}.on.state`, `is on the state \`${thread.on.state}\`, which its screen lacks`)
    }
    if (typeof thread.resolved !== 'boolean') fault(`${at}.resolved`, 'is true or false')
    thread.comments.forEach((comment, position) => {
      own(comment.id, `${at}.comments[${position}].id`)
      if (typeof comment.text !== 'string' || typeof comment.author !== 'string') {
        fault(`${at}.comments[${position}]`, 'a comment has an author and text')
      }
    })
  })
  return faults
}

/**
 * The ids used more than once in the project, as faults: the one check an operation passes on
 * its own inside a group, because an operation finds what it changes by id.
 */
export function repeatedIdFaults(project: Project): Fault[] {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  const count = (id: unknown) => {
    if (typeof id !== 'string') return
    if (seen.has(id)) repeated.add(id)
    seen.add(id)
  }
  for (const screen of Object.values(project.screens)) {
    count(screen.id)
    if (Array.isArray(screen.states)) screen.states.forEach((state) => count(state.id))
    if (isElementNode(screen.root)) places(screen.root).forEach((place) => count(place.node.id))
  }
  for (const block of Object.values(project.blocks)) {
    count(block.id)
    if (isElementNode(block.root)) places(block.root).forEach((place) => count(place.node.id))
  }
  Object.values(project.assets).forEach((asset) => count(asset.id))
  for (const list of [
    project.canvas.frames,
    project.canvas.groups,
    project.canvas.arrows,
    project.canvas.notes,
  ]) {
    list.forEach((item) => count(item.id))
  }
  for (const thread of project.comments) {
    count(thread.id)
    if (Array.isArray(thread.comments)) thread.comments.forEach((comment) => count(comment.id))
  }
  return [...repeated].map((id) => ({ path: id, message: `the id \`${id}\` is used twice` }))
}

/** Whether a value is a node with an id the integrity check would accept. */
export const hasId = (value: unknown): boolean =>
  isTreeNode(value) && typeof value.id === 'string' && ID_PATTERN.test(value.id)
