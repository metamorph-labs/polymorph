/**
 * The project model: the types every part of the core works in.
 *
 * Identity rules
 * - Systems and palettes are named by their `name` (kebab-case), as in a repository's `design/`
 *   folder. Their files stay byte-identical to what `design/systems/*.json` holds, so a project
 *   folder and a product's `design/` folder are the same thing. A rename is an operation that
 *   rewrites every reference in one step.
 * - Everything else has a lasting id: a prefix and eight base-36 characters, made from
 *   `crypto.getRandomValues`. Prefixes: `scr_` screen, `st_` state, `n_` element, `blk_` block,
 *   `ast_` asset, `frm_` canvas frame, `arw_` arrow, `nte_` note, `grp_` group, `cmt_` comment,
 *   `ver_` named version.
 * - An id is unique within the project. The checker refuses a project with a repeated id.
 */

import type { Palette, System } from '@polymorph/theme'
import type { ScreenSpec, SpecElement } from '@polymorph/spec/schema'

export const PROJECT_FORMAT = 'polymorph-project/1'

/** `project.json`. */
export interface ProjectManifest {
  format: typeof PROJECT_FORMAT
  /** The Polymorph version that last wrote the project, for the "needs a newer Studio" message. */
  polymorph: string
  name: string
  /** The pairing a screen wears when it names none. */
  main: Pairing
  /** Screen ids in the order the project lists them (the layers of the project). */
  screens: string[]
  blocks: string[]
}

export interface Pairing {
  system: string
  palette: string
}

/**
 * A screen: a screen spec (`polymorph-screen/1`) with the optional fields the spec gains for
 * Studio. Stored at `screens/<kebab of spec.name>.json`.
 *
 * Spec additions (all optional, all in `@polymorph/spec/schema`, all ignored or lowered by the
 * emitters):
 * - `id` on the spec and on every element: the lasting id.
 * - `theme: Pairing` on the spec: the screen's own pairing; absent means the project's main.
 * - `states: ScreenState[]` on the spec: the first is the default.
 * - `states: string[]` on an element: the ids of the states the element shows in; absent means all.
 * - `{ "$block": "<block id>" }` as a value where an element can go: a placed block.
 * - `{ "$asset": "<asset id>" }` as a value where a string prop can go (an image source, an icon).
 */
export type Screen = ScreenSpec & ScreenAdditions

/**
 * The fields a screen carries for Studio beyond the screen spec. The spec types them too once it
 * has them; this intersection then adds nothing.
 */
export interface ScreenAdditions {
  id: string
  theme?: Pairing
  states?: ScreenState[]
}

/** An element as a project holds it: a spec element with its lasting id and the states it shows in. */
export type Element = SpecElement & {
  id?: string
  states?: string[]
}

/** A placed block, where an element can go. `id` is the placement's own lasting id. */
export interface BlockPlacement {
  $block: string
  id?: string
}

/** An asset, where a string can go: an image source, an icon. */
export interface AssetReference {
  $asset: string
}

/** A refusal: where in the project, and a sentence that says what is wrong. */
export interface Fault {
  path: string
  message: string
}

export interface ScreenState {
  id: string
  name: string
  /** Values for the screen's inputs in this state, by input name. An input left out is sampled. */
  data: Record<string, unknown>
}

/** `blocks/<kebab of name>.json`: a saved fragment. It takes the look of the screen it sits on. */
export interface Block {
  id: string
  name: string
  purpose?: string
  root: SpecElement
}

/** One entry of `assets/assets.json`; the bytes live at `assets/<kind>s/<file>`. */
export interface Asset {
  id: string
  kind: 'font' | 'icon' | 'image'
  name: string
  file: string
  /** For a font: the family name a system's `fonts` slot names. */
  family?: string
  /** For a font: whether its licence allows sharing the file; Studio warns when false or absent. */
  shareable?: boolean
}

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

/** `comments.json`: threads pinned to ids, so they keep their place when screens change. */
export interface CommentThread {
  id: string
  on: { screen: string; element?: string; state?: string } | { note: string }
  resolved: boolean
  comments: Comment[]
}

export interface Comment {
  id: string
  author: string
  /** ISO 8601. */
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

/** The whole project in memory. View state (selection, zoom, panels) is never here. */
export interface Project {
  manifest: ProjectManifest
  systems: Record<string, System>
  palettes: Record<string, Palette>
  screens: Record<string, Screen>
  blocks: Record<string, Block>
  assets: Record<string, Asset>
  /** Asset bytes by asset id. */
  files: Record<string, Uint8Array>
  canvas: Canvas
  comments: CommentThread[]
}

/**
 * The folder layout (and the single project file, which holds the same paths):
 *
 *   project.json
 *   systems/<name>.json
 *   palettes/<name>.json
 *   screens/<kebab-name>.json
 *   blocks/<kebab-name>.json
 *   assets/assets.json
 *   assets/fonts/<file>  assets/icons/<file>.svg  assets/images/<file>
 *   canvas.json
 *   comments.json
 *   history/.gitignore   (`*`)
 *   history/versions.json
 *   history/log/<n>.json  (operation entries, compacted into snapshots)
 *   history/snapshots/<n>.json
 *
 * The single project file (`<name>.polymorph`) is JSON:
 *   { "format": "polymorph-project-file/1", "files": { "<path>": "<text>" | { "base64": "…" } } }
 */
