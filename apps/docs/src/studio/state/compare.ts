import type { Changes, Comparison, Project } from '@polymorph/project'

import { screenTitle } from '../screen/names'

/**
 * What changed between a named version and the project now, as lines a person reads: the core's
 * `compare` gives the ids of what changed, and these lines name each part by its name.
 */

const quoted = (name: string) => `“${name}”`

const count = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`

/** One line per part added, removed or changed, each named from the project that holds it. */
function named(
  changes: Changes,
  kind: string,
  nameIn: (project: Project, id: string) => string | undefined,
  before: Project,
  after: Project,
  detail: (id: string) => string = () => '',
): string[] {
  const name = (project: Project, id: string) => quoted(nameIn(project, id) ?? id)
  return [
    ...changes.added.map((id) => `Added the ${kind} ${name(after, id)}`),
    ...changes.removed.map((id) => `Removed the ${kind} ${name(before, id)}`),
    ...changes.changed.map((id) => `Changed the ${kind} ${name(after, id)}${detail(id)}`),
  ]
}

/** One line for each kind of canvas part that changed, by how many. */
function counted(changes: Changes, one: string, many: string): string[] {
  const lines: string[] = []
  if (changes.added.length > 0) lines.push(`Added ${count(changes.added.length, one, many)}`)
  if (changes.removed.length > 0) lines.push(`Removed ${count(changes.removed.length, one, many)}`)
  if (changes.changed.length > 0) lines.push(`Changed ${count(changes.changed.length, one, many)}`)
  return lines
}

const PROJECT_FIELDS: Record<string, string> = {
  name: 'Renamed the project',
  main: 'Changed the main system or palette',
  screens: 'Reordered the screens',
  blocks: 'Reordered the blocks',
}

/** What changed from `before` to `after`, given the core's comparison of the two. */
export function describeComparison(
  comparison: Comparison,
  before: Project,
  after: Project,
): string[] {
  if (comparison.same) return []
  const elements = (trees: Comparison['screens']['elements']) => (id: string) => {
    const tree = trees[id]
    if (tree === undefined) return ''
    const n = tree.added.length + tree.removed.length + tree.changed.length + tree.moved.length
    return n === 0 ? '' : ` (${count(n, 'element', 'elements')})`
  }
  return [
    ...comparison.project.map((field) => PROJECT_FIELDS[field] ?? `Changed the project’s ${field}`),
    ...named(comparison.systems, 'system', (p, id) => p.systems[id]?.name, before, after),
    ...named(comparison.palettes, 'palette', (p, id) => p.palettes[id]?.name, before, after),
    ...named(
      comparison.screens,
      'screen',
      (p, id) => {
        const name = p.screens[id]?.name
        return name === undefined ? undefined : screenTitle(name)
      },
      before,
      after,
      elements(comparison.screens.elements),
    ),
    ...named(
      comparison.blocks,
      'block',
      (p, id) => p.blocks[id]?.name,
      before,
      after,
      elements(comparison.blocks.elements),
    ),
    ...named(comparison.assets, 'asset', (p, id) => p.assets[id]?.name, before, after),
    ...counted(comparison.canvas.frames, 'frame on the canvas', 'frames on the canvas'),
    ...counted(comparison.canvas.groups, 'group on the canvas', 'groups on the canvas'),
    ...counted(comparison.canvas.arrows, 'arrow on the canvas', 'arrows on the canvas'),
    ...counted(comparison.canvas.notes, 'note on the canvas', 'notes on the canvas'),
    ...counted(comparison.comments, 'comment thread', 'comment threads'),
  ]
}
