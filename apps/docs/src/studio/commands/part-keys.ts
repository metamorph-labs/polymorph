import type { KeyUse } from '../shell/keys'

/**
 * The keys a part of Studio takes while focus is in it, beside the page's lists
 * (`shell/commands.ts`, `canvas/commands.ts`): the layers, something picked up to move by keys,
 * text edited where a screen draws it, a note, a comment being written, Play and a panel's edge.
 * Each part's own handler takes them, in the file each list names, so a change to a part's keys
 * is a change to its list here too. The Keys dialog lists them; the command search offers none,
 * since each acts where focus is.
 */

/** The layers' tree (`harness/studio/LayerTree.tsx`, with `screen/ScreenLayers.tsx`). */
export const LAYER_KEYS: readonly KeyUse[] = [
  {
    id: 'layers-step',
    label: 'Select the row above or below',
    keys: [{ key: 'up-down' }],
    place: 'layers',
  },
  {
    id: 'layers-more',
    label: 'Extend the selection',
    keys: [{ key: 'up-down', shift: true }],
    place: 'layers',
    words: ['extend', 'several'],
  },
  {
    id: 'layers-look',
    label: 'Move without selecting',
    keys: [{ key: 'up-down', mod: true }],
    place: 'layers',
  },
  {
    id: 'layers-select',
    label: 'Select, or pick up to move',
    keys: [{ key: ' ' }],
    place: 'layers',
  },
  {
    id: 'layers-add',
    label: 'Add to or remove from the selection',
    keys: [{ key: ' ', mod: true }],
    place: 'layers',
  },
  {
    id: 'layers-ends',
    label: 'First or last row',
    keys: [{ key: 'Home' }, { key: 'End' }],
    place: 'layers',
  },
  {
    id: 'layers-open',
    label: 'Open or close a row',
    keys: [{ key: 'left-right' }],
    place: 'layers',
    words: ['expand', 'collapse', 'children', 'parent'],
  },
  {
    id: 'layers-find',
    label: 'Jump to a row by typing its name',
    keys: [{ key: 'letters' }],
    place: 'layers',
    words: ['type', 'jump', 'search'],
  },
  {
    id: 'layers-edit',
    label: 'Edit text',
    keys: [{ key: 'Enter' }],
    place: 'layers',
    words: ['type', 'write'],
  },
]

/** Something picked up to move by keys (`drag/keys.ts`). */
export const MOVING_KEYS: readonly KeyUse[] = [
  {
    id: 'moving-step',
    label: 'Choose where it goes',
    keys: [{ key: 'arrows' }],
    place: 'moving',
  },
  {
    id: 'moving-ends',
    label: 'First or last place',
    keys: [{ key: 'Home' }, { key: 'End' }],
    place: 'moving',
  },
  {
    id: 'moving-drop',
    label: 'Drop it',
    keys: [{ key: 'Enter' }, { key: ' ' }],
    place: 'moving',
    words: ['drop', 'place'],
  },
  {
    id: 'moving-cancel',
    label: 'Cancel',
    keys: [{ key: 'Escape' }, { key: 'Tab' }],
    place: 'moving',
    words: ['cancel'],
  },
]

/** Text edited where a screen draws it (`src/screen/`, the frame's own edit). */
export const TEXT_KEYS: readonly KeyUse[] = [
  {
    id: 'text-keep',
    label: 'Save',
    keys: [{ key: 'Enter' }],
    place: 'text',
    words: ['done', 'finish'],
  },
  {
    id: 'text-line',
    label: 'New line',
    keys: [{ key: 'Enter', shift: true }],
    place: 'text',
  },
  {
    id: 'text-back',
    label: 'Cancel',
    keys: [{ key: 'Escape' }],
    place: 'text',
    words: ['cancel'],
  },
]

/** A note or a label on the canvas, with focus on it (`notes/NotesLayer.tsx`). */
export const NOTE_KEYS: readonly KeyUse[] = [
  { id: 'note-move', label: 'Move', keys: [{ key: 'arrows' }], place: 'note' },
  {
    id: 'note-move-far',
    label: 'Move further',
    keys: [{ key: 'arrows', shift: true }],
    place: 'note',
  },
  {
    id: 'note-width',
    label: 'Change the width',
    keys: [
      { key: 'left-right', alt: true },
      { key: 'left-right', alt: true, shift: true },
    ],
    place: 'note',
    words: ['wider', 'narrower', 'size'],
  },
  {
    id: 'note-edit',
    label: 'Edit text',
    keys: [{ key: 'Enter' }, { key: 'F2' }],
    place: 'note',
    words: ['type', 'write'],
  },
  { id: 'note-select', label: 'Select', keys: [{ key: ' ' }], place: 'note' },
  {
    id: 'note-select-more',
    label: 'Add to or remove from the selection',
    keys: [{ key: ' ', shift: true }],
    place: 'note',
  },
  {
    id: 'note-duplicate',
    label: 'Duplicate',
    keys: [{ key: 'd', mod: true }],
    place: 'note',
    words: ['copy'],
  },
  {
    id: 'note-delete',
    label: 'Delete',
    keys: [{ key: 'Delete' }, { key: 'Backspace' }],
    place: 'note',
    words: ['remove'],
  },
  {
    id: 'note-clear',
    label: 'Deselect',
    keys: [{ key: 'Escape' }],
    place: 'note',
    words: ['deselect'],
  },
]

/** A comment being written (`comments/CommentsPanel.tsx`). */
export const COMMENT_KEYS: readonly KeyUse[] = [
  {
    id: 'comment-send',
    label: 'Send',
    keys: [{ key: 'Enter', mod: true }],
    place: 'comment',
    words: ['post', 'reply'],
  },
]

/**
 * Play (`flows/PrototypePlayer.tsx`, and the surface's Escape in
 * `harness/studio/PlayerSurface.tsx`).
 */
export const PLAY_KEYS: readonly KeyUse[] = [
  {
    id: 'play-back',
    label: 'Back',
    keys: [{ key: 'Backspace' }],
    place: 'play',
    words: ['previous'],
  },
  {
    id: 'play-restart',
    label: 'Restart',
    keys: [{ key: 'r' }],
    place: 'play',
    words: ['restart', 'beginning'],
  },
  {
    id: 'play-hints',
    label: 'Show clickable areas',
    keys: [{ key: 'h' }],
    place: 'play',
    words: ['hotspots', 'hints', 'links'],
  },
  {
    id: 'play-close',
    label: 'Close',
    keys: [{ key: 'Escape' }],
    place: 'play',
    words: ['exit', 'stop', 'end'],
  },
]

/** A panel's edge, with focus on it (`harness/studio/OverlayPanel.tsx`). */
export const PANEL_KEYS: readonly KeyUse[] = [
  {
    id: 'panel-width',
    label: 'Resize the panel',
    keys: [{ key: 'left-right' }],
    place: 'panel',
    words: ['resize', 'size'],
  },
  {
    id: 'panel-width-far',
    label: 'Resize in larger steps',
    keys: [{ key: 'left-right', shift: true }],
    place: 'panel',
    words: ['resize', 'size'],
  },
  {
    id: 'panel-ends',
    label: 'Smallest or largest width',
    keys: [{ key: 'Home' }, { key: 'End' }],
    place: 'panel',
    words: ['resize', 'size'],
  },
  {
    id: 'panel-fold',
    label: 'Collapse the panel',
    keys: [{ key: 'Enter' }],
    place: 'panel',
    words: ['collapse', 'hide'],
  },
]

export const PART_KEYS: readonly KeyUse[] = [
  ...LAYER_KEYS,
  ...MOVING_KEYS,
  ...TEXT_KEYS,
  ...NOTE_KEYS,
  ...COMMENT_KEYS,
  ...PLAY_KEYS,
  ...PANEL_KEYS,
]
