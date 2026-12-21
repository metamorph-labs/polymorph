import {
  isBlockAddress,
  nodesOf,
  type BlockReach,
  type OperationFault,
  type Project,
  type Screen,
} from '@polymorph/project'

import type { StudioView } from '../state/view-store'

/**
 * What the parts that make blocks, copies and one-offs read of the selection, and the words they
 * say to a designer. The selection holds lasting ids: screens (`scr_…`), elements and placements
 * (`n_…`), and the elements of a placed block by their address, `<placement>/<element>`.
 */

/** A screen's name as a designer reads it: `WelcomeView` is “Welcome view”. */
export function screenWords(screen: Pick<Screen, 'name'>): string {
  const words = screen.name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/\s+/)
    .filter(Boolean)
  return words
    .map((word, index) =>
      index === 0 || /^[A-Z0-9]+$/.test(word) ? word : word.charAt(0).toLowerCase() + word.slice(1),
    )
    .join(' ')
}

/** A list of names as a sentence reads them: “a”, “a and b”, “a, b and c”. */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] ?? ''}`
}

/** A count with its noun: “1 element”, “3 elements”. */
export const counted = (count: number, noun: string, plural = `${noun}s`): string =>
  `${count} ${count === 1 ? noun : plural}`

/** Where a block is drawn, in a designer's words. */
export function reachWords(reach: BlockReach): string {
  if (reach.count === 0) return 'Not placed on any screen yet'
  const times = reach.count === 1 ? 'once' : reach.count === 2 ? 'twice' : `${reach.count} times`
  if (reach.screens.length === 1) {
    return `Placed ${times}, on “${screenWords({ name: reach.screens[0]?.name ?? '' })}”`
  }
  const screens = reach.screens.length === 0 ? '' : ` on ${counted(reach.screens.length, 'screen')}`
  return `Placed ${times}${screens}`
}

/**
 * A fault the core gives, as a sentence for a designer: the code marks taken out, the first letter
 * a capital, and a full stop at the end.
 */
export function faultWords(faults: readonly OperationFault[]): string {
  const message = faults[0]?.message ?? 'Studio could not make that change'
  const plain = message.replaceAll('`', '').trim()
  const capital = plain.charAt(0).toUpperCase() + plain.slice(1)
  return /[.!?]$/.test(capital) ? capital : `${capital}.`
}

/** The screen the view shows: the one it names, else the project's first. */
export function shownScreen(project: Project, view: Pick<StudioView, 'screen'>): Screen | null {
  const id = view.screen ?? project.manifest.screens[0]
  return id === undefined ? null : (project.screens[id] ?? null)
}

/** Whether an id names a node of a screen's tree, or an element of a block placed on it. */
function holds(screen: Screen, id: string): boolean {
  const own = isBlockAddress(id) ? (id.split('/')[0] as string) : id
  return nodesOf(screen.root).some(({ node }) => node.id === own)
}

/**
 * The screen the selection is on, and the ids of the selection that are on it: the screen on show
 * when it holds the first selected node, else the first screen that does. A selection of no node
 * is on the screen on show, with no ids.
 */
export function selectionOnScreen(
  project: Project,
  view: Pick<StudioView, 'screen' | 'selection'>,
): { screen: Screen; ids: string[] } | null {
  const shown = shownScreen(project, view)
  const nodes = view.selection.filter((id) => id.startsWith('n_'))
  const first = nodes[0]
  if (first === undefined) return shown === null ? null : { screen: shown, ids: [] }
  const order = shown === null ? [] : [shown]
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined && screen !== shown) order.push(screen)
  }
  const screen = order.find((candidate) => holds(candidate, first))
  if (screen === undefined) return shown === null ? null : { screen: shown, ids: [] }
  return { screen, ids: nodes.filter((id) => holds(screen, id)) }
}

/** The placement an id names, with its screen: a placement itself, or the first part of an address. */
export function placementOf(
  project: Project,
  id: string,
): { screen: Screen; placement: string; block: string } | null {
  const placement = id.split('/')[0] as string
  for (const screenId of project.manifest.screens) {
    const screen = project.screens[screenId]
    if (screen === undefined) continue
    const found = nodesOf(screen.root).find(({ node }) => node.id === placement)
    if (found !== undefined && '$block' in found.node) {
      return { screen, placement, block: found.node.$block }
    }
  }
  return null
}
