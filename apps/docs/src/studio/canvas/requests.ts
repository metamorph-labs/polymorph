import type { Frame, Pairing, Project, Screen } from '@polymorph/project'

import type { FrameRequest } from '../../harness/studio/ScreenFrame'
import type { FrameViews } from '../../screen/protocol'
import {
  pairingOf,
  pairingSheet,
  screenAssets,
  screenBlocks,
  systemFonts,
} from '../preview/request'

/**
 * What each frame on the canvas sends its screen frame: its screen, the blocks and assets the
 * screen draws, the theme sheet of the pairing the frame wears (its own, the screen's or the
 * project's), the system's fonts, its mode, direction and state, and the views every frame is
 * seen through (`views/views.ts`).
 *
 * A frame's request is kept, the same object, for as long as nothing it is made from changes, so
 * a live frame draws again only when its screen or its look changes, and a still picture is made
 * again only then. Each sheet is emitted once per pairing.
 */

/** The pairing a frame wears: its own, else its screen's, else the project's main one. */
export const framePairing = (project: Project, frame: Frame, screen: Screen): Pairing =>
  frame.theme ?? pairingOf(project, screen)

interface Made {
  inputs: readonly unknown[]
  request: FrameRequest | null
}

const sameInputs = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])

/** A keeper of the canvas's requests, by frame. */
export interface FrameRequests {
  /**
   * The request for each frame, `null` for a frame whose screen or look cannot be drawn, with the
   * views every frame is seen through, when any is on.
   */
  of(
    project: Project,
    frames: readonly Frame[],
    views?: FrameViews,
  ): ReadonlyMap<string, FrameRequest | null>
}

export function frameRequests(): FrameRequests {
  const made = new Map<string, Made>()
  const sheets = new Map<string, { systems: unknown; palettes: unknown; css: string | null }>()
  const fonts = new Map<
    string,
    { inputs: readonly unknown[]; fonts: ReturnType<typeof systemFonts> }
  >()
  const drawn = new Map<
    string,
    { inputs: readonly unknown[]; blocks: FrameRequest['blocks']; assets: FrameRequest['assets'] }
  >()

  const sheetOf = (project: Project, pairing: Pairing): string | null => {
    const key = `${pairing.system}/${pairing.palette}`
    const held = sheets.get(key)
    if (
      held !== undefined &&
      held.systems === project.systems &&
      held.palettes === project.palettes
    ) {
      return held.css
    }
    const sheet = pairingSheet(project.systems, project.palettes, pairing)
    const css = 'css' in sheet ? sheet.css : null
    sheets.set(key, { systems: project.systems, palettes: project.palettes, css })
    return css
  }

  const fontsOf = (project: Project, system: string) => {
    const inputs = [project.assets, project.files, project.systems[system]]
    const held = fonts.get(system)
    if (held !== undefined && sameInputs(held.inputs, inputs)) return held.fonts
    const found = project.systems[system]
    const made = found === undefined ? [] : systemFonts(project.assets, project.files, found)
    fonts.set(system, { inputs, fonts: made })
    return made
  }

  const drawnOf = (project: Project, screen: Screen) => {
    const inputs = [screen, project.blocks, project.files]
    const held = drawn.get(screen.id)
    if (held !== undefined && sameInputs(held.inputs, inputs)) return held
    const blocks = screenBlocks(project.blocks, screen)
    const made = { inputs, blocks, assets: screenAssets(project.files, screen, blocks) }
    drawn.set(screen.id, made)
    return made
  }

  return {
    of(project, frames, views) {
      const requests = new Map<string, FrameRequest | null>()
      // The views by value, so the same views sent again keep every request.
      const seen = views === undefined ? '' : JSON.stringify(views)
      for (const frame of frames) {
        const screen = project.screens[frame.screen]
        if (screen === undefined) {
          requests.set(frame.id, null)
          continue
        }
        const pairing = framePairing(project, frame, screen)
        const css = sheetOf(project, pairing)
        const look = fontsOf(project, pairing.system)
        const { blocks, assets } = drawnOf(project, screen)
        const state =
          screen.states?.some((each) => each.id === frame.state) === true
            ? frame.state
            : screen.states?.[0]?.id
        const inputs = [
          screen,
          blocks,
          assets,
          css,
          look,
          pairing.system,
          pairing.palette,
          frame.mode,
          frame.dir,
          state,
          seen,
        ]
        const held = made.get(frame.id)
        if (held !== undefined && sameInputs(held.inputs, inputs)) {
          requests.set(frame.id, held.request)
          continue
        }
        const request: FrameRequest | null =
          css === null
            ? null
            : {
                screen: screen as unknown as Record<string, unknown>,
                blocks,
                assets,
                pairing,
                themeCSS: css,
                fonts: look,
                mode: frame.mode ?? 'light',
                dir: frame.dir ?? 'ltr',
                ...(state === undefined ? {} : { state }),
                ...(views === undefined ? {} : { views }),
              }
        made.set(frame.id, { inputs, request })
        requests.set(frame.id, request)
      }
      for (const id of made.keys()) if (!requests.has(id)) made.delete(id)
      return requests
    },
  }
}
