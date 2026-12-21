import {
  newId,
  type Frame,
  type Group,
  type IdKind,
  type Operation,
  type Pairing,
  type Project,
} from '@polymorph/project'

import { removeNotes } from '../notes/notes'
import type { Rect } from '../screen/hit'
import { bounds, frameBox, overlaps, type Point } from './geometry'
import { readingOrder } from './order'
import { groupOf, kindOf, selectedFrames, selectedGroups } from './selection'
import { snapped, type CanvasSpace } from './space'
import { count, frameName, quoted, screenWords } from './words'

/**
 * The changes a designer makes to the canvas, each as one labelled group of operations, which
 * Studio dispatches as one step of undo: move, align and distribute frames, show a frame beside
 * itself another way, duplicate, group and ungroup, remove frames, and add a frame for a screen.
 * Each returns the operations, or why it makes no change.
 *
 * Every function here is pure. New ids come from `make`, which a test replaces.
 */

export type Arranged =
  { ok: true; ops: Operation[]; label: string; select?: string[] } | { ok: false; reason: string }

type Make = (kind: IdKind) => string

const none = (reason: string): Arranged => ({ ok: false, reason })

/** The words a step names its frames by: one frame's name, or how many. */
function named(project: Project, frames: readonly Frame[]): string {
  const [first] = frames
  return frames.length === 1 && first !== undefined
    ? `the frame ${quoted(frameName(project, first))}`
    : count(frames.length, 'frame')
}

/** The operations that put frames at new places, for each that moved. */
function placed(frames: readonly Frame[], at: (frame: Frame) => Point): Operation[] {
  return frames.flatMap((frame) => {
    const to = at(frame)
    return [
      ...(to.x === frame.x
        ? []
        : [{ type: 'frame.set', id: frame.id, field: 'x', value: to.x } as const]),
      ...(to.y === frame.y
        ? []
        : [{ type: 'frame.set', id: frame.id, field: 'y', value: to.y } as const]),
    ]
  })
}

/** Moves the selected frames, and those of the selected groups, by a distance on the canvas. */
export function moveFrames(
  project: Project,
  selection: readonly string[],
  dx: number,
  dy: number,
): Arranged {
  const frames = selectedFrames(project, selection)
  if (frames.length === 0) return none('Select a frame to move.')
  const ops = placed(frames, (frame) => ({
    x: Math.round(frame.x + dx),
    y: Math.round(frame.y + dy),
  }))
  if (ops.length === 0) return none('The frames are there already.')
  return { ok: true, ops, label: `Move ${named(project, frames)}` }
}

/**
 * Moves the selection one grid step, or `steps` of them, along the arrow's way. A selection off
 * the grid lands on it first, so the frames line up again as they move.
 */
export function nudgeFrames(
  project: Project,
  selection: readonly string[],
  way: { x: -1 | 0 | 1; y: -1 | 0 | 1 },
  steps: number,
  space: CanvasSpace,
): Arranged {
  const frames = selectedFrames(project, selection)
  const box = bounds(frames.map(frameBox))
  if (box === null) return none('Select a frame to move.')
  const along = (start: number, step: -1 | 0 | 1) => {
    if (step === 0) return 0
    const onGrid = snapped(start, space.grid)
    const off = onGrid !== start
    const base = off
      ? (step > 0 ? Math.ceil(start / space.grid) : Math.floor(start / space.grid)) * space.grid
      : start
    return base + (off ? step * (steps - 1) : step * steps) * space.grid - start
  }
  return moveFrames(project, selection, along(box.x, way.x), along(box.y, way.y))
}

export type Alignment = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom'

const ALIGN_WORDS: Record<Alignment, string> = {
  left: 'Align the left edges of',
  centre: 'Align the centres across of',
  right: 'Align the right edges of',
  top: 'Align the top edges of',
  middle: 'Align the middles down of',
  bottom: 'Align the bottom edges of',
}

/** Lines the selected frames up along one edge or centre of the box that holds them all. */
export function alignFrames(
  project: Project,
  selection: readonly string[],
  how: Alignment,
): Arranged {
  const frames = selectedFrames(project, selection)
  const box = bounds(frames.map(frameBox))
  if (frames.length < 2 || box === null) return none('Select two frames or more to align them.')
  const at = (frame: Frame): Point => {
    switch (how) {
      case 'left':
        return { x: box.x, y: frame.y }
      case 'centre':
        return { x: Math.round(box.x + (box.width - frame.width) / 2), y: frame.y }
      case 'right':
        return { x: box.x + box.width - frame.width, y: frame.y }
      case 'top':
        return { x: frame.x, y: box.y }
      case 'middle':
        return { x: frame.x, y: Math.round(box.y + (box.height - frame.height) / 2) }
      case 'bottom':
        return { x: frame.x, y: box.y + box.height - frame.height }
    }
  }
  const ops = placed(frames, at)
  if (ops.length === 0) return none('The frames are lined up already.')
  return { ok: true, ops, label: `${ALIGN_WORDS[how]} ${count(frames.length, 'frame')}` }
}

/**
 * Spaces the selected frames evenly across or down: the first and the last stay, and the ones
 * between them move so that every space between two neighbours is the same.
 */
export function distributeFrames(
  project: Project,
  selection: readonly string[],
  axis: 'across' | 'down',
): Arranged {
  const frames = selectedFrames(project, selection)
  if (frames.length < 3) return none('Select three frames or more to space them evenly.')
  const start = (frame: Frame) => (axis === 'across' ? frame.x : frame.y)
  const length = (frame: Frame) => (axis === 'across' ? frame.width : frame.height)
  const sorted = [...frames].sort((a, b) => start(a) - start(b))
  const first = sorted[0] as Frame
  const last = sorted.at(-1) as Frame
  const used = sorted.reduce((sum, frame) => sum + length(frame), 0)
  const gap = (start(last) + length(last) - start(first) - used) / (sorted.length - 1)
  const places = new Map<string, number>()
  let at = start(first)
  for (const frame of sorted) {
    places.set(frame.id, Math.round(at))
    at += length(frame) + gap
  }
  const ops = placed(frames, (frame) =>
    axis === 'across'
      ? { x: places.get(frame.id) ?? frame.x, y: frame.y }
      : { x: frame.x, y: places.get(frame.id) ?? frame.y },
  )
  if (ops.length === 0) return none('The frames are evenly spaced already.')
  return {
    ok: true,
    ops,
    label: `Space ${count(frames.length, 'frame')} evenly ${axis}`,
  }
}

/**
 * The first place for a box at `box` or to its right, a gap clear of every frame the canvas holds:
 * where a frame shown beside another or added for a screen goes.
 */
export function freeSpot(frames: readonly Rect[], box: Rect, gap: number): Point {
  let x = box.x
  for (let tries = 0; tries <= frames.length; tries += 1) {
    const here = { ...box, x }
    const blocking = frames.filter((frame) =>
      overlaps(
        {
          x: here.x - gap + 1,
          y: here.y - gap + 1,
          width: here.width + gap * 2 - 2,
          height: here.height + gap * 2 - 2,
        },
        frame,
      ),
    )
    if (blocking.length === 0) return { x, y: box.y }
    x = Math.max(...blocking.map((frame) => frame.x + frame.width)) + gap
  }
  return { x, y: box.y }
}

/** Another way to show a frame's screen, beside it. */
export type Beside =
  | { kind: 'size'; width: number; height: number; words: string }
  | { kind: 'state'; state: string }
  | { kind: 'mode'; mode: 'light' | 'dark' }
  | { kind: 'dir'; dir: 'ltr' | 'rtl' }
  | { kind: 'theme'; theme: Pairing | null }

/** How a step names a way of showing a screen: "on a phone", "in dark". */
function besideWords(project: Project, frame: Frame, beside: Beside): string {
  switch (beside.kind) {
    case 'size':
      return `on a ${beside.words}`
    case 'state': {
      const state = project.screens[frame.screen]?.states?.find((each) => each.id === beside.state)
      return `in ${quoted(state?.name ?? 'another state')}`
    }
    case 'mode':
      return beside.mode === 'dark' ? 'in dark' : 'in light'
    case 'dir':
      return beside.dir === 'rtl' ? 'right to left' : 'left to right'
    case 'theme':
      return beside.theme === null
        ? 'in its own system'
        : `in the system ${quoted(beside.theme.system)}`
  }
}

/** A frame with its fields changed as `beside` says. */
function shownAnotherWay(frame: Frame, beside: Beside): Frame {
  const { state: _state, mode: _mode, dir: _dir, theme: _theme, ...rest } = frame
  const kept = {
    ...rest,
    ...(frame.state === undefined ? {} : { state: frame.state }),
    ...(frame.mode === undefined ? {} : { mode: frame.mode }),
    ...(frame.dir === undefined ? {} : { dir: frame.dir }),
    ...(frame.theme === undefined ? {} : { theme: frame.theme }),
  }
  switch (beside.kind) {
    case 'size':
      return { ...kept, width: beside.width, height: beside.height }
    case 'state':
      return { ...kept, state: beside.state }
    case 'mode':
      return beside.mode === 'dark'
        ? { ...kept, mode: 'dark' }
        : { ...rest, ...without(kept, 'mode') }
    case 'dir':
      return beside.dir === 'rtl' ? { ...kept, dir: 'rtl' } : { ...rest, ...without(kept, 'dir') }
    case 'theme':
      return beside.theme === null
        ? { ...rest, ...without(kept, 'theme') }
        : { ...kept, theme: beside.theme }
  }
}

const without = <T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> => {
  const { [key]: _gone, ...rest } = value
  return rest
}

/**
 * Adds a frame of the same screen shown another way (another size, state, mode, direction or
 * system) beside a frame, in the first free place to its right, and in its group when it has
 * one. The new frame becomes the selection.
 */
export function showBeside(
  project: Project,
  id: string,
  beside: Beside,
  space: CanvasSpace,
  make: Make = newId,
): Arranged {
  const frame = project.canvas.frames.find((each) => each.id === id)
  if (frame === undefined) return none('The canvas holds no such frame.')
  const shown = shownAnotherWay(frame, beside)
  const spot = freeSpot(
    project.canvas.frames.map(frameBox),
    { x: frame.x + frame.width + space.gap, y: frame.y, width: shown.width, height: shown.height },
    space.gap,
  )
  const added: Frame = { ...shown, id: make('frame'), x: snapped(spot.x, space.grid), y: spot.y }
  const ops: Operation[] = [{ type: 'frame.add', frame: added }]
  const group = groupOf(project, frame.id)
  if (group !== undefined) {
    ops.push({ type: 'group.set', id: group.id, frames: [...group.frames, added.id] })
  }
  return {
    ok: true,
    ops,
    label: `Show ${quoted(screenWords(project, frame))} ${besideWords(project, frame, beside)}`,
    select: [added.id],
  }
}

/**
 * Copies the selected frames, and those of the selected groups, as they are, beside the box that
 * holds them all. The copies become the selection.
 */
export function duplicateFrames(
  project: Project,
  selection: readonly string[],
  space: CanvasSpace,
  make: Make = newId,
): Arranged {
  const frames = selectedFrames(project, selection)
  const box = bounds(frames.map(frameBox))
  if (box === null) return none('Select a frame to duplicate.')
  const spot = freeSpot(
    project.canvas.frames.map(frameBox),
    { ...box, x: box.x + box.width + space.gap },
    space.gap,
  )
  const dx = snapped(spot.x, space.grid) - box.x
  const copies = frames.map((frame) => ({ ...frame, id: make('frame'), x: frame.x + dx }))
  return {
    ok: true,
    ops: copies.map((frame) => ({ type: 'frame.add', frame }) as const),
    label: `Duplicate ${named(project, frames)}`,
    select: copies.map((frame) => frame.id),
  }
}

/** A group's name the canvas does not hold yet: "Group 1", "Group 2". */
export function freeGroupName(project: Project): string {
  const taken = new Set(project.canvas.groups.map((group) => group.name))
  for (let n = project.canvas.groups.length + 1; ; n += 1) {
    if (!taken.has(`Group ${String(n)}`)) return `Group ${String(n)}`
  }
}

/** The operations that take frames out of the groups that hold them, and drop a group left empty. */
function leaving(
  project: Project,
  frames: ReadonlySet<string>,
  kept: ReadonlySet<string> = new Set(),
): Operation[] {
  return project.canvas.groups.flatMap((group): Operation[] => {
    if (kept.has(group.id) || !group.frames.some((frame) => frames.has(frame))) return []
    const left = group.frames.filter((frame) => !frames.has(frame))
    return left.length === 0
      ? [{ type: 'group.remove', id: group.id }]
      : [{ type: 'group.set', id: group.id, frames: left }]
  })
}

/**
 * Puts the selected frames, and those of the selected groups, in one new group, in reading order.
 * A frame is in one group at most, so each leaves the group it was in, and a group left empty
 * goes. The new group becomes the selection.
 */
export function groupFrames(
  project: Project,
  selection: readonly string[],
  make: Make = newId,
): Arranged {
  const frames = selectedFrames(project, selection)
  if (frames.length === 0) return none('Select frames to group them.')
  const ids = new Set(frames.map((frame) => frame.id))
  const order = readingOrder(frames.map((frame) => ({ id: frame.id, box: frameBox(frame) })))
  const group: Group = { id: make('group'), name: freeGroupName(project), frames: order }
  return {
    ok: true,
    ops: [...leaving(project, ids), { type: 'group.add', group }],
    label: `Group ${count(frames.length, 'frame')}`,
    select: [group.id],
  }
}

/** Takes the selected groups apart. Their frames stay where they are and become the selection. */
export function ungroupFrames(project: Project, selection: readonly string[]): Arranged {
  const groups = selectedGroups(project, selection)
  const [first] = groups
  if (first === undefined) return none('Select a group to ungroup it.')
  return {
    ok: true,
    ops: groups.map((group) => ({ type: 'group.remove', id: group.id }) as const),
    label:
      groups.length === 1
        ? `Ungroup ${quoted(first.name)}`
        : `Ungroup ${count(groups.length, 'group')}`,
    select: groups.flatMap((group) => group.frames),
  }
}

/** Names a group. */
export function renameGroup(project: Project, id: string, name: string): Arranged {
  const group = project.canvas.groups.find((each) => each.id === id)
  const words = name.trim()
  if (group === undefined) return none('The canvas holds no such group.')
  if (words === '') return none('A group has a name.')
  if (words === group.name) return none('The group has that name already.')
  return {
    ok: true,
    ops: [{ type: 'group.set', id, name: words }],
    label: `Rename the group ${quoted(group.name)}`,
  }
}

/**
 * Takes the selected frames, the selected groups with their frames, and the selected arrows off
 * the canvas. The screens stay in the project, with every other frame of theirs.
 */
export function removeFromCanvas(project: Project, selection: readonly string[]): Arranged {
  const frames = selectedFrames(project, selection)
  const groups = selectedGroups(project, selection)
  const arrows = selection.filter(
    (id) => kindOf(id) === 'arrow' && project.canvas.arrows.some((arrow) => arrow.id === id),
  )
  const notes = removeNotes(project, selection)
  if (frames.length === 0 && groups.length === 0 && arrows.length === 0) {
    if (notes.ops.length > 0) return { ok: true, ops: notes.ops, label: notes.label, select: [] }
    return none('Select a frame to take it off the canvas.')
  }
  const ids = new Set(frames.map((frame) => frame.id))
  const gone = new Set(groups.map((group) => group.id))
  const ops: Operation[] = [
    ...groups.map((group) => ({ type: 'group.remove', id: group.id }) as const),
    ...leaving(project, ids, gone),
    ...arrows.map((arrow) => ({ type: 'arrow.remove', id: arrow }) as const),
    ...frames.map((frame) => ({ type: 'frame.remove', id: frame.id }) as const),
    ...notes.ops,
  ]
  const words =
    frames.length > 0
      ? named(project, frames)
      : arrows.length > 0
        ? count(arrows.length, 'arrow')
        : count(groups.length, 'group')
  return { ok: true, ops, label: `Take ${words} off the canvas`, select: [] }
}

/** The size a new frame of a screen takes: that of its first frame, or a desktop's. */
function sizeFor(project: Project, screen: string): { width: number; height: number } {
  const first = project.canvas.frames.find((frame) => frame.screen === screen)
  return first === undefined
    ? { width: 1280, height: 800 }
    : { width: first.width, height: first.height }
}

/**
 * Adds a frame for a screen at a point of the canvas, or in the first free place to its right.
 * The new frame becomes the selection.
 */
export function addFrame(
  project: Project,
  screen: string,
  at: Point,
  space: CanvasSpace,
  make: Make = newId,
): Arranged {
  if (project.screens[screen] === undefined) return none('The project has no such screen.')
  const size = sizeFor(project, screen)
  const spot = freeSpot(
    project.canvas.frames.map(frameBox),
    { x: snapped(at.x, space.grid), y: snapped(at.y, space.grid), ...size },
    space.gap,
  )
  const frame: Frame = {
    id: make('frame'),
    screen,
    x: snapped(spot.x, space.grid),
    y: spot.y,
    ...size,
  }
  return {
    ok: true,
    ops: [{ type: 'frame.add', frame }],
    label: `Add a frame for ${quoted(screenWords(project, frame))}`,
    select: [frame.id],
  }
}
