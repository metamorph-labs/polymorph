import {
  appendThemeCSS,
  composeTheme,
  emitThemeCSS,
  getPalette,
  getSystem,
  hasPairingCSS,
  hydrateTheme,
  installThemeCSS,
  moreContrastOf,
  pairId,
  parsePalette,
  parseSystem,
  resolveTheme,
  setPalette,
  setSystem,
  type InstalledCatalogue,
  type Palette,
  type ResolvedTheme,
  type System,
} from '@polymorph/engine'

import defaults from '../../../design/defaults.json'

/**
 * The pairing registry: every system in `design/systems/` and every palette in
 * `design/palettes/`, found by glob rather than listed.
 *
 * The churn proof checks both parts (`pnpm proof`, see `docs/verification.md`). Because systems
 * are discovered, a tenant is only a JSON file. Adding one to `design/systems/` puts it in the
 * product, the emitted stylesheet and every law test with no code change. Adding a palette next
 * to it repaints every system that names it. The default system is in `design/defaults.json` for
 * the same reason: it is a design decision, and it must not need an edit in application code.
 * The default palette is not set here. Each system declares its own, so changing it is one word
 * in one system file.
 *
 * `parseSystem`/`parsePalette` validate the JSON at load, so a bad hand edit fails here rather
 * than inside the emitter. The lists are sorted by name so the order is the same on every
 * machine, because `import.meta.glob` does not guarantee one.
 *
 * `fonts.ts` loads the matching webfonts, because the library never bundles them. Fonts are the
 * only app change a new system can need. A new palette needs none, because fonts belong to the
 * system.
 */
const SYSTEM_MODULES = import.meta.glob('../../../design/systems/*.json', {
  eager: true,
  import: 'default',
})

const PALETTE_MODULES = import.meta.glob('../../../design/palettes/*.json', {
  eager: true,
  import: 'default',
})

export const SYSTEMS: readonly System[] = Object.keys(SYSTEM_MODULES)
  .sort()
  .map((path) => parseSystem(SYSTEM_MODULES[path]))

export const PALETTES: readonly Palette[] = Object.keys(PALETTE_MODULES)
  .sort()
  .map((path) => parsePalette(PALETTE_MODULES[path]))

/** Falls back to the first system found, so a renamed default still renders. */
export const DEFAULT_SYSTEM =
  SYSTEMS.find((system) => system.name === defaults.system)?.name ?? (SYSTEMS[0]?.name as string)

/** Falls back to the first system found, so a renamed system does not throw. */
function findSystem(name: string): System {
  return SYSTEMS.find((system) => system.name === name) ?? SYSTEMS[0]!
}

function findPalette(name: string): Palette {
  return PALETTES.find((palette) => palette.name === name) ?? PALETTES[0]!
}

/**
 * The eager set: each system with its own `defaultPalette`, one block per system. Every palette
 * is valid on every system, so emitting the full cross-product up front would multiply the sheet
 * by the palette count for pairings nobody has selected.
 */
const EAGER: readonly ResolvedTheme[] = SYSTEMS.map((system) =>
  resolveTheme(composeTheme(system, findPalette(system.defaultPalette))),
)

const EAGER_IDS = new Set(EAGER.map((theme) => theme.name))

/**
 * A pairing's block, with the colours of its palette's more-contrast partner under the
 * more-contrast query when the palette names one. Every partner a palette names ships
 * (`packages/theme/src/laws.test.ts`).
 */
function pairingCSS(theme: ResolvedTheme): string {
  return emitThemeCSS(
    theme,
    moreContrastOf(findSystem(theme.system), findPalette(theme.palette), PALETTES),
  )
}

/**
 * The installed catalogue, which hydration uses to check stored names. Each system maps to its
 * fallback palette because the two names go stale separately. A stale system falls back
 * entirely. A stale palette falls back to its system's default. `modes` is the mode each system
 * opens in for a reader who has not chosen one.
 */
const INSTALLED: InstalledCatalogue = {
  systems: Object.fromEntries(SYSTEMS.map((system) => [system.name, system.defaultPalette])),
  palettes: PALETTES.map((palette) => palette.name),
  modes: Object.fromEntries(SYSTEMS.map((system) => [system.name, system.defaultMode])),
}

/**
 * Installs the themes once, at module load, before React mounts. The sheet covers every system
 * in its default palette, so opening the product only swaps attributes.
 */
export function installThemes(): void {
  installThemeCSS(EAGER.map(pairingCSS).join('\n'))

  // The catalogue lists only what was just emitted, so a stored system or palette that no longer
  // exists is discarded.
  hydrateTheme(DEFAULT_SYSTEM, INSTALLED)

  const system = getSystem()
  const palette = getPalette()

  // A stored cross-pairing passes hydration because each name is valid. Only the default
  // pairings were emitted, so a reload into a cross-pairing would be unstyled. The hydrated pair
  // goes through `ensurePairing` like any selection.
  if (system !== null && palette !== null) ensurePairing(system, palette)
}

/**
 * Resolves a cross-pairing and appends its block the first time it is chosen: one derive and one
 * style append, cached by pair id.
 *
 * The eager set is checked first because `hasPairingCSS` cannot see it. Those blocks are inside
 * the single `pm-themes` sheet, which has no pair id, so `hasPairingCSS` would report them
 * missing and they would be appended again. The app layer tracks its own catalogue because the
 * runtime intentionally has none.
 */
export function ensurePairing(systemName: string, paletteName: string): void {
  const id = pairId(systemName, paletteName)
  if (EAGER_IDS.has(id) || hasPairingCSS(id)) return

  const system = SYSTEMS.find((candidate) => candidate.name === systemName)
  const palette = PALETTES.find((candidate) => candidate.name === paletteName)
  if (!system || !palette) return

  appendThemeCSS(pairingCSS(resolveTheme(composeTheme(system, palette))), id)
}

/**
 * The resolved pairing, for pages that inspect it rather than apply it. The token gallery reads
 * ramps, seeds and derived values from the object the emitter built the CSS from. Results are
 * cached by pair id. The gallery re-reads on every attribute change, and re-deriving a theme on
 * each render would run the colour pipeline in a render path.
 */
const RESOLVED = new Map<string, ResolvedTheme>(EAGER.map((theme) => [theme.name, theme]))

export function findPairing(systemName: string, paletteName: string): ResolvedTheme {
  const id = pairId(systemName, paletteName)
  const cached = RESOLVED.get(id)
  if (cached) return cached

  const system = SYSTEMS.find((candidate) => candidate.name === systemName)
  const palette = PALETTES.find((candidate) => candidate.name === paletteName)
  if (!system || !palette)
    return EAGER.find((theme) => theme.system === DEFAULT_SYSTEM) ?? EAGER[0]!

  const resolved = resolveTheme(composeTheme(system, palette))
  RESOLVED.set(id, resolved)
  return resolved
}

/**
 * The palette the user picked since their last system change.
 *
 * This is the whole stickiness rule. It is here rather than in a picker because the workbench has
 * two pickers, the harness toolbar and Relay's settings screen, and two copies of the rule could
 * disagree. It lasts for the session only. A reload starts from storage.
 */
let stickyPalette: string | null = null

/**
 * Switching system moves the palette to that system's default, unless the user has picked a
 * palette since the last system change. In that case the picked palette carries over. The choice
 * is consumed here, so it is sticky only until the next explicit system change. After that, the
 * new system's default applies again.
 *
 * Returns the chosen palette, so a picker that holds its own state can follow without reading
 * `<html>` back.
 */
export function selectSystem(name: string): string {
  const palette = stickyPalette ?? findSystem(name).defaultPalette
  stickyPalette = null

  // Runs before either attribute changes, so the document never applies a pair with no block.
  ensurePairing(name, palette)
  setSystem(name)
  setPalette(palette)
  return palette
}

/** Records an explicit palette choice, which carries over the next system change. */
export function selectPalette(currentSystem: string, name: string): void {
  stickyPalette = name

  ensurePairing(currentSystem, name)
  setPalette(name)
}
