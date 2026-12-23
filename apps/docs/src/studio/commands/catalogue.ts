import { CANVAS_COMMANDS, CANVAS_OWN_KEYS } from '../canvas/commands'
import { PAGE_COMMANDS, type DescribedCommand } from '../shell/commands'
import { chordsWords, chordText, PROJECT_KEYS, type KeyPlace, type KeyUse } from '../shell/keys'
import { PART_KEYS } from './part-keys'
import { matchesQuery } from './words'

/**
 * Every key Studio answers to, in one catalogue the Keys dialog, the command search and the keys
 * table of `docs/studio-internals.md` all read: the project's keys (`shell/keys.ts`), the command search's
 * own, the page's lists (`shell/commands.ts` on a screen, `canvas/commands.ts` on the canvas), the
 * canvas's keys while it has focus, and each part's keys (`part-keys.ts`). A part that adds keys
 * adds them to one of those lists, and they reach all three.
 */

/** Command or Control with K opens the command search; `?` opens the Keys dialog. */
export const SEARCH_USES = {
  find: {
    id: 'find',
    label: 'Search commands',
    keys: [{ key: 'k', mod: true }],
    place: 'anywhere',
    words: ['search', 'actions', 'palette', 'commands'],
  },
  keys: {
    id: 'keys',
    label: 'Keyboard shortcuts',
    keys: [{ key: '?', shift: 'either' }],
    place: 'anywhere',
    words: ['keyboard', 'shortcuts', 'hotkeys', 'help'],
  },
} as const satisfies Record<string, KeyUse>

/** The places keys work, in the order the Keys dialog lists them, with its heading for each. */
export const KEY_PLACES: readonly { place: KeyPlace; title: string }[] = [
  { place: 'anywhere', title: 'Anywhere' },
  { place: 'canvas', title: 'On the canvas' },
  { place: 'note', title: 'On a note' },
  { place: 'screen', title: 'On a screen' },
  { place: 'layers', title: 'In the layers' },
  { place: 'moving', title: 'Moving with the keyboard' },
  { place: 'text', title: 'Editing text' },
  { place: 'comment', title: 'Writing a comment' },
  { place: 'play', title: 'In Play' },
  { place: 'panel', title: 'On a panel’s edge' },
]

/** The title of `place`. */
export const placeTitle = (place: KeyPlace): string =>
  KEY_PLACES.find((each) => each.place === place)?.title ?? place

/**
 * The page's command lists, with the area each runs in: the canvas's while the canvas is on show,
 * and the page's in the Screen area and on the system sheet.
 */
export interface CommandList {
  area: 'canvas' | 'screens'
  commands: readonly DescribedCommand[]
}

export const COMMAND_LISTS: readonly CommandList[] = [
  { area: 'screens', commands: PAGE_COMMANDS },
  { area: 'canvas', commands: CANVAS_COMMANDS },
]

/** Every use, in the order of the lists, each once: a use two lists share is listed once. */
export function everyUse(lists: readonly CommandList[] = COMMAND_LISTS): readonly KeyUse[] {
  const uses = [
    ...Object.values(PROJECT_KEYS),
    ...Object.values(SEARCH_USES),
    // The canvas's own keys, which move among the frames, before its commands.
    ...CANVAS_OWN_KEYS,
    ...lists.flatMap((list) => list.commands.flatMap((command) => command.uses)),
    ...PART_KEYS,
  ]
  const seen = new Set<string>()
  return uses.filter((use) => {
    const key = `${use.place} ${use.id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** The keys of one place, as the Keys dialog lists them. */
export interface KeyGroup {
  place: KeyPlace
  title: string
  uses: readonly KeyUse[]
}

/** Every use, by place, in the order of `KEY_PLACES`. Places with no use are left out. */
export function keyGroups(uses: readonly KeyUse[] = everyUse()): KeyGroup[] {
  return KEY_PLACES.flatMap(({ place, title }) => {
    const here = uses.filter((use) => use.place === place)
    return here.length === 0 ? [] : [{ place, title, uses: here }]
  })
}

/**
 * Whether `use` matches what a person typed: by what it does, the words it may be looked for by,
 * where it works and its keys, as a Mac writes them or as other computers do.
 */
export function useMatches(use: KeyUse, query: string): boolean {
  return matchesQuery(query, [
    use.label,
    ...(use.words ?? []),
    placeTitle(use.place),
    chordsWords(use.keys),
    ...use.keys.map((chord) => chordText(chord, true)),
    ...use.keys.map((chord) => chordText(chord, false)),
  ])
}

/** The groups narrowed to the uses that match `query`; every group while it is empty. */
export function keysFor(query: string, groups: readonly KeyGroup[] = keyGroups()): KeyGroup[] {
  return groups.flatMap((group) => {
    const uses = group.uses.filter((use) => useMatches(use, query))
    return uses.length === 0 ? [] : [{ ...group, uses }]
  })
}

/**
 * The keys table of `docs/studio-internals.md` for one place, as Markdown, which a law holds the guide to:
 * the keys in words that hold on every computer, and what they do.
 */
export function keysTable(group: KeyGroup): string {
  const rows = group.uses.map((use) => `| ${chordsWords(use.keys)} | ${use.label} |`)
  return ['| Key | What it does |', '| --- | --- |', ...rows].join('\n')
}
