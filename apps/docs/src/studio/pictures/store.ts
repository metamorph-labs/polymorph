import type { Project } from '@polymorph/project'
import { useSyncExternalStore } from 'react'

import { framesInOrder, groupFrames, pdfName } from './order'

/**
 * Which picture a designer asked for, for the picture dialog the page draws once: a PNG of one
 * frame, or a PDF of several frames or of a group. A menu, a key or a button asks through the
 * functions here, from anywhere on the page.
 */

export type PictureRequest =
  | { kind: 'png'; frame: string }
  | {
      kind: 'pdf'
      frames: readonly string[]
      /** The file's name. */
      name: string
      /** The group's name, for a PDF of a group. */
      group?: string
    }

let request: PictureRequest | null = null
const listeners = new Set<() => void>()

function set(next: PictureRequest | null) {
  request = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The picture asked for now, read outside React. */
export const pictureRequest = (): PictureRequest | null => request

export function usePictureRequest(): PictureRequest | null {
  return useSyncExternalStore(
    subscribe,
    () => request,
    () => request,
  )
}

/** Asks for "Save as picture" of one frame: a PNG at 1× or 2×. */
export function savePicture(frame: string): void {
  set({ kind: 'png', frame })
}

/** Asks for "Save as PDF" of frames, one page each in reading order. */
export function savePdf(project: Project, frames: readonly string[]): void {
  const ordered = framesInOrder(project, frames).map((frame) => frame.id)
  if (ordered.length === 0) return
  set({ kind: 'pdf', frames: ordered, name: pdfName(project, ordered.length) })
}

/** Asks for "Save as PDF" of a group's frames, named after the group. */
export function saveGroupPdf(project: Project, group: string): void {
  const ordered = groupFrames(project, group).map((frame) => frame.id)
  const held = project.canvas.groups.find((each) => each.id === group)
  if (ordered.length === 0 || held === undefined) return
  set({
    kind: 'pdf',
    frames: ordered,
    name: pdfName(project, ordered.length, group),
    group: held.name,
  })
}

/**
 * Asks for the picture that suits a selection of frames: a PNG of one, a PDF of several. Returns
 * whether there was a frame to picture.
 */
export function savePictures(project: Project, frames: readonly string[]): boolean {
  const held = framesInOrder(project, frames)
  if (held.length === 0) return false
  if (held.length === 1) savePicture(held[0]!.id)
  else savePdf(project, frames)
  return true
}

export function closePictures(): void {
  set(null)
}
