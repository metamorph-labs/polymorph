import type { Frame, Project } from '@polymorph/project'

import { DEVICE_WIDTHS } from '../state/view-store'
import { screenTitle } from '../screen/names'

/**
 * What the canvas says of its frames: the name drawn over each, what a screen reader hears of it,
 * and what is said as a designer moves among them, selects, moves and arranges them.
 */

/** The device a width is, in words: "phone", "tablet", "desktop", or "700 wide". */
export function deviceWords(width: number): string {
  const named = (Object.keys(DEVICE_WIDTHS) as (keyof typeof DEVICE_WIDTHS)[]).find(
    (device) => DEVICE_WIDTHS[device] === width,
  )
  return named ?? `${String(width)} wide`
}

/** The screen a frame shows, by its name in words, or "A missing screen". */
export function screenWords(project: Project, frame: Pick<Frame, 'screen'>): string {
  const screen = project.screens[frame.screen]
  return screen === undefined ? 'A missing screen' : screenTitle(screen.name)
}

/** How a frame shows its screen beyond the screen's own: its state, its mode, its system. */
function ways(project: Project, frame: Frame): string[] {
  const screen = project.screens[frame.screen]
  const first = screen?.states?.[0]?.id
  const state =
    frame.state === undefined || frame.state === first
      ? null
      : (screen?.states?.find((each) => each.id === frame.state)?.name ?? null)
  return [
    ...(state === null ? [] : [state]),
    ...(frame.mode === 'dark' ? ['Dark'] : []),
    ...(frame.dir === 'rtl' ? ['Right to left'] : []),
    ...(frame.theme === undefined ? [] : [frame.theme.system]),
  ]
}

/** The name drawn over a frame: its screen, then how it differs from the screen as it is. */
export function frameName(project: Project, frame: Frame): string {
  return [screenWords(project, frame), ...ways(project, frame)].join(' · ')
}

/** What a screen reader hears of a frame: "Sign in, Empty, Dark, on a phone". */
export function frameWords(project: Project, frame: Frame): string {
  return [
    screenWords(project, frame),
    ...ways(project, frame),
    `on a ${deviceWords(frame.width)}`,
  ].join(', ')
}

/** How many of a thing, in words: "1 frame", "3 frames". */
export const count = (n: number, one: string, many = `${one}s`) =>
  `${String(n)} ${n === 1 ? one : many}`

/** A screen's name in quotes, as a step of the history names it. */
export const quoted = (words: string) => `“${words}”`
