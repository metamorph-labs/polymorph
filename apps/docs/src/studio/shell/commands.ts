import { BLOCK_KEYS } from '../blocks/commands'
import { canSaveAsBlock } from '../blocks/SaveBlockDialog'
import { COMMENT_KEYS } from '../comments/commands'
import { currentTarget } from '../comments/target'
import { HANDOFF_KEYS } from '../handoff/command'
import { CLIPBOARD_KEYS } from '../clipboard/commands'
import { CARRY_KEYS } from '../drag/pickup'
import { shownScreen } from '../screen/layers'
import { runSelectionCommand, selectionCommandFor } from '../screen/keys'
import { VIEW_KEYS } from '../views/commands'
import { pressedAny, type KeyUse, type Keys } from './keys'
import type { StudioSlotProps } from './slots'

/**
 * The keys the page takes while a project is open, beside undo, redo and save (`keys.ts`). The
 * page asks each command in this list in turn, for a key pressed anywhere but a dialog, and the
 * first that takes the key ends the search. A key a part of the page already took
 * (`defaultPrevented`), such as the layers', reaches none of them.
 *
 * A part of Studio with keys of its own adds a command to `PAGE_COMMANDS` through `described`,
 * which names what each of its keys does. The Keys dialog and the command search read those
 * names, and the page passes a command only the keys it names, so no key works that the Keys
 * dialog does not list.
 */
export interface KeyCommand {
  /** A name for the command, unique in the list. */
  id: string
  /**
   * Does what `keys` ask, with focus on `target`. Returns whether it took the key; a key no
   * command takes keeps its own meaning.
   */
  run: (keys: Keys, target: EventTarget | null, slot: StudioSlotProps) => boolean
  /** What each of its keys does (`described`). */
  uses?: readonly KeyUse[]
}

/** A command with what each of its keys does, as the page's lists hold it. */
export interface DescribedCommand extends KeyCommand {
  uses: readonly KeyUse[]
}

/**
 * `command`, with what its keys do. The command is asked only for a key one of `uses` names, so
 * the uses are the whole of what it answers to.
 */
export function described(command: KeyCommand, uses: readonly KeyUse[]): DescribedCommand {
  return {
    id: command.id,
    uses,
    run: (keys, target, slot) => pressedAny(keys, uses) && command.run(keys, target, slot),
  }
}

/** Remove, duplicate, move, select what holds the selection, edit its text (`screen/keys.ts`). */
export const SELECTION_KEYS: KeyCommand = {
  id: 'selection',
  run(keys, target, slot) {
    const command = selectionCommandFor(keys, target)
    if (command === null) return false
    // Enter keeps its own meaning on a control, and only edits text with focus nowhere else.
    if (command === 'edit' && target instanceof HTMLElement && target !== document.body)
      return false
    // Escape and the arrows keep theirs inside a control that has them.
    const own =
      target instanceof Element &&
      target.closest('[role="listbox"], [role="menu"], [role="slider"], [role="grid"]') !== null
    if (own) return false
    return runSelectionCommand(command, slot)
  },
}

/** Whether the Screen area is on show with a screen in it. */
const onScreen = (slot: StudioSlotProps) =>
  slot.view.area === 'screens' && shownScreen(slot.project, slot.view) !== null

/** Whether something is selected on the screen on show. */
const selected = (slot: StudioSlotProps) => onScreen(slot) && slot.view.selection.length > 0

/** Whether something is selected on the screen on show, and this tab may change it. */
const changeable = (slot: StudioSlotProps) => selected(slot) && slot.writable

/** What the selection's keys do on a screen. */
export const SELECTION_USES: readonly KeyUse[] = [
  {
    id: 'remove',
    label: 'Remove what is selected',
    keys: [{ key: 'Delete' }, { key: 'Backspace' }],
    place: 'screen',
    words: ['delete', 'erase'],
    offer: changeable,
  },
  {
    id: 'duplicate',
    label: 'Duplicate what is selected',
    keys: [{ key: 'd', mod: true }],
    place: 'screen',
    words: ['copy', 'clone', 'repeat'],
    offer: changeable,
  },
  {
    id: 'ungroup',
    label: 'Ungroup it, keeping what it holds in its place',
    keys: [{ key: 'g', mod: true, shift: true }],
    place: 'screen',
    words: ['unwrap', 'take out', 'remove container', 'flatten'],
    offer: (slot) => changeable(slot) && slot.view.selection.length === 1,
  },
  {
    id: 'move-up',
    label: 'Move it up among what is beside it',
    keys: [{ key: 'ArrowUp', alt: true }],
    place: 'screen',
    words: ['order', 'earlier', 'before', 'reorder'],
    offer: changeable,
  },
  {
    id: 'move-down',
    label: 'Move it down among what is beside it',
    keys: [{ key: 'ArrowDown', alt: true }],
    place: 'screen',
    words: ['order', 'later', 'after', 'reorder'],
    offer: changeable,
  },
  {
    id: 'parent',
    label: 'Select what holds it',
    keys: [{ key: 'Escape' }],
    place: 'screen',
    words: ['parent', 'container', 'up'],
    offer: selected,
  },
  {
    id: 'edit-text',
    label: 'Edit its text where it is',
    keys: [{ key: 'Enter' }],
    place: 'screen',
    words: ['type', 'write', 'words', 'rename', 'copy'],
    offer: (slot) => changeable(slot) && slot.view.selection.length === 1,
  },
]

/** Space picks up the selection, to move it by keys (`drag/pickup.ts`). */
export const CARRY_USES: readonly KeyUse[] = [
  {
    id: 'pick-up',
    label: 'Pick it up, to move it by keys',
    keys: [{ key: ' ' }],
    place: 'screen',
    words: ['move', 'drag', 'reorder', 'place'],
    offer: changeable,
  },
]

/** Copy, cut and paste (`clipboard/commands.ts`). */
export const CLIPBOARD_USES: readonly KeyUse[] = [
  {
    id: 'copy',
    label: 'Copy what is selected',
    keys: [{ key: 'c', mod: true }],
    place: 'screen',
    words: ['clipboard'],
    offer: selected,
  },
  {
    id: 'cut',
    label: 'Cut what is selected',
    keys: [{ key: 'x', mod: true }],
    place: 'screen',
    words: ['clipboard', 'move'],
    offer: changeable,
  },
  {
    id: 'paste',
    label: 'Paste after what is selected',
    keys: [{ key: 'v', mod: true }],
    place: 'screen',
    words: ['clipboard', 'insert'],
    offer: (slot) => onScreen(slot) && slot.writable,
  },
]

/** Save as block (`blocks/commands.ts`), which asks in the inspector's Block section. */
export const BLOCK_USES: readonly KeyUse[] = [
  {
    id: 'save-block',
    label: 'Save what is selected as a block',
    keys: [{ key: 'k', mod: true, alt: true }],
    place: 'screen',
    words: ['component', 'reuse', 'symbol', 'make'],
    offer: (slot) => changeable(slot) && canSaveAsBlock(slot.project, slot.view),
  },
]

/** C comments on what is selected (`comments/commands.ts`). */
export const COMMENT_USES: readonly KeyUse[] = [
  {
    id: 'comment',
    label: 'Comment on what is selected',
    keys: [{ key: 'c' }],
    place: 'screen',
    words: ['feedback', 'note', 'review', 'thread'],
    offer: (slot) =>
      slot.view.area === 'screens' &&
      slot.writable &&
      currentTarget(slot.project, slot.view) !== null,
  },
]

/**
 * Shift with D opens or closes the Handoff panel (`handoff/command.ts`), from the canvas and from a
 * screen. The bar's Handoff command does the same, so the search offers that one with this key.
 */
export const HANDOFF_USES: readonly KeyUse[] = [
  {
    id: 'handoff',
    label: 'Open or close the handoff',
    keys: [{ key: 'd', shift: true }],
    place: 'anywhere',
    words: ['code', 'developer', 'dev mode', 'export'],
  },
]

/**
 * Shift with V and Shift with L step through the views of colour vision and of language
 * (`views/commands.ts`), on the canvas and on a screen. `VIEW_COMMANDS` there names the same keys
 * in words, which a law holds to these.
 */
export const VIEW_USES: readonly KeyUse[] = [
  {
    id: 'view-vision',
    label: 'Show the screens with the next colour vision, and after the last as they are',
    keys: [{ key: 'v', shift: true }],
    place: 'anywhere',
    words: ['views', 'colour blind', 'color', 'protanopia', 'deuteranopia', 'tritanopia'],
  },
  {
    id: 'view-language',
    label: 'Show the screens in longer text, then in Thai, then as written',
    keys: [{ key: 'l', shift: true }],
    place: 'anywhere',
    words: ['views', 'translation', 'localisation', 'localization', 'long words'],
  },
]

export const PAGE_COMMANDS: readonly DescribedCommand[] = [
  described(SELECTION_KEYS, SELECTION_USES),
  described(CARRY_KEYS, CARRY_USES),
  ...CLIPBOARD_KEYS.map((command) => described(command, CLIPBOARD_USES)),
  ...BLOCK_KEYS.map((command) => described(command, BLOCK_USES)),
  described(COMMENT_KEYS, COMMENT_USES),
  described(HANDOFF_KEYS, HANDOFF_USES),
  described(VIEW_KEYS, VIEW_USES),
]
