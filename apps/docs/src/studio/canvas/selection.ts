import { ID_PREFIXES, type Frame, type Group, type Project } from '@polymorph/project'

/**
 * What is selected on the canvas: lasting ids of frames, groups, notes and arrows, held in the
 * view's `canvasSelection`, apart from the selection on the screen on show. The id's prefix says
 * what it names.
 */

export type CanvasKind = 'frame' | 'group' | 'note' | 'arrow'

const KINDS: Record<string, CanvasKind> = {
  [ID_PREFIXES.frame]: 'frame',
  [ID_PREFIXES.group]: 'group',
  [ID_PREFIXES.note]: 'note',
  [ID_PREFIXES.arrow]: 'arrow',
}

/** What an id on the canvas names, or `null` for an id of no canvas kind. */
export function kindOf(id: string): CanvasKind | null {
  return KINDS[id.slice(0, id.indexOf('_'))] ?? null
}

/** Whether the canvas holds what the id names. */
export function onCanvas(project: Project, id: string): boolean {
  const { frames, groups, notes, arrows } = project.canvas
  const kind = kindOf(id)
  const list: readonly { id: string }[] =
    kind === 'frame'
      ? frames
      : kind === 'group'
        ? groups
        : kind === 'note'
          ? notes
          : kind === 'arrow'
            ? arrows
            : []
  return list.some((item) => item.id === id)
}

/** The selection with what the canvas no longer holds left out, the same array when nothing is. */
export function liveCanvasSelection(project: Project, selection: string[]): string[] {
  const kept = selection.filter((id) => onCanvas(project, id))
  return kept.length === selection.length ? selection : kept
}

/** The selected frames and the frames of the selected groups, each once, in the canvas's order. */
export function selectedFrames(project: Project, selection: readonly string[]): Frame[] {
  const ids = new Set(selection)
  for (const group of project.canvas.groups) {
    if (ids.has(group.id)) for (const frame of group.frames) ids.add(frame)
  }
  return project.canvas.frames.filter((frame) => ids.has(frame.id))
}

/** The selected groups. */
export const selectedGroups = (project: Project, selection: readonly string[]): Group[] =>
  project.canvas.groups.filter((group) => selection.includes(group.id))

/** The group a frame is in, if any. */
export const groupOf = (project: Project, frame: string): Group | undefined =>
  project.canvas.groups.find((group) => group.frames.includes(frame))

/** The one item of a kind the selection holds, when it holds exactly one thing and it is that. */
export function only(selection: readonly string[], kind: CanvasKind): string | null {
  const [first] = selection
  return selection.length === 1 && first !== undefined && kindOf(first) === kind ? first : null
}
