import type { Frame, Project } from '@polymorph/project'

import type { FrameRequest } from '../../harness/studio/ScreenFrame'
import {
  pairingOf,
  pairingSheet,
  screenAssets,
  screenBlocks,
  systemFonts,
} from '../preview/request'
import { screenTitle } from '../screen/names'

/**
 * What a screen frame is asked to draw for one frame of the canvas: its screen in the state, mode,
 * direction and pairing the frame shows, with the theme sheet, the fonts, the blocks and the
 * assets that drawing needs.
 */

/** The request for a frame, or why it cannot be drawn. */
export type FrameDrawing =
  { ok: true; request: FrameRequest; name: string } | { ok: false; name: string; reason: string }

/** The state a frame shows, by id: its own, or its screen's first. */
export function frameState(project: Project, frame: Frame): string | undefined {
  const states = project.screens[frame.screen]?.states ?? []
  return states.some((state) => state.id === frame.state) ? frame.state : states[0]?.id
}

/** What a frame shows, in words: the screen's name, with the state's when it has states. */
export function frameName(project: Project, frame: Frame): string {
  const screen = project.screens[frame.screen]
  if (screen === undefined) return 'A screen that is gone'
  const title = screenTitle(screen.name)
  const state = screen.states?.find((each) => each.id === frameState(project, frame))
  return state === undefined || (screen.states?.length ?? 0) < 2 ? title : `${title}, ${state.name}`
}

export function frameDrawing(project: Project, frame: Frame): FrameDrawing {
  const name = frameName(project, frame)
  const screen = project.screens[frame.screen]
  if (screen === undefined) {
    return { ok: false, name, reason: 'Its screen is no longer in the project.' }
  }
  const pairing = frame.theme ?? pairingOf(project, screen)
  const sheet = pairingSheet(project.systems, project.palettes, pairing)
  if (!('css' in sheet)) return { ok: false, name, reason: sheet.fault }
  const system = project.systems[pairing.system]
  const blocks = screenBlocks(project.blocks, screen)
  const state = frameState(project, frame)
  return {
    ok: true,
    name,
    request: {
      screen: screen as unknown as Record<string, unknown>,
      blocks,
      assets: screenAssets(project.files, screen, blocks),
      pairing,
      themeCSS: sheet.css,
      fonts: system === undefined ? [] : systemFonts(project.assets, project.files, system),
      mode: frame.mode ?? 'light',
      dir: frame.dir ?? 'ltr',
      ...(state === undefined ? {} : { state }),
    },
  }
}
