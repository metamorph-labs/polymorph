import {
  composeTheme,
  emitThemeCSS,
  FONT_ROLES,
  fontSlot,
  moreContrastOf,
  resolveTheme,
  type System,
} from '@polymorph/engine'
import {
  namedAssets,
  placedBlocks,
  sniff,
  type FileType,
  type Pairing,
  type Project,
  type Screen,
} from '@polymorph/project'

import type { FrameAsset, FrameFont } from '../../screen/protocol'

/**
 * What the preview sends a screen frame, worked out from the project: the theme sheet of the
 * pairing a screen wears, the fonts its system names, and the blocks and assets it draws.
 *
 * The sheet is emitted on the page that asks for it. Resolving and emitting one pairing takes a
 * few milliseconds, which is less than a message to the engine's worker and back, so the worker
 * is left to the checks that take longer.
 */

/** The theme sheet of a pairing, or why there is none. */
export type Sheet = { css: string } | { fault: string }

/** The pairing a screen wears: its own, or the project's main one. */
export const pairingOf = (project: Project, screen: Screen): Pairing =>
  screen.theme ?? project.manifest.main

/**
 * The theme sheet of a system and a palette of the project, with the colours of the palette's
 * more-contrast partner under the more-contrast query when it names one the project holds. A pair
 * the theme cannot resolve (the contrast law has no room left) has no sheet, and its fault says
 * why.
 */
export function pairingSheet(
  systems: Project['systems'],
  palettes: Project['palettes'],
  pairing: Pairing,
): Sheet {
  const system = systems[pairing.system]
  const palette = palettes[pairing.palette]
  if (system === undefined) return { fault: `The project has no system called ${pairing.system}.` }
  if (palette === undefined) {
    return { fault: `The project has no palette called ${pairing.palette}.` }
  }
  try {
    return {
      css: emitThemeCSS(
        resolveTheme(composeTheme(system, palette)),
        moreContrastOf(system, palette, Object.values(palettes)),
      ),
    }
  } catch (error) {
    return { fault: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * The fonts a system names, each once: the project's own font files for a family it holds, and
 * otherwise the family's name, for a family the site ships.
 */
export function systemFonts(
  assets: Project['assets'],
  files: Project['files'],
  system: System,
): FrameFont[] {
  const families = [...new Set(FONT_ROLES.map((role) => fontSlot(system.fonts, role).family))]
  return families.flatMap((family) => {
    const fonts = Object.values(assets).flatMap((asset) => {
      const bytes = asset.kind === 'font' && asset.family === family ? files[asset.id] : undefined
      return bytes === undefined ? [] : [{ family, bytes }]
    })
    return fonts.length > 0 ? fonts : [{ family }]
  })
}

/** The media type of each file type an asset may be. */
const MEDIA_TYPES: Record<FileType, string> = {
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf',
  png: 'image/png',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
}

/** The blocks a screen draws, by id: those it places, and those they place, at any depth. */
export function screenBlocks(
  blocks: Project['blocks'],
  screen: Screen,
): Record<string, { root: Record<string, unknown> }> {
  const drawn: Record<string, { root: Record<string, unknown> }> = {}
  const waiting = placedBlocks(screen.root)
  while (waiting.length > 0) {
    const id = waiting.pop() as string
    const block = blocks[id]
    if (block === undefined || Object.hasOwn(drawn, id)) continue
    Object.defineProperty(drawn, id, {
      value: { root: block.root as unknown as Record<string, unknown> },
      enumerable: true,
    })
    waiting.push(...placedBlocks(block.root))
  }
  return drawn
}

/** The assets a screen and the blocks it draws name, by id, with their bytes. */
export function screenAssets(
  files: Project['files'],
  screen: Screen,
  blocks: Readonly<Record<string, { root: unknown }>>,
): Record<string, FrameAsset> {
  const assets: Record<string, FrameAsset> = {}
  const ids = new Set([
    ...namedAssets(screen.root),
    ...Object.values(blocks).flatMap((block) => namedAssets(block.root)),
  ])
  for (const id of ids) {
    const bytes = files[id]
    const type = bytes === undefined ? null : sniff(bytes)
    if (bytes === undefined || type === null) continue
    Object.defineProperty(assets, id, {
      value: { type: MEDIA_TYPES[type], bytes },
      enumerable: true,
    })
  }
  return assets
}
