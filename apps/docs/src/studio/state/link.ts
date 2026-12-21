import {
  decodeLink,
  equal,
  freshIds,
  kebab,
  newId,
  type Block,
  type Fault,
  type IdKind,
  type LinkPayload,
  type Operation,
  type Palette,
  type Project,
  type ProjectRegistry,
  type Screen,
  type System,
} from '@polymorph/project'

import { screenTitle } from '../screen/names'

/**
 * Opening a Studio link: `/studio#open=v1.<kind>.<payload>`, which an agent makes with the MCP
 * server to hand a designer a theme or a screen. The fragment never reaches a server. Studio reads
 * it once, on load, checks it with the core's link module, asks the person whether to add what
 * it carries, and clears it from the address bar, so a reload does not offer it again.
 *
 * A theme becomes a system and a palette of the open project, each under a name the project does
 * not hold yet; a system or palette the project holds already, the same document under the same
 * name, is not added twice. A screen becomes a screen of the open project, with the blocks it
 * places, each with ids of its own, so nothing it carries can take the place of what the project
 * holds. A screen that carries its theme wears it, added the same way.
 */

/** What the fragment starts with. */
export const LINK_PREFIX = '#open='

/** The payload a page's fragment carries, or `null` when it carries none. */
export function linkIn(hash: string): string | null {
  return hash.startsWith(LINK_PREFIX) ? hash.slice(LINK_PREFIX.length) : null
}

/** Reads the link in a fragment: its checked payload, or the faults that keep it from opening. */
export async function readLink(
  text: string,
  registry: ProjectRegistry,
): Promise<{ payload: LinkPayload } | { faults: Fault[] }> {
  const read = await decodeLink(text, registry)
  return 'faults' in read ? read : { payload: read }
}

/** Takes the link out of the address bar, keeping the page's path and query. */
export function clearLink(location: Location = window.location, history: History = window.history) {
  if (linkIn(location.hash) === null) return
  history.replaceState(history.state, '', `${location.pathname}${location.search}`)
}

/** What a link carries, in words for the question Studio asks. */
export function arrives(payload: LinkPayload): string {
  if (payload.kind === 'theme') {
    return `the system “${payload.system.name}” and the palette “${payload.palette.name}”`
  }
  const blocks = payload.blocks.length
  const placed =
    blocks === 0 ? '' : ` and the ${blocks === 1 ? 'block' : `${blocks} blocks`} it places`
  const theme =
    payload.theme === undefined
      ? ''
      : `, in the system “${payload.theme.system.name}” and the palette “${payload.theme.palette.name}”`
  return `the screen “${screenTitle(payload.screen.name)}”${placed}${theme}`
}

/** A name the record does not hold: the name itself, or the name and the first free number. */
function free(name: string, taken: (name: string) => boolean, join = '-'): string {
  if (!taken(name)) return name
  for (let n = 2; ; n += 1) if (!taken(`${name}${join}${n}`)) return `${name}${join}${n}`
}

/**
 * The operations that add a theme to a project, its palette then its system, and the names they
 * are added under. A palette or system the project holds already as the same document keeps its
 * name and is not added again.
 */
function themeOps(
  project: Project,
  theme: { system: System; palette: Palette },
): { ops: Operation[]; system: string; palette: string } {
  const { moreContrast, ...colours } = theme.palette
  const keepsPartner = moreContrast !== undefined && Object.hasOwn(project.palettes, moreContrast)
  const ops: Operation[] = []
  const held = project.palettes[theme.palette.name]
  const { moreContrast: _heldPartner, ...heldColours } = held ?? {}
  const reusePalette = held !== undefined && equal(heldColours, colours)
  const palette = reusePalette
    ? theme.palette.name
    : free(theme.palette.name, (name) => Object.hasOwn(project.palettes, name))
  if (!reusePalette) {
    ops.push({
      type: 'palette.add',
      palette: { ...colours, name: palette, ...(keepsPartner ? { moreContrast } : {}) },
    })
  }
  const added = { ...theme.system, defaultPalette: palette }
  const heldSystem = project.systems[theme.system.name]
  const reuseSystem =
    heldSystem !== undefined && (equal(heldSystem, added) || equal(heldSystem, theme.system))
  const system = reuseSystem
    ? theme.system.name
    : free(theme.system.name, (name) => Object.hasOwn(project.systems, name))
  if (!reuseSystem) ops.push({ type: 'system.add', system: { ...added, name: system } })
  return { ops, system, palette }
}

/** A tree with each placed block pointing at its block's new id, and each element's states at theirs. */
function repointed<T>(value: T, blocks: Map<string, string>, states: Map<string, string>): T {
  const walk = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(walk)
    if (typeof item !== 'object' || item === null) return item
    const record = item as Record<string, unknown>
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(record)) {
      if (key === '$block' && typeof field === 'string') next[key] = blocks.get(field) ?? field
      else if (
        key === 'states' &&
        typeof record['component'] === 'string' &&
        Array.isArray(field)
      ) {
        next[key] = field.map((state) => states.get(state as string) ?? state)
      } else next[key] = walk(field)
    }
    return next
  }
  return walk(value) as T
}

/** The operations that add a link's screen and its blocks to a project, each with ids of its own. */
function screenOps(
  project: Project,
  payload: Extract<LinkPayload, { kind: 'screen' }>,
  make: (kind: IdKind) => string,
): Operation[] {
  const ops: Operation[] = []
  const blockIds = new Map<string, string>()
  const blockNames = new Set(Object.values(project.blocks).map((block) => kebab(block.name)))
  const placed: Block[] = payload.blocks.map((block) => {
    const id = make('block')
    blockIds.set(block.id, id)
    const name = free(block.name, (candidate) => blockNames.has(kebab(candidate)), ' ')
    blockNames.add(kebab(name))
    return { ...block, id, name, root: freshIds(block.root, make).value }
  })
  for (const block of placed) {
    ops.push({
      type: 'block.add',
      block: { ...block, root: repointed(block.root, blockIds, new Map()) },
    })
  }
  // A theme the screen carries is added as a theme link's is, and the screen wears it.
  const carried = payload.theme === undefined ? undefined : themeOps(project, payload.theme)
  if (carried !== undefined) ops.unshift(...carried.ops)
  const screen = payload.screen
  const states = new Map<string, string>()
  const copiedStates = screen.states?.map((state) => {
    const id = make('state')
    states.set(state.id, id)
    return { ...state, id }
  })
  const screenNames = new Set(Object.values(project.screens).map((held) => kebab(held.name)))
  const named = screen.theme
  const theme =
    carried !== undefined
      ? { system: carried.system, palette: carried.palette }
      : named !== undefined &&
          Object.hasOwn(project.systems, named.system) &&
          Object.hasOwn(project.palettes, named.palette)
        ? named
        : undefined
  // A screen in the project's main pairing names none, so it follows the project's main.
  const main = project.manifest.main
  const wears = theme !== undefined && !equal(theme, main)
  const { theme: _theme, ...rest } = screen
  const added: Screen = {
    ...rest,
    ...(wears ? { theme } : {}),
    id: make('screen'),
    name: free(screen.name, (candidate) => screenNames.has(kebab(candidate)), ''),
    ...(copiedStates === undefined ? {} : { states: copiedStates }),
    root: repointed(freshIds(screen.root, make).value, blockIds, states),
  }
  ops.push({ type: 'screen.add', screen: added })
  return ops
}

/** The operations that add what a link carries to a project, as one undoable step. */
export function linkOps(
  project: Project,
  payload: LinkPayload,
  make: (kind: IdKind) => string = newId,
): Operation[] {
  return payload.kind === 'theme'
    ? themeOps(project, payload).ops
    : screenOps(project, payload, make)
}

/** The label of the step that adds a link's theme or screen. */
export const linkLabel = (payload: LinkPayload): string =>
  payload.kind === 'theme' ? 'Add the look from a link' : 'Add the screen from a link'
