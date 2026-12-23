import type { StudioSlotProps } from './slots'

/**
 * Studio's keys: how a key is written down once (`Chord`), how a pressed key is matched against
 * it, how it is drawn on a keycap and said in words, and the keys for the whole project.
 *
 * Command or Control with Z undoes, with Shift and Z, or Y, redoes, and with S saves. In a text
 * field, Z and Y are the field's own, so a person undoes their typing there as in any field; S
 * saves from anywhere, and the browser's own save of the page never opens.
 *
 * Every key the page takes is written as a `KeyUse` in a list the Keys dialog and the command
 * search both read (`shell/commands.ts`, `canvas/commands.ts`, `commands/part-keys.ts`), so the
 * keys a person reads about are the keys the page answers to.
 */

export type ProjectCommand = 'undo' | 'redo' | 'save'

/** The keys an event carries, as `KeyboardEvent` names them. */
export interface Keys {
  key: string
  /** The physical key, where the event gives it: `KeyK`, `Digit1`. */
  code?: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

/**
 * One way to press a key: the key, and the modifiers held with it. A modifier the chord does not
 * name must not be held, so Command with D and Command with Shift and D are two chords.
 */
export interface Chord {
  /**
   * The key: a letter or a digit in lower case (`k`, `1`), a key as `KeyboardEvent.key` names it
   * (`Delete`, `Enter`, `Escape`, `ArrowUp`, `' '` for Space, `F2`), a symbol (`?`, `+`), or a
   * set of keys: `arrows` (any arrow), `up-down`, `left-right` and `letters` (any letter).
   */
  key: string
  /** Command on a Mac and Control elsewhere. Either is taken on every computer. */
  mod?: boolean
  /** Option on a Mac, Alt elsewhere. */
  alt?: boolean
  /**
   * Whether Shift is held. `either` takes the key with or without it, for a symbol some
   * keyboard layouts type with Shift (`?`, `+`).
   */
  shift?: boolean | 'either'
}

/** Where a key works, which the Keys dialog lists its keys under. */
export type KeyPlace =
  | 'anywhere'
  | 'screen'
  | 'layers'
  | 'moving'
  | 'text'
  | 'canvas'
  | 'note'
  | 'comment'
  | 'play'
  | 'panel'

/** What a key does: one row of the Keys dialog, and a command the search can offer. */
export interface KeyUse {
  /**
   * A name for the use. A command of the bar with the same id shows these keys, and two uses with
   * one id do the same thing in two places.
   */
  id: string
  /** What the keys do, in a designer's words: "Duplicate what is selected". */
  label: string
  /** The keys, any one of which does it. */
  keys: readonly Chord[]
  /** Where the keys work. */
  place: KeyPlace
  /** Other words a designer may look for it by. */
  words?: readonly string[]
  /**
   * Whether the command search may press the first of these keys for the person now. A use
   * without it is listed in the Keys dialog and not offered by the search, as for a key that only
   * means something with focus in one part, such as the arrows between frames.
   */
  offer?: (slot: StudioSlotProps) => boolean
}

/** The keys a set of keys stands for. */
const KEY_SETS: Record<string, readonly string[]> = {
  arrows: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  'up-down': ['ArrowUp', 'ArrowDown'],
  'left-right': ['ArrowLeft', 'ArrowRight'],
  letters: [...'abcdefghijklmnopqrstuvwxyz'],
}

const LETTER = /^[a-z]$/
const DIGIT = /^[0-9]$/

/**
 * Whether `keys` press `name`. A letter or a digit is matched by the character it types, so a
 * person on another layout, such as AZERTY or Dvorak, presses the key that types it. When the key
 * types no letter or digit, it is matched by its physical key instead: Option on a Mac changes
 * the character a letter types (Option with K types ˚), Shift changes the character a digit
 * types (Shift with 1 types !), and a layout of another alphabet types other letters.
 */
function sameKey(keys: Keys, name: string): boolean {
  if (LETTER.test(name)) {
    const typed = keys.key.toLowerCase()
    return LETTER.test(typed) ? typed === name : keys.code === `Key${name.toUpperCase()}`
  }
  if (DIGIT.test(name)) {
    return DIGIT.test(keys.key) ? keys.key === name : keys.code === `Digit${name}`
  }
  return keys.key === name
}

/** Whether `keys` press `chord`. */
export function pressed(keys: Keys, chord: Chord): boolean {
  if ((keys.metaKey || keys.ctrlKey) !== (chord.mod === true)) return false
  if (keys.altKey !== (chord.alt === true)) return false
  if (chord.shift !== 'either' && keys.shiftKey !== (chord.shift === true)) return false
  return (KEY_SETS[chord.key] ?? [chord.key]).some((name) => sameKey(keys, name))
}

/** Whether `keys` press any of `uses`' keys. */
export const pressedAny = (keys: Keys, uses: readonly KeyUse[]): boolean =>
  uses.some((use) => use.keys.some((chord) => pressed(keys, chord)))

/**
 * The keys an event would carry for `chord`, so a part of Studio can press it for the person: the
 * command search runs a key's command this way, and the command decides as it does for a key.
 */
export function keysOf(chord: Chord, mac = onMac()): Keys {
  const name = KEY_SETS[chord.key]?.[0] ?? chord.key
  const code = LETTER.test(name)
    ? `Key${name.toUpperCase()}`
    : DIGIT.test(name)
      ? `Digit${name}`
      : name
  return {
    key: chord.shift === true && LETTER.test(name) ? name.toUpperCase() : name,
    code,
    metaKey: chord.mod === true && mac,
    ctrlKey: chord.mod === true && !mac,
    shiftKey: chord.shift === true,
    altKey: chord.alt === true,
  }
}

/** Whether this device is a Mac, an iPhone or an iPad, whose keys are drawn as symbols. */
export function onMac(platform = typeof navigator === 'undefined' ? '' : navigator.platform) {
  return /mac|iphone|ipad/i.test(platform)
}

/** The modifier key's name on this device, for the keys a menu lists. */
export function modifier(platform = typeof navigator === 'undefined' ? '' : navigator.platform) {
  return onMac(platform) ? '⌘' : 'Ctrl+'
}

/** What a key's cap says. */
const CAPS: Record<string, string> = {
  ' ': 'Space',
  Escape: 'Esc',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  arrows: '↑↓←→',
  'up-down': '↑↓',
  'left-right': '←→',
  letters: 'A–Z',
  ContextMenu: 'Menu',
}

const capOf = (key: string) => CAPS[key] ?? (key.length === 1 ? key.toUpperCase() : key)

/**
 * The keycaps of `chord`, one per key, in the order the device's own menus write them: Option,
 * Shift and Command before the key on a Mac (⌥ ⇧ ⌘ K), and Ctrl, Alt and Shift elsewhere.
 */
export function keycaps(chord: Chord, mac = onMac()): string[] {
  const held = mac
    ? [
        chord.alt === true ? '⌥' : '',
        chord.shift === true ? '⇧' : '',
        chord.mod === true ? '⌘' : '',
      ]
    : [
        chord.mod === true ? 'Ctrl' : '',
        chord.alt === true ? 'Alt' : '',
        chord.shift === true ? 'Shift' : '',
      ]
  return [...held.filter((cap) => cap !== ''), capOf(chord.key)]
}

/** `chord` as one hint, as a menu writes a key: ⇧⌘E on a Mac, Ctrl+Shift+E elsewhere. */
export const chordText = (chord: Chord, mac = onMac()): string =>
  keycaps(chord, mac).join(mac ? '' : '+')

/** What a key is called in a sentence. */
const SAID: Record<string, string> = {
  ' ': 'Space',
  arrows: 'the arrow keys',
  'up-down': 'the up or down arrow',
  'left-right': 'the left or right arrow',
  letters: 'letters',
  ArrowUp: 'the up arrow',
  ArrowDown: 'the down arrow',
  ArrowLeft: 'the left arrow',
  ArrowRight: 'the right arrow',
  ContextMenu: 'the context menu key',
}

const capital = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`

/** The modifiers of `chord` in words: "Command or Control", "Option or Alt", "Shift". */
function heldWords(chord: Chord): string[] {
  return [
    chord.mod === true ? 'Command or Control' : '',
    chord.alt === true ? 'Option or Alt' : '',
    chord.shift === true ? 'Shift' : '',
  ].filter((words) => words !== '')
}

/** The key of `chord` in words: "Z", "the up arrow", "Space". */
const keyWords = (chord: Chord) =>
  SAID[chord.key] ?? (chord.key.length === 1 ? chord.key.toUpperCase() : chord.key)

/**
 * `chord` in words that hold on every computer, as `docs/studio-internals.md` writes a key: "Command or
 * Control with Shift and Z", "Option or Alt with the up arrow", "Delete".
 */
export function chordWords(chord: Chord): string {
  const [first, ...rest] = heldWords(chord)
  const key = keyWords(chord)
  return first === undefined ? capital(key) : `${first} with ${[...rest, key].join(' and ')}`
}

/**
 * Several chords in words: "Delete or Backspace"; and where each is held with the same first
 * modifier, that modifier once: "Command or Control with Shift and Z, or with Y".
 */
export function chordsWords(chords: readonly Chord[]): string {
  const [head, ...tail] = chords
  if (head === undefined) return ''
  const first = heldWords(head)[0]
  if (first !== undefined && tail.every((chord) => heldWords(chord)[0] === first)) {
    const rest = tail.map((chord) => {
      const [, ...others] = heldWords(chord)
      return `with ${[...others, keyWords(chord)].join(' and ')}`
    })
    return [chordWords(head), ...rest].join(', or ')
  }
  const plain = chords.every((chord) => heldWords(chord).length === 0)
  const said = chords.map(chordWords)
  return plain
    ? said
        .map((words, index) => (index === 0 ? words : words.replace(/^The /, 'the ')))
        .join(' or ')
    : said.join(', or ')
}

/** Whether the person is typing in `target`: a text field, a text area or editable text. */
export function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement) return !target.readOnly
  if (!(target instanceof HTMLInputElement)) return false
  const typed = ['text', 'search', 'email', 'url', 'tel', 'password', 'number']
  return typed.includes(target.type) && !target.readOnly
}

/**
 * Undo, redo and save: the project's keys, which the page takes from anywhere. The bar's commands
 * of the same names do the same, so the command search offers those and shows these keys.
 */
export const PROJECT_KEYS: Readonly<Record<ProjectCommand, KeyUse>> = {
  undo: {
    id: 'undo',
    label: 'Undo',
    keys: [{ key: 'z', mod: true }],
    place: 'anywhere',
    words: ['back', 'revert'],
  },
  redo: {
    id: 'redo',
    label: 'Redo',
    keys: [
      { key: 'z', mod: true, shift: true },
      { key: 'y', mod: true },
    ],
    place: 'anywhere',
    words: ['again', 'forward'],
  },
  save: {
    id: 'save',
    label: 'Save',
    keys: [{ key: 's', mod: true }],
    place: 'anywhere',
    words: ['keep', 'write'],
  },
}

/**
 * The command `keys` ask for, or `null`. Command on a Mac and Control elsewhere; either is taken,
 * since a person on another keyboard layout or a remote desktop may send the other.
 */
export function commandFor(keys: Keys, target: EventTarget | null = null): ProjectCommand | null {
  if (pressedAny(keys, [PROJECT_KEYS.save])) return 'save'
  if (typingIn(target)) return null
  if (pressedAny(keys, [PROJECT_KEYS.undo])) return 'undo'
  if (pressedAny(keys, [PROJECT_KEYS.redo])) return 'redo'
  return null
}
