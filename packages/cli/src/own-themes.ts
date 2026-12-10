import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { fontsFor, type Registry } from '@polymorph/registry'

import type { InstallPlan, PaletteInstall, SystemInstall } from './plan'

/**
 * The project's own systems and palettes on the vendoring route.
 *
 * An install keeps the theme documents it compiles in `<dir>/themes/systems/` and
 * `<dir>/themes/palettes/`, one file per document, named by the document's `name`. A document
 * there whose name the catalogue does not ship, and that no install wrote, is the project's own:
 * a theme it wrote for itself, under its own name. A document an install wrote under a name the
 * catalogue has since renamed is recorded in the manifest, and `update` moves it.
 *
 * `add` and `update` compile an own document beside the catalogue's, list it in the theme module
 * and the pre-paint script, and record its name in `polymorph.json`. They never write or remove
 * it, because the project owns it, and it has no hash in the manifest.
 *
 * A catalogue document the project edited in place keeps its catalogue name and is not one of
 * these: the install keeps the edit, as it keeps any edited file.
 */

/** A theme document in the install's directory that an install cannot read. */
export class OwnThemeError extends Error {
  constructor(message: string) {
    super(`polymorph: ${message}`)
    this.name = 'OwnThemeError'
  }
}

/**
 * The project's own systems and palettes in the install at `dir`. `recorded` is the manifest's
 * `files`: what an install wrote, which is never the project's own.
 */
export function ownThemes(
  root: string,
  dir: string,
  registry: Registry,
  recorded: Readonly<Record<string, unknown>> = {},
): { systems: SystemInstall[]; palettes: PaletteInstall[] } {
  const shipped = {
    systems: new Set(registry.theme.systems.map((system) => system.name)),
    palettes: new Set(registry.theme.palettes.map((palette) => palette.name)),
  }
  const systems = documentsIn(root, `${dir}/themes/systems`, shipped.systems, recorded).map(
    ({ name, path, document }): SystemInstall => {
      const { defaultPalette, fonts } = document as { defaultPalette?: unknown; fonts?: unknown }
      if (typeof defaultPalette !== 'string') {
        throw new OwnThemeError(`${path} names no defaultPalette, so it is not a system document`)
      }
      let required: { family: string; package: string }[]
      try {
        required = fontsFor(fonts as Parameters<typeof fontsFor>[0]).map((font) => ({
          family: font.family,
          package: font.package,
        }))
      } catch {
        throw new OwnThemeError(`${path} has no fonts an install can read`)
      }
      return { name, file: { from: path, to: path }, defaultPalette, fonts: required, own: true }
    },
  )
  const palettes = documentsIn(root, `${dir}/themes/palettes`, shipped.palettes, recorded).map(
    ({ name, path }): PaletteInstall => ({ name, file: { from: path, to: path }, own: true }),
  )
  return { systems, palettes }
}

/**
 * Refuses an own system whose palette the install does not have, which would otherwise be left
 * out of the compiled sheet without a word.
 */
export function ownPalettesPresent(
  dir: string,
  systems: readonly SystemInstall[],
  palettes: readonly PaletteInstall[],
): void {
  for (const system of systems.filter((entry) => entry.own === true)) {
    if (palettes.some((palette) => palette.name === system.defaultPalette)) continue
    throw new OwnThemeError(
      `${system.file.to} names the palette "${system.defaultPalette}", which this install does ` +
        `not have — write ${dir}/themes/palettes/${system.defaultPalette}.json, or add ` +
        `palette:${system.defaultPalette} if the catalogue ships it`,
    )
  }
}

/** Whether the install's `themes/` directory holds a system or palette of the project's own. */
export function hasOwnThemes(
  root: string,
  dir: string,
  registry: Registry,
  recorded: Readonly<Record<string, unknown>> = {},
): boolean {
  const own = ownThemes(root, dir, registry, recorded)
  return own.systems.length > 0 || own.palettes.length > 0
}

/** `plan` with the project's own systems and palettes added, each once. */
export function withOwnThemes(
  root: string,
  registry: Registry,
  plan: InstallPlan,
  recorded: Readonly<Record<string, unknown>> = {},
): InstallPlan {
  const own = ownThemes(root, plan.dir, registry, recorded)
  if (own.systems.length === 0 && own.palettes.length === 0) return plan
  const has = (entries: readonly { name: string }[], name: string) =>
    entries.some((entry) => entry.name === name)
  return {
    ...plan,
    systems: [...plan.systems, ...own.systems.filter((entry) => !has(plan.systems, entry.name))],
    palettes: [
      ...plan.palettes,
      ...own.palettes.filter((entry) => !has(plan.palettes, entry.name)),
    ],
  }
}

/**
 * Each JSON document in `directory` whose name `shipped` does not hold and whose file `recorded`
 * does not list.
 */
function documentsIn(
  root: string,
  directory: string,
  shipped: ReadonlySet<string>,
  recorded: Readonly<Record<string, unknown>>,
): { name: string; path: string; document: unknown }[] {
  const full = resolve(root, directory)
  if (!existsSync(full)) return []
  return readdirSync(full)
    .filter((entry) => entry.endsWith('.json'))
    .map((entry) => entry.slice(0, -'.json'.length))
    .filter((name) => !shipped.has(name) && !Object.hasOwn(recorded, `${directory}/${name}.json`))
    .sort()
    .map((name) => {
      const path = `${directory}/${name}.json`
      let document: unknown
      try {
        document = JSON.parse(readFileSync(resolve(root, path), 'utf8'))
      } catch {
        throw new OwnThemeError(`${path} is not JSON`)
      }
      const named = (document as { name?: unknown } | null)?.name
      if (named !== name) {
        throw new OwnThemeError(
          `${path} is named "${String(named)}" inside — a theme document's file is named by its ` +
            `"name", so rename the file or the document`,
        )
      }
      return { name, path, document }
    })
}
