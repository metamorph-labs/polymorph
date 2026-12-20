import {
  applyAll,
  fromFiles,
  kebab,
  PROJECT_FORMAT,
  type Operation,
  type Pairing,
  type Palette,
  type Project,
  type ProjectRegistry,
  type System,
} from '@polymorph/project'

/**
 * Where a new project starts: one of the house looks, a system and a palette copied into the
 * project under the product's own name, or the starter project (`starter.ts`).
 *
 * The house files are read as they are in `design/`, not as the theme engine parses them, so the
 * project's own system and palette files hold what the house files hold and nothing more, under
 * the product's name.
 */

const SYSTEM_FILES = import.meta.glob<System>('../../../../../design/systems/*.json', {
  eager: true,
  import: 'default',
})

const PALETTE_FILES = import.meta.glob<Palette>('../../../../../design/palettes/*.json', {
  eager: true,
  import: 'default',
})

const byName = <T extends { name: string }>(files: Record<string, T>): T[] =>
  Object.values(files).sort((a, b) => a.name.localeCompare(b.name))

/** The house systems, as `design/systems/` holds them, by name. */
export const HOUSE_SYSTEMS: readonly System[] = byName(SYSTEM_FILES)

/** The house palettes, as `design/palettes/` holds them, by name. */
export const HOUSE_PALETTES: readonly Palette[] = byName(PALETTE_FILES)

/** The look New offers first: the house default system and its default palette. */
export const DEFAULT_LOOK = { system: 'plain', palette: 'neutral' } as const

/** A house look a new project starts from, and the product's name, which the person types. */
export interface LookChoice {
  name: string
  system: string
  palette: string
}

/**
 * The name a product's system and palette take in its project: its name in kebab case, starting
 * with a letter, as a system's name must. A name with no letter is `product`.
 */
export function themeName(product: string): string {
  const name = kebab(product).replace(/^[^a-z]+/, '')
  return name === '' ? 'product' : name
}

/** A product name with its leading and trailing spaces gone, or why it cannot be one. */
export function productName(typed: string): { name: string } | { fault: string } {
  const name = typed.trim()
  if (name === '') return { fault: 'Give your product a name.' }
  return { name }
}

/** An empty project: a name, the pairing its screens wear, and nothing else yet. */
function emptyProject(name: string, version: string, main: Pairing): Project {
  return {
    manifest: { format: PROJECT_FORMAT, polymorph: version, name, main, screens: [], blocks: [] },
    systems: {},
    palettes: {},
    screens: {},
    blocks: {},
    assets: {},
    files: {},
    canvas: { frames: [], groups: [], arrows: [], notes: [] },
    comments: [],
  }
}

/**
 * A new project named `name` that wears a system and a palette under their own names, with the
 * palette the system's default, and no screens. The palette's more-contrast partner is left out,
 * since the project holds no copy of it.
 */
export function projectWearing(
  name: string,
  system: System,
  palette: Palette,
  version: string,
): Project {
  const { moreContrast: _partner, ...colours } = palette
  const main = { system: system.name, palette: palette.name }
  const project = emptyProject(name.trim(), version, main)
  project.systems[system.name] = { ...system, defaultPalette: palette.name }
  project.palettes[palette.name] = colours
  return project
}

/**
 * A new project that wears a system and a palette renamed to the product's name, so the product's
 * look is its own from the start.
 */
export function projectFromTheme(
  product: string,
  system: System,
  palette: Palette,
  version: string,
): Project {
  const name = themeName(product)
  return projectWearing(product, { ...system, name }, { ...palette, name }, version)
}

/** A new project from a house look, under the product's name. */
export function projectFromLook(choice: LookChoice, version: string): Project {
  const system = HOUSE_SYSTEMS.find((candidate) => candidate.name === choice.system)
  const palette = HOUSE_PALETTES.find((candidate) => candidate.name === choice.palette)
  if (system === undefined) throw new Error(`There is no house system called ${choice.system}.`)
  if (palette === undefined) throw new Error(`There is no house palette called ${choice.palette}.`)
  return projectFromTheme(choice.name, system, palette, version)
}

/**
 * A new project from the starter project's files: read and checked as any folder is, then given
 * the product's name, with its main system and palette renamed to it by the operations that
 * rename them, so every screen and frame that wears them follows. A system or palette the
 * project already holds under that name keeps its own.
 */
export function projectFromStarter(
  files: ReadonlyMap<string, string | Uint8Array>,
  product: string,
  registry: ProjectRegistry,
): { project: Project } | { fault: string } {
  const read = fromFiles(new Map(files), registry)
  if ('faults' in read) {
    return { fault: `The starter project does not open: ${read.faults[0]?.message ?? ''}` }
  }
  const project = read.project
  const name = themeName(product)
  const { system, palette } = project.manifest.main
  const ops: Operation[] = [{ type: 'project.rename', name: product.trim() }]
  if (system !== name && !Object.hasOwn(project.systems, name)) {
    ops.push({ type: 'system.rename', from: system, to: name })
  }
  if (palette !== name && !Object.hasOwn(project.palettes, name)) {
    ops.push({ type: 'palette.rename', from: palette, to: name })
  }
  const renamed = applyAll(project, ops, { registry })
  if (!renamed.ok) {
    return {
      fault: `The starter project does not take the name: ${renamed.faults[0]?.message ?? ''}`,
    }
  }
  return { project: renamed.project }
}
