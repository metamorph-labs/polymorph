import {
  LIVE_LIMITS,
  screenFile,
  toFiles,
  type History,
  type LiveAnswer,
  type LiveCanvasSelected,
  type LiveFault,
  type LiveRequest,
  type LiveSelected,
  type LiveView,
  type Operation,
  type Project,
  type StepDetails,
} from '@polymorph/project'

import type { DispatchResult } from '../state/project-store'
import type { StudioView } from '../state/view-store'

/**
 * What Studio tells a connected agent, and how it answers what the agent asks, as functions of the
 * project and the view. `useLiveAgent` calls them with the stores' current state; the connection
 * carries what they return.
 *
 * Studio is the only writer. An agent's group of operations reaches the project through the same
 * dispatch a designer's edit takes, so the project core's checker reads it the same way, and it
 * becomes one step of the history under the agent's name, which the designer undoes as they undo
 * their own.
 */

/** The parts of the project store's state an answer reads. */
export interface LiveState {
  project: Project | null
  history: History
  revision: number
  writable: boolean
}

/** The parts of the view an answer reads. */
export type LiveViewParts = Pick<
  StudioView,
  'area' | 'screen' | 'state' | 'selection' | 'canvasSelection'
>

/** The longest text of an element the view carries; the agent reads the rest from the file. */
const TEXT_LIMIT = 200

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Every element and placed block in a tree, by id, wherever it sits: among children, in a prop
 * that takes an element, or inside a list's or a case's element.
 */
function elementsOf(root: unknown): Map<string, Record<string, unknown>> {
  const found = new Map<string, Record<string, unknown>>()
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    if (!isRecord(value)) return
    if (
      typeof value['id'] === 'string' &&
      (typeof value['component'] === 'string' || typeof value['$block'] === 'string')
    ) {
      found.set(value['id'], value)
    }
    for (const inner of Object.values(value)) visit(inner)
  }
  visit(root)
  return found
}

/** One selected element as the agent reads it: its member and props, or the block it places. */
function selected(id: string, element: Record<string, unknown> | undefined): LiveSelected {
  if (element === undefined) return { id }
  if (typeof element['$block'] === 'string') return { id, block: element['$block'] }
  const words = Array.isArray(element['children'])
    ? element['children'].filter((child): child is string => typeof child === 'string').join(' ')
    : ''
  return {
    id,
    member: element['component'] as string,
    ...(isRecord(element['props']) ? { props: element['props'] } : {}),
    ...(words === '' ? {} : { text: words.slice(0, TEXT_LIMIT) }),
  }
}

/** One selected part of the canvas as the agent reads it: what it is, and a frame's screen. */
function canvasSelected(project: Project, id: string): LiveCanvasSelected | null {
  const frame = project.canvas.frames.find((candidate) => candidate.id === id)
  if (frame !== undefined) return { id, kind: 'frame', screen: frame.screen }
  if (project.canvas.groups.some((group) => group.id === id)) return { id, kind: 'group' }
  if (project.canvas.notes.some((note) => note.id === id)) return { id, kind: 'note' }
  if (project.canvas.arrows.some((arrow) => arrow.id === id)) return { id, kind: 'arrow' }
  return null
}

/** What Studio shows and what is selected, as the agent reads it. */
export function liveView(
  state: Pick<LiveState, 'project' | 'revision' | 'writable'>,
  view: LiveViewParts,
): LiveView {
  const { project } = state
  if (project === null) {
    return {
      project: null,
      revision: state.revision,
      writable: false,
      area: view.area,
      screen: null,
      state: null,
      selection: [],
      canvas: [],
    }
  }
  const screenId = view.screen ?? project.manifest.screens[0] ?? null
  const screen = screenId === null ? undefined : project.screens[screenId]
  const shown = screen === undefined ? undefined : (screen.states ?? [])
  const stateOnShow =
    shown === undefined
      ? undefined
      : (shown.find((candidate) => candidate.id === view.state) ?? shown[0])
  const elements = screen === undefined ? new Map() : elementsOf(screen.root)
  return {
    project: project.manifest.name,
    revision: state.revision,
    writable: state.writable,
    area: view.area,
    screen:
      screen === undefined ? null : { id: screen.id, name: screen.name, file: screenFile(screen) },
    state: stateOnShow === undefined ? null : { id: stateOnShow.id, name: stateOnShow.name },
    selection:
      screen === undefined ? [] : view.selection.map((id) => selected(id, elements.get(id))),
    canvas: view.canvasSelection.flatMap((id) => canvasSelected(project, id) ?? []),
  }
}

/** A refusal with one fault. */
const refusal = (message: string, path = 'request'): LiveAnswer => ({
  kind: 'refused',
  faults: [{ path, message }],
})

const NO_PROJECT = 'No project is open in Studio. Ask the designer to open one.'

/** The project's files as the agent reads them: each JSON file parsed, and the assets listed. */
export function projectAnswer(state: LiveState, paths?: readonly string[]): LiveAnswer {
  if (state.project === null) return refusal(NO_PROJECT)
  const files: Record<string, unknown> = {}
  const assets: string[] = []
  const wanted = paths === undefined ? null : new Set(paths)
  for (const [path, contents] of toFiles(state.project)) {
    if (typeof contents !== 'string') {
      assets.push(path)
      continue
    }
    if (wanted !== null && !wanted.has(path)) continue
    files[path] = JSON.parse(contents) as unknown
  }
  const missing = paths?.filter((path) => !(path in files)) ?? []
  if (missing.length > 0) {
    return {
      kind: 'refused',
      faults: missing.map((path) => ({
        path: 'paths',
        message: `\`${path}\` is not a JSON file of the project`,
      })),
    }
  }
  return { kind: 'project', revision: state.revision, files, assets }
}

/** The faults in a group the agent sent, before it reaches the checker: its size and its label. */
function groupFaults(request: Extract<LiveRequest, { kind: 'apply' }>): LiveFault[] {
  const faults: LiveFault[] = []
  if (request.operations.length === 0) {
    faults.push({ path: 'operations', message: 'a change needs at least one operation' })
  }
  if (request.operations.length > LIVE_LIMITS.operations) {
    faults.push({
      path: 'operations',
      message: `a change has at most ${LIVE_LIMITS.operations} operations; send it in parts`,
    })
  }
  const label = request.label.trim()
  if (label === '' || label.length > LIVE_LIMITS.label) {
    faults.push({
      path: 'label',
      message: `a label names the step in a few words, at most ${LIVE_LIMITS.label} characters`,
    })
  }
  return faults
}

/** How a group reaches the project: the dispatch a designer's edit takes, and the state after it. */
export interface ApplyThrough {
  dispatch: (ops: Operation[], details: StepDetails) => DispatchResult
  /** The project store's state now, read after the dispatch for the step it made. */
  current: () => LiveState
}

/**
 * Applies the agent's group as one step labelled with its name, or refuses it with each fault.
 * The checker reads the operations; this reads only what it does not: that a project is open and
 * this tab writes it, the group's size and its label.
 */
export function applyAnswer(
  agent: string,
  request: Extract<LiveRequest, { kind: 'apply' }>,
  through: ApplyThrough,
): LiveAnswer {
  const before = through.current()
  if (before.project === null) return refusal(NO_PROJECT)
  if (!before.writable) {
    return refusal(
      'This Studio tab only reads the project, because another tab has it open. Ask the ' +
        'designer to connect you from the tab that edits it.',
    )
  }
  const faults = groupFaults(request)
  if (faults.length > 0) return { kind: 'refused', faults }
  const result = through.dispatch(request.operations as Operation[], {
    label: `${agent}: ${request.label.trim()}`,
  })
  if (!result.ok) return { kind: 'refused', faults: result.faults }
  const after = through.current()
  const step = after.history.past.at(-1)
  if (step === undefined || step === before.history.past.at(-1)) {
    return refusal('Studio made no step of the operations.')
  }
  return { kind: 'applied', step: step.id, before: before.revision, revision: after.revision }
}

/** The answer to one request. */
export function answer(agent: string, request: LiveRequest, through: ApplyThrough): LiveAnswer {
  return request.kind === 'project'
    ? projectAnswer(through.current(), request.paths)
    : applyAnswer(agent, request, through)
}
