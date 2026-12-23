import {
  freshIds,
  newId,
  removeDrawn,
  removeElement,
  type IdKind,
  type Operation,
  type Place,
  type Project,
  type Screen,
  type ScreenElement,
  type TreeNode,
} from '@polymorph/project'

import { placesById, type TextTarget } from './layers'
import { memberWords } from './names'

/**
 * What the layers' keys and the page's keys do to the selection: remove it, duplicate it, and
 * move an element among its siblings. Each answer is one group of operations with the label the
 * history shows, and the selection after it; or why it cannot be done, in a designer's words.
 */

export type Edit =
  { ok: true; ops: Operation[]; label: string; selection: string[] } | { ok: false; reason: string }

const refused = (reason: string): Edit => ({ ok: false, reason })

/** What a node is called in a step's label: its member's name, or its block's. */
export function nodeName(node: TreeNode, project: Project): string {
  if ('$block' in node) return project.blocks[node.$block]?.name ?? 'Block'
  return memberWords((node as ScreenElement).component)
}

/** What several nodes are called in a step's label. */
function namesOf(found: readonly Place[], project: Project): string {
  if (found.length === 1) return nodeName(found[0]!.node, project)
  return `${String(found.length)} elements`
}

/** Why a node cannot be taken from where it is, or `null`. */
function seatReason(place: Place, what: string): string | null {
  if (place.seat.kind === 'root') return `The screen’s outermost element can’t be ${what}.`
  if (place.seat.kind === 'nested') {
    return `This element is drawn from the screen’s data, so it can’t be ${what} here.`
  }
  return null
}

/** The nodes among `ids` that no other of them holds, in document order. */
function outermost(screen: Screen, ids: readonly string[]): Place[] {
  const held = placesById(screen)
  const chosen = new Set(ids)
  const inside = (place: Place): boolean => {
    let parent = place.parent
    while (parent !== null) {
      if (chosen.has(parent.id)) return true
      parent = held.get(parent.id)?.parent ?? null
    }
    return false
  }
  return [...held.values()].filter((place) => chosen.has(place.node.id as string) && !inside(place))
}

/** The siblings that share a node's seat: its parent's children, or the list in one prop. */
function siblings(place: Place): readonly unknown[] | null {
  const parent = place.parent
  if (parent === null) return null
  if (place.seat.kind === 'children') return parent.children ?? []
  if (place.seat.kind === 'prop' && place.seat.list) {
    const value = parent.props?.[place.seat.slot]
    return Array.isArray(value) ? value : null
  }
  return null
}

const idOf = (value: unknown): string | null =>
  typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string'
    ? value.id
    : null

/**
 * What is selected after nodes are removed: the first sibling after the first of them that stays,
 * else the nearest one before it, else the element that held it. A text between siblings is
 * passed over.
 */
function after(place: Place, gone: ReadonlySet<string>): string[] {
  const list = siblings(place) ?? []
  const index = place.seat.kind === 'children' || place.seat.kind === 'prop' ? place.seat.index : 0
  const stays = (id: string | null): id is string => id !== null && !gone.has(id)
  const next = list
    .slice(index + 1)
    .map(idOf)
    .find(stays)
  const before = list.slice(0, index).map(idOf).reverse().find(stays)
  const id = next ?? before ?? place.parent?.id
  return id === undefined ? [] : [id]
}

/**
 * Removes the selected nodes, and what they hold, with the arrows that start on them. A prop's
 * list left with one element holds that element as its one value.
 */
export function removeSelection(project: Project, screen: Screen, ids: readonly string[]): Edit {
  const found = outermost(screen, ids)
  if (found.length === 0) return refused('Select an element to remove.')
  // An element drawn from data goes with the list or the choice that draws it, one at a time.
  const [only] = found
  if (found.length === 1 && only !== undefined && only.seat.kind === 'nested') {
    const built = removeDrawn(project, screen, only.node.id as string)
    if (!built.ok) return refused(built.faults[0]?.message ?? 'This element can’t be removed.')
    return { ok: true, ops: built.ops, label: `Remove ${namesOf(found, project)}`, selection: [] }
  }
  const ops: Operation[] = []
  for (const place of found) {
    const reason = seatReason(place, 'removed')
    if (reason !== null) return refused(reason)
    const built = removeElement(project, screen.id, place.node.id as string)
    if (!built.ok) return refused(built.faults[0]?.message ?? 'This element can’t be removed.')
    for (const op of built.ops) {
      if (
        op.type === 'arrow.remove' &&
        ops.some((held) => held.type === 'arrow.remove' && held.id === op.id)
      ) {
        continue
      }
      ops.push(op)
    }
  }
  const gone = new Set(found.map((place) => place.node.id as string))
  // A prop's list left with one element holds it as its one value again, as it did before a
  // second went beside it.
  const lists = new Set<string>()
  for (const place of found) {
    if (place.seat.kind !== 'prop' || !place.seat.list || place.parent === null) continue
    const key = `${place.parent.id}:${place.seat.slot}`
    if (lists.has(key)) continue
    lists.add(key)
    const left = (siblings(place) ?? []).filter((item) => !gone.has(idOf(item) ?? ''))
    const [only] = left
    const id = idOf(only)
    if (left.length !== 1 || id === null) continue
    ops.push({
      type: 'element.move',
      screen: screen.id,
      id,
      parent: place.parent.id,
      slot: place.seat.slot,
      index: 0,
    })
  }
  return {
    ok: true,
    ops,
    label: `Remove ${namesOf(found, project)}`,
    selection: after(found[0]!, gone),
  }
}

/**
 * Puts a copy of each selected node, with fresh ids, right after it. A node that is a prop's one
 * value has no place beside it for a copy.
 */
export function duplicateSelection(
  project: Project,
  screen: Screen,
  ids: readonly string[],
  make: (kind: IdKind) => string = newId,
): Edit {
  const found = outermost(screen, ids)
  if (found.length === 0) return refused('Select an element to duplicate.')
  for (const place of found) {
    const reason = seatReason(place, 'duplicated')
    if (reason !== null) return refused(reason)
    if (siblings(place) === null) {
      return refused(
        `${nodeName(place.node, project)} is the one element its place holds, so a copy has nowhere to go.`,
      )
    }
  }
  // From the last to the first, so an earlier copy does not move a later one's index.
  const ops: Operation[] = []
  const copies: string[] = []
  for (const place of [...found].reverse()) {
    const { value } = freshIds(place.node, make)
    const seat = place.seat as Extract<Place['seat'], { kind: 'children' | 'prop' }>
    ops.push({
      type: 'element.insert',
      screen: screen.id,
      parent: place.parent!.id,
      ...(seat.kind === 'prop' ? { slot: seat.slot } : {}),
      index: seat.index + 1,
      node: value,
    })
    copies.unshift(value.id as string)
  }
  return { ok: true, ops, label: `Duplicate ${namesOf(found, project)}`, selection: copies }
}

/**
 * Moves one node a place up or down among its siblings, within the same parent and place.
 * Several selected nodes move only when they sit side by side under one parent.
 */
export function moveSelection(
  project: Project,
  screen: Screen,
  ids: readonly string[],
  direction: 'up' | 'down',
): Edit {
  const found = outermost(screen, ids)
  if (found.length === 0) return refused('Select an element to move.')
  for (const place of found) {
    const reason = seatReason(place, 'moved')
    if (reason !== null) return refused(reason)
  }
  const first = found[0]!
  const list = siblings(first)
  if (list === null)
    return refused(`${nodeName(first.node, project)} is the one element its place holds.`)
  const seat = first.seat as Extract<Place['seat'], { kind: 'children' | 'prop' }>
  const indexes = found.map((place) => (place.seat as typeof seat).index)
  const together =
    found.every(
      (place) => place.parent?.id === first.parent?.id && place.seat.kind === seat.kind,
    ) &&
    found.every(
      (place) => place.seat.kind !== 'prop' || place.seat.slot === (seat as { slot?: string }).slot,
    ) &&
    indexes.every((index, at) => index === indexes[0]! + at)
  if (!together) return refused('Move elements that sit side by side, one group at a time.')
  const low = indexes[0]!
  const high = indexes.at(-1)!
  if (direction === 'up' ? low === 0 : high === list.length - 1) {
    return refused(
      direction === 'up' ? 'It’s already first in its place.' : 'It’s already last in its place.',
    )
  }
  const order = direction === 'up' ? found : [...found].reverse()
  const ops: Operation[] = order.map((place) => {
    const at = (place.seat as typeof seat).index
    return {
      type: 'element.move',
      screen: screen.id,
      id: place.node.id as string,
      parent: first.parent!.id,
      ...(seat.kind === 'prop' ? { slot: seat.slot, list: true as const } : {}),
      index: direction === 'up' ? at - 1 : at + 1,
    }
  })
  return {
    ok: true,
    ops,
    label: `Move ${namesOf(found, project)} ${direction}`,
    selection: found.map((place) => place.node.id as string),
  }
}

/** Whether a value holds a node anywhere inside it. */
function holdsNode(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(holdsNode)
  if (typeof value !== 'object' || value === null) return false
  if (idOf(value) !== null) return true
  return Object.values(value).some(holdsNode)
}

/**
 * Takes one element out and leaves what it holds in its place, as Ungroup does in a drawing tool.
 * Only an element whose children are all elements can be ungrouped, and none of its props may hold
 * elements, because those would go with it. The screen's outermost element can be ungrouped when
 * it holds exactly one element, which becomes the outermost.
 */
export function ungroupSelection(project: Project, screen: Screen, ids: readonly string[]): Edit {
  const found = outermost(screen, ids)
  if (found.length !== 1 || ids.length !== 1) return refused('Select one element to ungroup.')
  const place = found[0]!
  if (place.seat.kind === 'nested') {
    return refused('This element is drawn from the screen’s data, so it can’t be ungrouped here.')
  }
  if ('$block' in place.node) return refused('A block is ungrouped in the block itself.')
  const element = place.node as ScreenElement
  const name = nodeName(element, project)
  const children = element.children ?? []
  if (children.length === 0) return refused(`${name} holds nothing to ungroup.`)
  if (children.some((child) => idOf(child) === null)) {
    return refused(`${name} holds words, so it can’t be ungrouped.`)
  }
  const held = Object.entries(element.props ?? {}).find(([, value]) => holdsNode(value))
  if (held !== undefined) {
    return refused(`${name} holds elements in ${held[0]} too, so it can’t be ungrouped.`)
  }
  const single = place.seat.kind === 'root' || (place.seat.kind === 'prop' && !place.seat.list)
  if (single && children.length !== 1) {
    return refused(`${name}’s place takes one element, and it holds several.`)
  }
  if (place.seat.kind === 'root' && '$block' in (children[0] as object)) {
    return refused('A block can’t be the screen’s outermost element.')
  }
  return {
    ok: true,
    ops: [{ type: 'element.unwrap', screen: screen.id, id: element.id }],
    label: `Ungroup ${name}`,
    selection: children.map((child) => idOf(child) as string),
  }
}

/** The element that holds the first selected node, for a step out to it, or `null` at the root. */
export function parentOfSelection(screen: Screen, ids: readonly string[]): string | null {
  const first = ids[0]
  if (first === undefined) return null
  return placesById(screen).get(first)?.parent?.id ?? null
}

/** The members that draw a line break in their text, where Shift and Enter starts a new line. */
const KEEPS_LINE_BREAKS = new Set(['CodeBlock', 'Markdown', 'StreamingText', 'LogView'])

/** Whether the text of an element of this member may hold a line break. */
export const multiline = (member: string) => KEEPS_LINE_BREAKS.has(member)

/** A text in a step's label: quoted, and cut short past a few words. */
export function quoted(text: string): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return `“${one.length > 32 ? `${one.slice(0, 31).trimEnd()}…` : one}”`
}

/**
 * The step that writes a text edited in place: the text child at its index, or the prop that
 * holds it. `null` when the text is as it was.
 */
export function textEdit(
  screen: Screen,
  element: ScreenElement,
  target: TextTarget,
  text: string,
): { ops: Operation[]; label: string } | null {
  if (text === target.text) return null
  if (target.kind === 'child') {
    return {
      ops: [
        {
          type: 'element.setText',
          screen: screen.id,
          id: element.id,
          index: target.index,
          text: text === '' ? null : text,
        },
      ],
      label: `${element.component}: text ${quoted(text)}`,
    }
  }
  return {
    ops: [
      {
        type: 'element.setProp',
        screen: screen.id,
        id: element.id,
        name: target.name,
        value: text,
      },
    ],
    label: `${element.component}: ${target.name} ${quoted(text)}`,
  }
}
