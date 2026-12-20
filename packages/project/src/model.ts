/**
 * The project model: the types every part of the core works in.
 *
 * Identity
 * - Systems and palettes are named by their `name` (kebab-case), as in a repository's `design/`
 *   folder. Their files are byte-identical to what `design/systems/*.json` holds, so a project
 *   folder and a product's `design/` folder are the same thing.
 * - Everything else has a lasting id: a prefix, an underscore and eight base-36 characters
 *   (`ids.ts`). An id is unique within the project, and the checker refuses a project with a
 *   repeated id. Selection, comments, arrows and history point at ids, never at tree positions.
 *
 * The project holds what is saved. What Studio shows (the selection, the zoom, the open panels,
 * the state on show) is view state, and none of it is here.
 */

import type { Platform } from '@polymorph/registry/platforms'
import type { Binding, ScreenInput, SpecException } from '@polymorph/spec/schema'
import type { SpecVocabulary } from '@polymorph/spec/validate'
import type { Palette, System } from '@polymorph/theme'

export type { Palette, System }

/** The format of a project, written into its manifest (`project.json`). */
export const PROJECT_FORMAT = 'polymorph-project/1'

/** The version number of `PROJECT_FORMAT`. `upgrade.ts` brings an older project up to it. */
export const PROJECT_VERSION = 1

/** The screen spec format a screen file is written in. */
export const SCREEN_FORMAT = 'polymorph-screen/1'

/**
 * What the core reads of the vocabulary: the members, the exception primitives and the icon
 * roles. The registry (`@polymorph/registry`'s `Registry`, which the docs site imports as
 * `REGISTRY`) is one, and the run-time table (`@polymorph/screen/vocabulary`) is another. The core
 * never imports one: the caller passes the one it has.
 */
export type ProjectRegistry = SpecVocabulary

/** A JSON value: what a file holds and what a state's sample data is. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

/** `project.json`. */
export interface ProjectManifest {
  format: typeof PROJECT_FORMAT
  /** The Polymorph version that last wrote the project, for the "needs a newer Studio" message. */
  polymorph: string
  name: string
  /** The pairing a screen wears when it names none. */
  main: Pairing
  /** Screen ids, in the order the project lists them. */
  screens: string[]
  /** Block ids, in the order the project lists them. */
  blocks: string[]
}

/** A system and a palette, each by its name. */
export interface Pairing {
  system: string
  palette: string
}

/* -------------------------------------------------------------------------- */
/* Screens                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * A block placed where an element can go. `id` names this placement, so a comment, an arrow or a
 * selection can point at one of several placements of the same block.
 */
export interface BlockPlacement {
  $block: string
  id: string
}

/** An asset where a string can go: an image's source, an icon. */
export interface AssetReference {
  $asset: string
}

/** A structured prop value, as the screen spec writes it, holding project values. */
export interface ProjectObjectValue {
  $object: Record<string, ScreenValue>
}

/** One element for each item of a list, as the screen spec writes it. */
export interface ProjectEach {
  $each: string
  as: string
  key?: string
  element: ScreenElement | BlockPlacement
}

/** What each value of a closed type draws, as the screen spec writes it. */
export interface ProjectWhen {
  $when: string
  cases: Record<string, ScreenValue>
}

/**
 * An element of a screen or a block: a screen spec element with its lasting id, and the states
 * it shows in (absent means every state).
 */
export interface ScreenElement {
  id: string
  component: string
  props?: Record<string, ScreenValue>
  children?: ScreenValue[]
  /** The ids of the screen's states this element shows in. Absent: every state. */
  states?: string[]
  exception?: SpecException
}

/** A value in a screen: the screen spec's values, and a placed block or an asset. */
export type ScreenValue =
  | string
  | number
  | boolean
  | null
  | Binding
  | ProjectObjectValue
  | ScreenElement
  | ProjectEach
  | ProjectWhen
  | BlockPlacement
  | AssetReference
  | ScreenValue[]

/** A named set of sample data a screen is shown with. */
export interface ScreenState {
  id: string
  name: string
  /** Values for the screen's inputs in this state, by input name. An input left out is sampled. */
  data: Record<string, Json>
}

/**
 * A screen: a screen spec (`polymorph-screen/1`) with the fields the spec gains for a project.
 * Stored at `screens/<kebab of name>.json`.
 *
 * - `id` on the spec and on every element: the lasting id.
 * - `theme`: the screen's own pairing; absent means the project's main pairing.
 * - `states`: the first is the default.
 * - `states` on an element, `{ "$block": … }` where an element can go and `{ "$asset": … }` where a
 *   string can go (`ScreenValue`).
 */
export interface Screen {
  spec: typeof SCREEN_FORMAT
  id: string
  name: string
  purpose: string
  platform?: Platform
  theme?: Pairing
  types?: Record<string, string[]>
  inputs: ScreenInput[]
  states?: ScreenState[]
  root: ScreenElement
}

/**
 * `blocks/<kebab of name>.json`: a saved fragment. It takes the look of the screen it is placed
 * on, and its bindings name that screen's inputs.
 */
export interface Block {
  id: string
  name: string
  purpose?: string
  root: ScreenElement
}

/* -------------------------------------------------------------------------- */
/* Assets                                                                     */
/* -------------------------------------------------------------------------- */

/** The kinds of file a project holds beside its documents. */
export const ASSET_KINDS = ['font', 'icon', 'image'] as const
export type AssetKind = (typeof ASSET_KINDS)[number]

/** One entry of `assets/assets.json`; the bytes are at `assets/<kind>s/<file>`. */
export interface Asset {
  id: string
  kind: AssetKind
  name: string
  /** The file name in the kind's folder: lower case, with its extension. */
  file: string
  /** For a font: the family name a system's `fonts` slot names. */
  family?: string
  /** For a font: whether its licence allows sharing the file; Studio warns when false or absent. */
  shareable?: boolean
}

/* -------------------------------------------------------------------------- */
/* The canvas and the comments                                                */
/* -------------------------------------------------------------------------- */

/** `canvas.json`. */
export interface Canvas {
  frames: Frame[]
  groups: Group[]
  arrows: Arrow[]
  notes: Note[]
}

/** One drawing of a screen on the canvas. A screen can have several: sizes, states, systems. */
export interface Frame {
  id: string
  screen: string
  x: number
  y: number
  /** CSS pixels of the frame's window: 390 phone, 834 tablet, 1280 desktop, or any width. */
  width: number
  height: number
  /** The state shown; absent means the screen's first. */
  state?: string
  mode?: 'light' | 'dark'
  dir?: 'ltr' | 'rtl'
  /** A pairing for this frame only, to compare; absent means the screen's. */
  theme?: Pairing
}

export interface Group {
  id: string
  name: string
  frames: string[]
}

/** A flow arrow: from an element (a button or a link) on a screen to the screen it opens. */
export interface Arrow {
  id: string
  from: { screen: string; element: string }
  to: { screen: string; state?: string }
}

export interface Note {
  id: string
  x: number
  y: number
  width: number
  text: string
  kind: 'note' | 'label'
}

/** What a thread is pinned to: a place on a screen, or a note. */
export type ThreadTarget = { screen: string; element?: string; state?: string } | { note: string }

/** A thread of comments, pinned to ids so it keeps its place when a screen changes. */
export interface CommentThread {
  id: string
  on: ThreadTarget
  resolved: boolean
  comments: Comment[]
}

export interface Comment {
  id: string
  author: string
  /** ISO 8601, in UTC. */
  at: string
  text: string
}

/** A one-off: a change kept on one place through the exception ladder, with its reason. */
export interface OneOff {
  screen: string
  element: string
  rung: 2 | 3 | 4
  because: string
}

/* -------------------------------------------------------------------------- */
/* The project                                                                */
/* -------------------------------------------------------------------------- */

/** The whole project in memory. View state (selection, zoom, panels) is never here. */
export interface Project {
  manifest: ProjectManifest
  /** By name. */
  systems: Record<string, System>
  /** By name. */
  palettes: Record<string, Palette>
  /** By id. */
  screens: Record<string, Screen>
  /** By id. */
  blocks: Record<string, Block>
  /** By id. */
  assets: Record<string, Asset>
  /** Asset bytes, by asset id. */
  files: Record<string, Uint8Array>
  canvas: Canvas
  /** Threads in the order they were opened. */
  comments: CommentThread[]
}

/**
 * Where a fault is: the file it is in, as the folder lays it out, and the JSON path in that file
 * (`$.root.children[0]`). `id` is the lasting id of the element or entry the path lands in, when
 * it has one, so a tool can select it.
 */
export interface Fault {
  file: string
  path: string
  message: string
  id?: string
}

/**
 * A thread whose element or state is no longer on its screen. It is kept, never dropped: the
 * comments still say what they said, and a person can pin them again.
 */
export interface LostThread {
  thread: string
  screen: string
  element?: string
  state?: string
}

/**
 * The folder layout. The single project file (`<name>.polymorph`, `bundle.ts`) holds the same
 * paths.
 *
 *   project.json
 *   systems/<name>.json
 *   palettes/<name>.json
 *   screens/<kebab of name>.json
 *   blocks/<kebab of name>.json
 *   assets/assets.json
 *   assets/fonts/<file>  assets/icons/<file>.svg  assets/images/<file>
 *   canvas.json
 *   comments.json
 *   history/            (written by the history module, never by `toFiles`)
 */
export type ProjectFiles = ReadonlyMap<string, string | Uint8Array>
