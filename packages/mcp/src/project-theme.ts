import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { MANIFEST_FILE, readManifest } from '@polymorph/cli'

/**
 * The pairing a project wears, read from its own files, which `render_screen` draws a spec in
 * when the call names no system.
 *
 * Two places say it, read in this order:
 *
 * - **The Vite config.** An app that `polymorph init` wrote, or one that compiles its theme with
 *   the Vite plugin, names its theme documents in the plugin's call:
 *   `polymorphTheme({ systems: ['src/theme/<system>.json'], palettes: ['src/theme/<palette>.json'] })`.
 *   The first system named is the pairing's system. Its palette is the named palette the system
 *   gives as `defaultPalette`, or the first named. A palette's `moreContrast` partner is read
 *   when it is among the named palettes too.
 * - **`polymorph.json`.** A project that vendors the members records the shipped systems and
 *   palettes it installed, by name. The first of each is the pairing.
 *
 * A project that names neither has no pairing here, and the call must name one.
 */

/** A theme document of the project's own: its JSON, as an object. */
type Document = Record<string, unknown>

export interface ProjectPairing {
  /** A shipped system's name, or the project's own system document. */
  system: string | Document
  /** A shipped palette's name, or the project's own palette document. */
  palette: string | Document
  /** The own palette's more-contrast partner, when the project names it. */
  moreContrast?: Document
  /** The file the pairing was read from, by its path in the project. */
  from: string
}

/** The names a Vite config has, in the order Vite looks for them. */
const VITE_CONFIGS = [
  'vite.config.js',
  'vite.config.mjs',
  'vite.config.ts',
  'vite.config.cjs',
  'vite.config.mts',
  'vite.config.cts',
]

const isDocument = (value: unknown): value is Document =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The string literals of the array a property of the plugin's options holds. */
function listed(options: string, property: 'systems' | 'palettes'): string[] {
  const array = new RegExp(`\\b${property}\\s*:\\s*\\[([^\\]]*)\\]`).exec(options)?.[1] ?? ''
  return [...array.matchAll(/(['"`])([^'"`]+)\1/g)].map((match) => match[2] as string)
}

/** A JSON document in the project, or `null` when it is missing or not a JSON object. */
function documentAt(project: string, path: string): Document | null {
  try {
    const read: unknown = JSON.parse(readFileSync(resolve(project, path), 'utf8'))
    return isDocument(read) ? read : null
  } catch {
    return null
  }
}

/** The pairing the Vite plugin's call names, or `null` when the config names none. */
function fromViteConfig(project: string): ProjectPairing | null {
  for (const file of VITE_CONFIGS) {
    if (!existsSync(resolve(project, file))) continue
    const source = readFileSync(resolve(project, file), 'utf8')
    const options = /polymorphTheme\s*\(\s*\{([\s\S]*?)\}\s*\)/.exec(source)?.[1]
    if (options === undefined) continue

    const system = listed(options, 'systems')
      .map((path) => documentAt(project, path))
      .find((document) => document !== null)
    if (system === undefined) continue
    const palettes = listed(options, 'palettes')
      .map((path) => documentAt(project, path))
      .filter((document) => document !== null)
    const palette =
      palettes.find((document) => document['name'] === system['defaultPalette']) ?? palettes[0]
    if (palette === undefined) continue
    const partner = palettes.find((document) => document['name'] === palette['moreContrast'])
    return {
      system,
      palette,
      ...(partner === undefined ? {} : { moreContrast: partner }),
      from: file,
    }
  }
  return null
}

/** The first shipped system and palette `polymorph.json` records, or `null`. */
function fromManifest(project: string): ProjectPairing | null {
  if (!existsSync(resolve(project, MANIFEST_FILE))) return null
  let manifest: ReturnType<typeof readManifest>
  try {
    manifest = readManifest(project)
  } catch {
    return null
  }
  const system = manifest?.systems[0]
  const palette = manifest?.palettes[0]
  if (system === undefined || palette === undefined) return null
  return { system, palette, from: MANIFEST_FILE }
}

/** The pairing the project at `project` wears, or `null` when its files name none. */
export function projectPairing(project: string): ProjectPairing | null {
  return fromViteConfig(project) ?? fromManifest(project)
}
