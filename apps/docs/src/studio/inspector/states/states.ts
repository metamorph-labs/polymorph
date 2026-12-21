import {
  newId,
  places,
  removeElement,
  type Json,
  type Operation,
  type Project,
  type Screen,
  type ScreenElement,
  type ScreenState,
} from '@polymorph/project'
import { stateLiteral } from '@polymorph/spec/schema'

/**
 * What the states section does to a screen's states, as the operations it dispatches. Each
 * function returns one group, applied as one step of undo, or the sentence that says why it
 * cannot be done.
 *
 * A state's name is also its name in the emitted code (`stateLiteral`), so two names that read
 * the same there ("Empty" and "empty") are refused before the core refuses them.
 */

export type Planned = { ok: true; ops: Operation[] } | { ok: false; reason: string }

/** Ids for new states: the core's, or a test's. */
export type MakeId = (kind: 'state') => string

const makeStateId: MakeId = (kind) => newId(kind)

const statesOf = (screen: Screen): ScreenState[] => screen.states ?? []

const isElement = (value: unknown): value is ScreenElement =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { component?: unknown }).component === 'string'

/** The elements of a screen that name their states, in document order. */
function elementsWithStates(screen: Screen): ScreenElement[] {
  return places(screen.root)
    .map((place) => place.node)
    .filter((node): node is ScreenElement => isElement(node) && node.states !== undefined)
}

/** Why a name cannot be a state's, or `undefined` when it can. */
export function nameFault(screen: Screen, name: string, except?: string): string | undefined {
  const trimmed = name.trim()
  if (trimmed === '') return 'Give the state a name.'
  const literal = stateLiteral({ id: except ?? '', name: trimmed })
  const twin = statesOf(screen).find(
    (state) => state.id !== except && stateLiteral(state) === literal,
  )
  if (twin === undefined) return undefined
  return twin.name === trimmed
    ? `This screen already has a state called “${twin.name}”.`
    : `“${trimmed}” reads the same as “${twin.name}” in code. Choose a name that differs by more than capitals or spaces.`
}

/** The first of `base`, `base 2`, `base 3`… that is free on the screen. */
export function freeName(screen: Screen, base: string): string {
  let name = base
  for (let count = 2; nameFault(screen, name) !== undefined; count += 1) name = `${base} ${count}`
  return name
}

/** A copy of a state's data, so the two never share an object. */
const copied = (data: Record<string, Json>): Record<string, Json> => structuredClone(data)

/**
 * Adds a state at the end. It starts with the data of the state `from`, or with none, which the
 * preview fills with sample data.
 */
export function addState(
  screen: Screen,
  name: string,
  from: string | undefined,
  make: MakeId = makeStateId,
): Planned & { id?: string } {
  const fault = nameFault(screen, name)
  if (fault !== undefined) return { ok: false, reason: fault }
  const source = statesOf(screen).find((state) => state.id === from)
  const id = make('state')
  return {
    ok: true,
    id,
    ops: [
      {
        type: 'state.add',
        screen: screen.id,
        state: { id, name: name.trim(), data: source === undefined ? {} : copied(source.data) },
      },
    ],
  }
}

/** Renames a state. */
export function renameState(screen: Screen, id: string, name: string): Planned {
  const fault = nameFault(screen, name, id)
  if (fault !== undefined) return { ok: false, reason: fault }
  return { ok: true, ops: [{ type: 'state.set', screen: screen.id, id, name: name.trim() }] }
}

/**
 * Duplicates a state just after it: the same data, and shown with every element the original
 * shows, so an element shown only in the original is shown in the copy too.
 */
export function duplicateState(
  screen: Screen,
  id: string,
  make: MakeId = makeStateId,
): Planned & { id?: string } {
  const states = statesOf(screen)
  const index = states.findIndex((state) => state.id === id)
  const original = states[index]
  if (original === undefined) return { ok: false, reason: 'The screen has no such state.' }
  const copy: ScreenState = {
    id: make('state'),
    name: freeName(screen, `${original.name} copy`),
    data: copied(original.data),
  }
  const ops: Operation[] = [{ type: 'state.add', screen: screen.id, state: copy, index: index + 1 }]
  for (const element of elementsWithStates(screen)) {
    const listed = element.states as string[]
    const at = listed.indexOf(id)
    if (at === -1) continue
    ops.push({
      type: 'element.setStates',
      screen: screen.id,
      id: element.id,
      states: [...listed.slice(0, at + 1), copy.id, ...listed.slice(at + 1)],
    })
  }
  return { ok: true, id: copy.id, ops }
}

/** Moves a state one place earlier (`-1`) or later (`1`). The first state is the default. */
export function moveState(screen: Screen, id: string, by: -1 | 1): Planned {
  const states = [...statesOf(screen)]
  const index = states.findIndex((state) => state.id === id)
  const to = index + by
  if (index === -1 || to < 0 || to >= states.length) {
    return { ok: false, reason: 'The state cannot move further.' }
  }
  const [moved] = states.splice(index, 1)
  states.splice(to, 0, moved as ScreenState)
  return {
    ok: true,
    ops: [{ type: 'screen.replace', id: screen.id, screen: { ...screen, states } }],
  }
}

/** What deleting a state takes with it, for the question asked before it is deleted. */
export interface Removal {
  /** The elements shown only in this state, which leave the screen with it. */
  elements: ScreenElement[]
  /** How many comment threads on this state stay on the screen without it. */
  threads: number
  /** How many frames on the canvas showing this state show the screen's first state instead. */
  frames: number
}

/** What deleting the state `id` takes with it. */
export function removalOf(project: Project, screen: Screen, id: string): Removal {
  const elements = elementsWithStates(screen).filter(
    (element) => element.states?.length === 1 && element.states[0] === id,
  )
  // An element inside one that leaves leaves with it, so it is not named twice.
  const inside = new Set<string>()
  for (const element of elements) {
    for (const place of places(element)) if (place.node !== element) inside.add(place.node.id)
  }
  return {
    elements: elements.filter((element) => !inside.has(element.id)),
    threads: project.comments.filter(
      (thread) =>
        !('note' in thread.on) && thread.on.screen === screen.id && thread.on.state === id,
    ).length,
    frames: project.canvas.frames.filter(
      (frame) => frame.screen === screen.id && frame.state === id,
    ).length,
  }
}

/**
 * Deletes a state, with what points at it: an element shown only in it leaves the screen, an
 * element shown in it and others is shown in the others, a frame showing it shows the screen's
 * first state, an arrow to it goes to the screen, and a comment thread on it stays on the screen.
 */
export function removeState(project: Project, screen: Screen, id: string): Planned {
  const states = statesOf(screen)
  if (!states.some((state) => state.id === id)) {
    return { ok: false, reason: 'The screen has no such state.' }
  }
  const ops: Operation[] = []
  const removal = removalOf(project, screen, id)
  const leaving = new Set<string>()
  for (const element of removal.elements) {
    const built = removeElement(project, screen.id, element.id)
    if (!built.ok)
      return { ok: false, reason: 'An element shown only in this state cannot be removed.' }
    ops.push(...built.ops)
    for (const place of places(element)) leaving.add(place.node.id)
  }
  for (const element of elementsWithStates(screen)) {
    if (leaving.has(element.id) || !element.states?.includes(id)) continue
    const rest = element.states.filter((state) => state !== id)
    if (rest.length === 0) continue
    ops.push({ type: 'element.setStates', screen: screen.id, id: element.id, states: rest })
  }
  for (const frame of project.canvas.frames) {
    if (frame.screen === screen.id && frame.state === id) {
      ops.push({ type: 'frame.set', id: frame.id, field: 'state' })
    }
  }
  for (const arrow of project.canvas.arrows) {
    if (arrow.to.screen === screen.id && arrow.to.state === id) {
      ops.push({ type: 'arrow.set', id: arrow.id, to: { screen: screen.id } })
    }
  }
  project.comments.forEach((thread, index) => {
    if ('note' in thread.on || thread.on.screen !== screen.id || thread.on.state !== id) return
    const element = thread.on.element
    const on =
      element === undefined || leaving.has(element)
        ? { screen: screen.id }
        : { screen: screen.id, element }
    ops.push({ type: 'thread.remove', id: thread.id })
    ops.push({ type: 'thread.add', thread: { ...thread, on }, index })
  })
  ops.push({ type: 'state.remove', screen: screen.id, id })
  return { ok: true, ops }
}

/**
 * Shows an element in the states `shown`. Every state is the element's default, so choosing all
 * of them writes none; choosing none is refused, as an element shown in no state would never show.
 */
export function showIn(screen: Screen, element: ScreenElement, shown: readonly string[]): Planned {
  const order = statesOf(screen).map((state) => state.id)
  const kept = order.filter((id) => shown.includes(id))
  if (kept.length === 0) {
    return {
      ok: false,
      reason: 'An element shows in at least one state. To take it away, delete it.',
    }
  }
  const every = kept.length === order.length
  return {
    ok: true,
    ops: [
      {
        type: 'element.setStates',
        screen: screen.id,
        id: element.id,
        ...(every ? {} : { states: kept }),
      },
    ],
  }
}
