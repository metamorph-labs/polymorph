import type { Carried, DropSpot, Place, Project, ScreenElement } from '@polymorph/project'

import { nodeName, quoted } from '../screen/commands'
import { contentOf, propWords } from '../screen/layers'
import { itemsAt } from './stage'

/**
 * What Studio says of a drop: where a spot is, in a designer's words, and why a place refuses
 * what is carried.
 */

const isNode = (value: unknown): value is { id: string } =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { id?: unknown }).id === 'string' &&
  ('component' in value || '$block' in value)

/** A node as a person reads it: its member or block, and the text it shows. */
export function nodeWords(node: unknown, project: Project): string {
  if (!isNode(node)) return 'text'
  const name = nodeName(node as Place['node'], project)
  const content = 'component' in node ? contentOf(node as ScreenElement) : null
  return content === null ? name : `${name} ${quoted(content)}`
}

/** Where a list is: "in Card", or "in AppShell’s sidebar". */
function listWords(parent: ScreenElement, slot: string | undefined): string {
  return slot === undefined
    ? `in ${parent.component}`
    : `in ${parent.component}’s ${propWords(slot).toLowerCase()}`
}

/**
 * Where a spot is, in a sentence that starts with a capital: "In Card, after Heading “Total”".
 * The nodes in `moving` are left out of the neighbours named, since they leave where they are.
 */
export function spotWords(
  project: Project,
  places: ReadonlyMap<string, Place>,
  spot: DropSpot,
  moving: ReadonlySet<string> = new Set(),
): string {
  const parent = places.get(spot.parent)?.node as ScreenElement | undefined
  if (parent === undefined || !('component' in parent)) return 'Nowhere'
  const all = itemsAt(parent, spot.slot)
  const staying = (value: unknown): value is { id: string } =>
    isNode(value) && !moving.has(value.id)
  const where = listWords(parent, spot.slot)
  const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
  const before = all.slice(0, spot.index).findLast(staying)
  const after = all.slice(spot.index).find(staying)
  if (before === undefined && after === undefined) {
    return sentence(all.some(isNode) ? `${where}, on its own` : `${where}, which holds nothing yet`)
  }
  if (before === undefined) return sentence(`${where}, first, before ${nodeWords(after, project)}`)
  if (after === undefined) return sentence(`${where}, last, after ${nodeWords(before, project)}`)
  return sentence(`${where}, after ${nodeWords(before, project)}`)
}

/** The nodes a carry moves, by id; none for something new. */
export const movingIds = (carried: Carried): ReadonlySet<string> =>
  carried.kind === 'move' ? new Set(carried.ids) : new Set()

/**
 * A refusal from the check in a designer's words: the fault and the first clause of its reason,
 * without code marks or the file it cites, as a sentence. "a Card inside a Card — cards do not
 * nest (`card.md`): group inside…" reads "A Card inside a Card: cards do not nest."
 */
export function refusalWords(reason: string): string {
  const plain = reason
    .replace(/\s*\(`[^`]*\.md`\)/g, '')
    .replace(/`/g, '')
    .trim()
  const [head = plain, rest] = plain.split(' — ')
  const clause = rest?.split(/[:;]/)[0]?.trim()
  const said = clause === undefined || clause.length > 60 ? head : `${head}: ${clause}`
  const sentence = said.charAt(0).toUpperCase() + said.slice(1)
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`
}

/** What is carried, in words: "Button", "the block “Promo card”", "3 elements". */
export function carriedWords(project: Project, nodes: readonly Place['node'][]): string {
  if (nodes.length === 1) {
    const node = nodes[0] as Place['node']
    if ('$block' in node) return `the block “${project.blocks[node.$block]?.name ?? 'Block'}”`
    return (node as ScreenElement).component
  }
  return `${String(nodes.length)} elements`
}
