import {
  kebab,
  pairingOf,
  type Pairing,
  type Project,
  type Screen,
} from '@polymorph/project'
import { nativePairingNames } from '@polymorph/theme'

import { filePath, type HandoffTarget } from './targets'

/**
 * Where each file of a handoff goes, relative to the handoff's folder, and which systems its
 * screens wear.
 *
 * A handoff's folder holds the design project in `design/`, each target's code in a folder of its
 * own (`react/`, `ios/`) and, beside the code of the targets that need one, the system compiled
 * for that target: the stylesheet a page with no build links (`html/`), the token document an iOS
 * app reads (`ios/`) and the theme a Compose app compiles (`android/`). A web app built with Vite
 * compiles the system from `design/` itself.
 */

/** The folder a handoff is saved into inside a folder the designer picks, such as a repository. */
export const SAVED_FOLDER = 'handoff'

/** The folder a handoff's ZIP holds its files in: the project's name and `-handoff`. */
export const zipFolder = (project: Project): string =>
  `${kebab(project.manifest.name) || 'project'}-handoff`

/** The design project's folder inside a handoff. */
export const DESIGN = 'design'

/** A pairing's files' stem: `plain-neutral`. */
export const pairingStem = (pairing: Pairing): string => `${pairing.system}-${pairing.palette}`

/** A pairing in a sentence: “plain” with “neutral”. */
export const pairingPhrase = (pairing: Pairing): string =>
  `“${pairing.system}” with the palette “${pairing.palette}”`

/** The screens that wear each pairing, the pairings in the order their first screen comes. */
export function pairingsOf(
  project: Project,
  screens: readonly Screen[],
): { pairing: Pairing; screens: Screen[] }[] {
  const found = new Map<string, { pairing: Pairing; screens: Screen[] }>()
  for (const screen of screens) {
    const pairing = pairingOf(project, screen)
    const key = pairingStem(pairing)
    const held = found.get(key) ?? { pairing, screens: [] }
    held.screens.push(screen)
    found.set(key, held)
  }
  return [...found.values()]
}

/** The system's and the palette's files in the design project. */
export const systemPath = (pairing: Pairing): string =>
  `${DESIGN}/systems/${pairing.system}.json`
export const palettePath = (pairing: Pairing): string =>
  `${DESIGN}/palettes/${pairing.palette}.json`

/** A screen's file in the design project, as the project folder names it. */
export const designScreenPath = (screen: Pick<Screen, 'name'>): string =>
  `${DESIGN}/screens/${kebab(screen.name)}.json`

/** The stylesheet a page with no build links for a pairing. */
export const cssPath = (pairing: Pairing): string => `html/${pairingStem(pairing)}.css`

/** The token document an iOS app reads a pairing from. */
export const iosThemePath = (pairing: Pairing): string => `ios/${pairingStem(pairing)}.json`

/** The Kotlin object a Compose app's theme is declared in: `Plain_Neutral`. */
export const androidThemeName = (pairing: Pairing): string =>
  (nativePairingNames([pairing])[0] as { type: string }).type

/** The Kotlin file that declares a pairing's theme for Compose. */
export const androidThemePath = (pairing: Pairing): string =>
  `android/${androidThemeName(pairing)}.kt`

/** The paths of a screen's code for a target, in a handoff. */
export const codePath = (target: HandoffTarget, screen: Pick<Screen, 'name'>): string =>
  filePath(target, screen.name)

const PLACED = /"\$block":"([^"]+)"/g

/** Whether any of the screens shows one of the project's images, itself or in a block it places. */
export function showsImages(project: Project, screens: readonly Screen[]): boolean {
  const images = Object.values(project.assets).filter((asset) => asset.kind === 'image')
  if (images.length === 0) return false
  const texts = screens.map((screen) => JSON.stringify(screen))
  const seen = new Set<string>()
  for (let index = 0; index < texts.length; index += 1) {
    for (const [, id] of (texts[index] as string).matchAll(PLACED)) {
      const block = id === undefined || seen.has(id) ? undefined : project.blocks[id]
      if (block === undefined) continue
      seen.add(id as string)
      texts.push(JSON.stringify(block))
    }
  }
  return images.some((asset) => texts.some((text) => text.includes(`"${asset.id}"`)))
}
