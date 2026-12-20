import type { Palette, Project, ProjectRegistry, System } from '@polymorph/project'
import { composeTheme, emitThemeCSS, FONT_ROLES, fontSlot, resolveTheme } from '@polymorph/theme'

import { FAMILY_LOADERS } from '../../fonts'
import type { LookFont } from '../../frame-look'
import type { GalleryLook } from '../../harness/studio/GalleryFrame'
import { projectIcons, systemFontFiles } from '../assets/files'

/**
 * The look the system sheet's frames wear: a pairing of the project's, its fonts and its icons.
 *
 * The system and palette are emitted under names of the sheet's own. A project's documents may
 * carry the names of the site's own systems (`plain`, `neutral`), and the sheet's frames draw
 * only the project's, so one name for every project keeps the selectors the same however the
 * project names them.
 */

/** The names the sheet's theme sheet is emitted under. */
export const SHEET_NAMES = { system: 'studio-sheet', palette: 'studio-sheet' } as const

export type SheetLook =
  { ok: true; look: GalleryLook; iconFaults: string[] } | { ok: false; reason: string }

/** What a look is made of: a system and a palette, and the project's assets and their bytes. */
export interface LookParts {
  system: System | undefined
  palette: Palette | undefined
  assets: Project['assets']
  files: Project['files']
}

/**
 * The look of a pairing of the project's: its theme sheet, the fonts its slots name (a family
 * the site ships by name, a font file the project holds by its bytes) and the project's icons.
 */
export function sheetLook(
  { system, palette, assets, files: bytes }: LookParts,
  registry: ProjectRegistry,
): SheetLook {
  const project = { assets, files: bytes }
  if (system === undefined || palette === undefined) {
    return { ok: false, reason: 'The project no longer has this system and palette.' }
  }
  let themeCSS: string
  try {
    themeCSS = emitThemeCSS(
      resolveTheme(
        composeTheme(
          { ...system, name: SHEET_NAMES.system },
          { ...palette, name: SHEET_NAMES.palette },
        ),
      ),
    )
  } catch (error) {
    return {
      ok: false,
      reason: `This system cannot be drawn yet: ${error instanceof Error ? error.message : String(error)}`,
    }
  }
  const files = systemFontFiles(project, system)
  const own = new Set(files.map((file) => file.asset.family))
  const fonts: LookFont[] = [
    ...new Set(FONT_ROLES.map((role) => fontSlot(system.fonts, role).family)),
  ]
    .filter((family) => !own.has(family) && Object.hasOwn(FAMILY_LOADERS, family))
    .map((family) => ({ family }))
  for (const file of files) {
    fonts.push({
      family: file.asset.family ?? '',
      bytes: file.bytes,
      weight: file.weight,
      style: file.style,
    })
  }
  const icons = projectIcons(project, registry)
  return {
    ok: true,
    look: { pairing: { ...SHEET_NAMES }, themeCSS, fonts, icons: icons.drawings },
    iconFaults: icons.faults,
  }
}
