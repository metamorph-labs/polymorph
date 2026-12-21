import {
  idMaker,
  idsOf,
  nodesOf,
  type Arrow,
  type Frame,
  type Operation,
  type Project,
  type ProjectRegistry,
  type Screen,
  type ScreenElement,
  type TreeNode,
} from '@polymorph/project'

import { contentOf, propWords } from '../screen/layers'
import { screenTitle } from '../screen/names'

/**
 * A project's flows: which elements lead somewhere, the arrows that say where, and the frames an
 * arrow runs between on the canvas.
 *
 * An arrow (`canvas.arrows`) runs from an element of a screen, by its lasting id, to a screen and,
 * when it names one, a state of it. A press on the element in Play opens that screen in that
 * state. Studio gives an element at most one place to go: the inspector's "When pressed" writes
 * one arrow and removes any other from the same element, and Play follows the first.
 */

/* -------------------------------------------------------------------------- */
/* What can lead somewhere                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The props that say a member does something when it is pressed or followed: a press handler, a
 * link, a row's press, a pick from a list. A member or a part with one of them can lead to
 * another screen.
 */
export const LEAD_PROPS: readonly string[] = [
  'onClick',
  'onPress',
  'href',
  'onNavigate',
  'onRowClick',
  'onSelect',
]

/**
 * The tier whose `onSelect` picks a value and leads nowhere: a text field's selection, an emoji
 * picked into a message.
 */
const PICKS_A_VALUE = 'controls'

interface PropOf {
  readonly name: string
}

/**
 * Whether elements of a member, or of a part (`AppShell.NavItem`), can lead to another screen:
 * the member or the part has a prop in `LEAD_PROPS`. A control's `onSelect` picks a value, so it
 * does not count.
 */
export function canLead(registry: ProjectRegistry, component: string): boolean {
  const [memberName, partName] = component.split('.')
  const member = registry.components.find((each) => each.name === memberName)
  if (member === undefined) return false
  let names: string[]
  if (partName === undefined) {
    names = member.props.map((prop: PropOf) => prop.name).filter((name) => !name.includes('.'))
  } else {
    const part = member.parts.find((each) => each.name === partName)
    const own = (part?.props ?? []).map((prop: PropOf) => prop.name)
    const prefixed = member.props
      .map((prop: PropOf) => prop.name)
      .filter((name) => name.startsWith(`${partName}.`))
      .map((name) => name.slice(partName.length + 1))
    names = [...own, ...prefixed]
  }
  return names.some(
    (name) => LEAD_PROPS.includes(name) && !(name === 'onSelect' && member.tier === PICKS_A_VALUE),
  )
}

/* -------------------------------------------------------------------------- */
/* Words                                                                      */
/* -------------------------------------------------------------------------- */

/** A member's or a part's name in words: `AppShell.NavItem` is "Nav item". */
export function memberWords(component: string): string {
  const last = component.split('.').pop() ?? component
  return propWords(last)
}

/** An element in words: its member and the text it shows, `Button “Sign in”`. */
export function elementWords(element: ScreenElement): string {
  const text = contentOf(element)
  const member = memberWords(element.component)
  return text === null ? member : `${member} “${text}”`
}

/** The element of a screen with a lasting id, or `undefined`. */
export function elementOf(screen: Screen, id: string): ScreenElement | undefined {
  const found = nodesOf(screen.root).find(({ node }) => node.id === id)?.node
  return found !== undefined && 'component' in found ? found : undefined
}

/** The state a screen opens in: its first, or `undefined` for a screen with none. */
export const firstState = (screen: Screen): string | undefined => screen.states?.[0]?.id

/** A state named by id when the screen has it, else the screen's first. */
export function resolvedState(screen: Screen, state: string | undefined): string | undefined {
  if (state !== undefined && (screen.states ?? []).some((each) => each.id === state)) return state
  return firstState(screen)
}

/**
 * Where an arrow goes, in words: the screen's name, and after a comma the state's, when the arrow
 * names one and the screen has more than one ("Sign in, One-time code").
 */
export function placeWords(project: Project, to: Arrow['to']): string {
  const screen = project.screens[to.screen]
  if (screen === undefined) return 'a screen that is gone'
  const title = screenTitle(screen.name)
  const states = screen.states ?? []
  if (states.length < 2 || to.state === undefined) return title
  const state = states.find((each) => each.id === to.state)
  return state === undefined ? title : `${title}, ${state.name}`
}

/** Where an arrow starts, in words: `Button “Sign in” on Sign in`. */
export function startWords(project: Project, from: Arrow['from']): string {
  const screen = project.screens[from.screen]
  if (screen === undefined) return 'an element of a screen that is gone'
  const element = elementOf(screen, from.element)
  const what = element === undefined ? 'An element' : elementWords(element)
  return `${what} on ${screenTitle(screen.name)}`
}

/** An arrow in words, for a list or a reader: `Button “Sign in” on Sign in, to Dashboard`. */
export const arrowWords = (project: Project, arrow: Arrow): string =>
  `${startWords(project, arrow.from)}, to ${placeWords(project, arrow.to)}`

/* -------------------------------------------------------------------------- */
/* Arrows                                                                     */
/* -------------------------------------------------------------------------- */

/** The arrows that start on an element of a screen, in the canvas's order. */
export const arrowsFrom = (project: Project, screen: string, element: string): Arrow[] =>
  project.canvas.arrows.filter(
    (arrow) => arrow.from.screen === screen && arrow.from.element === element,
  )

/** The arrows that start anywhere on a screen. */
export const arrowsLeaving = (project: Project, screen: string): Arrow[] =>
  project.canvas.arrows.filter((arrow) => arrow.from.screen === screen)

/** The arrows that end on a screen. */
export const arrowsArriving = (project: Project, screen: string): Arrow[] =>
  project.canvas.arrows.filter((arrow) => arrow.to.screen === screen)

/** The place an element leads to: its first arrow's, or `null`. */
export function leadOf(project: Project, screen: string, element: string): Arrow['to'] | null {
  return arrowsFrom(project, screen, element)[0]?.to ?? null
}

const sameTo = (a: Arrow['to'], b: Arrow['to']) => a.screen === b.screen && a.state === b.state

/** A change to the project, as the step it makes: its operations and its label. */
export interface FlowEdit {
  ops: Operation[]
  label: string
}

/**
 * The step that makes an element lead to `to`, or to nothing when `to` is `null`. The element's
 * first arrow is pointed there, or a new arrow is added, and any other arrow from the element is
 * removed, so it leads to one place. An element that already leads there makes no step.
 */
export function pointElement(
  project: Project,
  from: Arrow['from'],
  to: Arrow['to'] | null,
): FlowEdit | null {
  const screen = project.screens[from.screen]
  const element = screen === undefined ? undefined : elementOf(screen, from.element)
  const what = element === undefined ? 'an element' : elementWords(element)
  const [first, ...rest] = arrowsFrom(project, from.screen, from.element)
  const removeRest: Operation[] = rest.map((arrow) => ({ type: 'arrow.remove', id: arrow.id }))
  if (to === null) {
    if (first === undefined) return null
    return {
      ops: [{ type: 'arrow.remove', id: first.id }, ...removeRest],
      label: `${what} leads nowhere`,
    }
  }
  const target: Arrow['to'] = to.state === undefined ? { screen: to.screen } : to
  const label = `${what} opens ${placeWords(project, target)}`
  if (first === undefined) {
    const id = idMaker(idsOf(project))('arrow')
    return { ops: [{ type: 'arrow.add', arrow: { id, from: { ...from }, to: target } }], label }
  }
  if (sameTo(first.to, target) && rest.length === 0) return null
  const set: Operation[] = sameTo(first.to, target)
    ? []
    : [{ type: 'arrow.set', id: first.id, to: target }]
  return { ops: [...set, ...removeRest], label }
}

/** The step that points one arrow at another place, or `null` when it goes there already. */
export function pointArrow(project: Project, id: string, to: Arrow['to']): FlowEdit | null {
  const arrow = project.canvas.arrows.find((each) => each.id === id)
  if (arrow === undefined) return null
  const target: Arrow['to'] = to.state === undefined ? { screen: to.screen } : to
  if (sameTo(arrow.to, target)) return null
  return {
    ops: [{ type: 'arrow.set', id, to: target }],
    label: `${startWords(project, arrow.from)} opens ${placeWords(project, target)}`,
  }
}

/** The step that removes arrows by id, or `null` when none of them is on the canvas. */
export function removeArrows(project: Project, ids: readonly string[]): FlowEdit | null {
  const gone = project.canvas.arrows.filter((arrow) => ids.includes(arrow.id))
  if (gone.length === 0) return null
  const only = gone[0] as Arrow
  return {
    ops: gone.map((arrow) => ({ type: 'arrow.remove', id: arrow.id })),
    label:
      gone.length === 1
        ? `Remove the arrow from ${startWords(project, only.from)}`
        : `Remove ${String(gone.length)} arrows`,
  }
}

/* -------------------------------------------------------------------------- */
/* Shown in a state                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Whether an element is drawn in a state of its screen: it and every element around it show in
 * that state. An element with no `states` shows in every state.
 */
export function shownIn(screen: Screen, element: string, state: string | undefined): boolean {
  const visited = nodesOf(screen.root)
  const parentOf = new Map<TreeNode, TreeNode | null>(
    visited.map((each) => [each.node, each.parent]),
  )
  let node: TreeNode | null | undefined = visited.find((each) => each.node.id === element)?.node
  if (node === undefined) return false
  if (state === undefined) return true
  while (node !== null && node !== undefined) {
    const states = 'component' in node ? node.states : undefined
    if (states !== undefined && !states.includes(state)) return false
    node = parentOf.get(node)
  }
  return true
}

/* -------------------------------------------------------------------------- */
/* Frames                                                                     */
/* -------------------------------------------------------------------------- */

/** A box on the canvas, in canvas units. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** A frame's box as the project holds it. */
export const frameBox = (frame: Frame): Box => ({
  x: frame.x,
  y: frame.y,
  width: frame.width,
  height: frame.height,
})

/** The state a frame shows, resolved: its own, else its screen's first. */
export function frameState(project: Project, frame: Frame): string | undefined {
  const screen = project.screens[frame.screen]
  return screen === undefined ? undefined : resolvedState(screen, frame.state)
}

/** The frames of a screen, in the canvas's order. */
export const framesOf = (project: Project, screen: string): Frame[] =>
  project.canvas.frames.filter((frame) => frame.screen === screen)

/** The distance between the centres of two boxes. */
function centreDistance(a: Box, b: Box): number {
  return Math.hypot(
    a.x + a.width / 2 - (b.x + b.width / 2),
    a.y + a.height / 2 - (b.y + b.height / 2),
  )
}

/**
 * The frame an arrow ends at, seen from the frame it leaves (`from`, `null` when none is known):
 * a frame of its screen that shows its state, else any frame of its screen; of those, the nearest
 * to `from`, or the first on the canvas. `null` when the screen has no frame.
 */
export function targetFrame(
  project: Project,
  to: Arrow['to'],
  from: Box | null,
  boxOf: (frame: Frame) => Box = frameBox,
): Frame | null {
  const screen = project.screens[to.screen]
  if (screen === undefined) return null
  const frames = framesOf(project, to.screen)
  const state = resolvedState(screen, to.state)
  const showing = frames.filter((frame) => frameState(project, frame) === state)
  const candidates = showing.length > 0 ? showing : frames
  if (candidates.length === 0) return null
  if (from === null) return candidates[0] as Frame
  let best = candidates[0] as Frame
  let bestDistance = centreDistance(from, boxOf(best))
  for (const frame of candidates.slice(1)) {
    const distance = centreDistance(from, boxOf(frame))
    if (distance < bestDistance) {
      best = frame
      bestDistance = distance
    }
  }
  return best
}

/** An arrow as the canvas draws it from one frame: where it starts and the frame it ends at. */
export interface FrameArrow {
  arrow: Arrow
  /** The frame it leaves. */
  from: Frame
  /** The frame it ends at, or `null` when its screen has no frame on the canvas. */
  to: Frame | null
}

/**
 * The arrows the canvas draws from a frame: each arrow from an element of the frame's screen that
 * the frame's state shows, with the frame it ends at.
 */
export function arrowsFromFrame(
  project: Project,
  frame: Frame,
  boxOf: (frame: Frame) => Box = frameBox,
): FrameArrow[] {
  const screen = project.screens[frame.screen]
  if (screen === undefined) return []
  const state = frameState(project, frame)
  return arrowsLeaving(project, frame.screen)
    .filter((arrow) => shownIn(screen, arrow.from.element, state))
    .map((arrow) => ({
      arrow,
      from: frame,
      to: targetFrame(project, arrow.to, boxOf(frame), boxOf),
    }))
}

/** The arrows the canvas draws that end at a frame, from whichever frame they leave. */
export function arrowsIntoFrame(
  project: Project,
  frame: Frame,
  boxOf: (frame: Frame) => Box = frameBox,
): FrameArrow[] {
  return project.canvas.frames
    .flatMap((each) => arrowsFromFrame(project, each, boxOf))
    .filter((drawn) => drawn.to?.id === frame.id)
}

/** Every arrow the canvas draws, from every frame it leaves. */
export const drawnArrows = (
  project: Project,
  boxOf: (frame: Frame) => Box = frameBox,
): FrameArrow[] => project.canvas.frames.flatMap((frame) => arrowsFromFrame(project, frame, boxOf))
