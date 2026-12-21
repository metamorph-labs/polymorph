import { CANVAS_OWN_KEYS } from '../canvas/commands'
import { chordText, keysOf, type Chord, type KeyPlace, type KeyUse } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import type { StudioArea } from '../state/view-store'
import type { BarSection } from './bar'
import { COMMAND_LISTS, everyUse, placeTitle, type CommandList } from './catalogue'
import { matchesQuery } from './words'

/**
 * What the command search offers, and in what order: the bar's commands, the keys of the page's
 * lists that it can press for the person, and the lists of commands with no key of their own
 * (`COMMAND_SOURCES` in `sources.ts`). Each is found by its words, and shows its key where it has
 * one.
 */

/** One command the search offers. */
export interface StudioCommand {
  /**
   * A name for the command, unique among those offered: a key's command is named `key:` with its
   * place and its use's id, and every other by its source.
   */
  id: string
  /** What it does, in a designer's words. */
  label: string
  /** The group it is listed under. */
  group: string
  /** Other words a designer may look for it by. */
  words?: readonly string[]
  /** Its key, as a menu writes it. */
  hint?: string
  /** Whether it can be run now: it needs something selected, or another area on show. */
  disabled?: boolean
  run: () => void
}

/**
 * A list of commands with no key of their own, for the project and view on show: a frame's
 * actions, the inspector's, the preview's switches. Another part of Studio adds one to
 * `COMMAND_SOURCES`.
 */
export type CommandSource = (slot: StudioSlotProps) => readonly StudioCommand[]

/** The groups, by name, as the search lists them. */
export const GROUPS = {
  frame: 'Selected frame',
  canvas: placeTitle('canvas'),
  screen: placeTitle('screen'),
  show: 'Show',
  views: 'Views',
  share: 'Review and hand off',
  history: 'History',
  project: 'Project',
  screens: 'Screens',
  help: 'Help',
} as const

/** The groups of the area on show, listed first, and those of the others, listed last. */
const AREA_GROUPS: Record<StudioArea, readonly string[]> = {
  canvas: [GROUPS.frame, GROUPS.canvas],
  screens: [GROUPS.screen],
  sheet: [],
}

/** The groups that belong to no area, in the order they are listed. */
const COMMON_GROUPS: readonly string[] = [
  GROUPS.show,
  GROUPS.views,
  GROUPS.share,
  GROUPS.history,
  GROUPS.project,
  GROUPS.screens,
  GROUPS.help,
]

/** The group a key's place is listed under. */
const groupOf = (place: KeyPlace): string => placeTitle(place)

/** The first key of `uses` whose id is `id`, as a menu writes it. */
export function hintFor(id: string, uses: readonly KeyUse[] = everyUse()): string | undefined {
  const chord = uses.find((use) => use.id === id)?.keys[0]
  return chord === undefined ? undefined : chordText(chord)
}

/** The bar's commands, each with the key of the use that has its id. */
export function barCommands(sections: readonly BarSection[]): StudioCommand[] {
  const uses = everyUse()
  return sections.flatMap((section) =>
    section.commands.map((command) => {
      const hint = hintFor(command.id, uses)
      return {
        id: command.id,
        label: command.label,
        group: section.group,
        ...(command.words === undefined ? {} : { words: command.words }),
        ...(hint === undefined ? {} : { hint }),
        ...(command.disabled === true ? { disabled: true } : {}),
        run: command.onSelect,
      }
    }),
  )
}

/**
 * The keys of the page's lists that the search can press for the person (`KeyUse.offer`), each
 * once: a use two lists share, such as C, from the list of the area on show. The search presses
 * the key through its own command, which decides as it does for the key.
 */
export function keyCommands(
  slot: StudioSlotProps,
  lists: readonly CommandList[] = COMMAND_LISTS,
): StudioCommand[] {
  const here = slot.view.area === 'canvas' ? 'canvas' : 'screens'
  const ordered = [...lists].sort(
    (one, other) => Number(other.area === here) - Number(one.area === here),
  )
  const seen = new Set<string>()
  const offered: StudioCommand[] = []
  for (const list of ordered) {
    for (const command of list.commands) {
      for (const use of command.uses) {
        if (use.offer === undefined || seen.has(use.id)) continue
        seen.add(use.id)
        const chord = use.keys[0] as Chord
        offered.push({
          id: `key:${use.place}:${use.id}`,
          label: use.label,
          group: groupOf(use.place),
          ...(use.words === undefined ? {} : { words: use.words }),
          hint: chordText(chord),
          ...(use.offer(slot) ? {} : { disabled: true }),
          run: () => {
            command.run(keysOf(chord), null, slot)
          },
        })
      }
    }
  }
  return offered
}

/** The canvas, where focus goes for its own keys. */
const canvasElement = () => document.querySelector<HTMLElement>('[aria-roledescription="canvas"]')

/**
 * Presses `chord` on the canvas, as a person does with focus on it: the canvas's own keys
 * (`CANVAS_OWN_KEYS`) are taken there.
 */
export function pressOnCanvas(chord: Chord): void {
  const canvas = canvasElement()
  if (canvas === null) return
  canvas.focus({ preventScroll: true })
  canvas.dispatchEvent(new KeyboardEvent('keydown', { ...keysOf(chord), bubbles: true }))
}

/** The canvas's own keys that move the view, which the search presses on the canvas. */
const VIEW_KEYS = new Set([
  'canvas-fit',
  'canvas-fit-selection',
  'canvas-zoom-in',
  'canvas-zoom-out',
  'canvas-zoom-actual',
])

/** The canvas's view keys as commands, while the canvas is on show. */
export function canvasViewCommands(slot: StudioSlotProps): StudioCommand[] {
  const shown = slot.view.area === 'canvas'
  return CANVAS_OWN_KEYS.filter((use) => VIEW_KEYS.has(use.id)).map((use) => {
    const chord = use.keys[0] as Chord
    const needsSelection = use.id === 'canvas-fit-selection'
    const enabled = shown && (!needsSelection || slot.view.canvasSelection.length > 0)
    return {
      id: `key:${use.place}:${use.id}`,
      label: use.label,
      group: GROUPS.canvas,
      ...(use.words === undefined ? {} : { words: use.words }),
      hint: chordText(chord),
      ...(enabled ? {} : { disabled: true }),
      run: () => pressOnCanvas(chord),
    }
  })
}

/**
 * The commands to show for `query`, in the order the search lists them: the groups of the area
 * on show first, then the groups every area shares, then the groups of the other areas. While
 * nothing is typed, only what can be run now is listed; once a person types, every command whose
 * words match is listed, and one that needs something else first is listed but cannot be chosen.
 * The commands of another area are listed only once a person types.
 */
export function shownCommands(
  commands: readonly StudioCommand[],
  query: string,
  area: StudioArea | null,
): StudioCommand[] {
  const typed = /[\p{L}\p{N}]/u.test(query)
  const here = area === null ? [] : AREA_GROUPS[area]
  const elsewhere = Object.values(AREA_GROUPS)
    .flat()
    .filter((group) => !here.includes(group))
  // A group no list here names, such as one another part of Studio adds, follows the area's own,
  // in the order its commands come.
  const known = [...here, ...COMMON_GROUPS, ...elsewhere]
  const added = [...new Set(commands.map((command) => command.group))].filter(
    (group) => !known.includes(group),
  )
  const order = [...here, ...added, ...COMMON_GROUPS, ...elsewhere]
  const rank = (group: string) => order.indexOf(group)
  return commands
    .filter((command) => typed || command.disabled !== true)
    .filter((command) => typed || !elsewhere.includes(command.group))
    .map((command) =>
      elsewhere.includes(command.group) ? { ...command, disabled: true } : command,
    )
    .filter((command) =>
      matchesQuery(query, [command.label, command.group, ...(command.words ?? [])]),
    )
    .map((command, index) => ({ command, index }))
    .sort(
      (one, other) =>
        rank(one.command.group) - rank(other.command.group) || one.index - other.index,
    )
    .map(({ command }) => command)
}
