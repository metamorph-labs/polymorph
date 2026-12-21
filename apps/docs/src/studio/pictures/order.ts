import type { Frame, Project } from '@polymorph/project'

import { frameName } from './request'

/**
 * Which frames a picture holds and in what order, and what its file is called. A PDF of several
 * frames takes them in reading order, row by row from the top and along each row from the left,
 * as a person reads a board of screens.
 */

/**
 * Frames in reading order. A frame belongs to a row when its top is above the middle of the row's
 * first frame, so frames whose tops differ a little still read as one row.
 */
export function readingOrder<T extends Pick<Frame, 'x' | 'y' | 'height'>>(
  frames: readonly T[],
): T[] {
  const byTop = [...frames].sort((a, b) => a.y - b.y || a.x - b.x)
  const rows: T[][] = []
  for (const frame of byTop) {
    const row = rows.at(-1)
    const first = row?.[0]
    if (row !== undefined && first !== undefined && frame.y < first.y + first.height / 2) {
      row.push(frame)
    } else rows.push([frame])
  }
  return rows.flatMap((row) => row.sort((a, b) => a.x - b.x))
}

/** The project's frames with these ids, in reading order; ids of no frame are left out. */
export function framesInOrder(project: Project, ids: readonly string[]): Frame[] {
  const wanted = new Set(ids)
  return readingOrder(project.canvas.frames.filter((frame) => wanted.has(frame.id)))
}

/** A group's frames, in reading order. */
export function groupFrames(project: Project, group: string): Frame[] {
  const held = project.canvas.groups.find((each) => each.id === group)
  return held === undefined ? [] : framesInOrder(project, held.frames)
}

/** A name a file may have on every system: no slash, colon or other character a system refuses. */
export function fileName(words: string, extension: string): string {
  // Characters a file system refuses, and control characters, become a dash.
  const name = [...words]
    .map((character) => (character < ' ' || '\\/:*?"<>|'.includes(character) ? '-' : character))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  return `${name === '' ? 'Picture' : name}.${extension}`
}

/** The PNG's name: the screen's name, and `@2x` for a picture at twice the size. */
export const pngName = (project: Project, frame: Frame, scale: number) =>
  fileName(`${frameName(project, frame)}${scale === 1 ? '' : `@${String(scale)}x`}`, 'png')

/** The PDF's name: the group's, or the project's with the number of screens. */
export function pdfName(project: Project, frames: number, group?: string): string {
  const held =
    group === undefined ? undefined : project.canvas.groups.find((each) => each.id === group)
  const words =
    held !== undefined
      ? `${project.manifest.name} – ${held.name}`
      : `${project.manifest.name} – ${String(frames)} ${frames === 1 ? 'screen' : 'screens'}`
  return fileName(words, 'pdf')
}
