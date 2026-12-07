'use client'

import {
  useEffect,
  useRef,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react'

/**
 * The listbox keyboard model: the listbox pattern of the ARIA Authoring
 * Practices, as `design/components/listbox.md` states it (Keyboard).
 *
 * The list has one tab stop, and the arrow keys, Home, End and typeahead move
 * it between the options. In a list of several choices, Space toggles the
 * option, Shift with an arrow or a press selects the run from the anchor, and
 * Control or Command with A selects every option, or clears them when every
 * option is already selected.
 *
 * No React state, as in Tree's model (`tree-keyboard.ts`): the stop moves on
 * every arrow press and is set on the DOM, so a held key renders no option
 * again. What an option is comes from the document: `aria-disabled` says it
 * takes no key and no press, `data-listbox-option` holds its value, and the
 * list's `aria-multiselectable` says whether several may be chosen. So the
 * React member and the description the other frameworks are generated from
 * hold the same model.
 */

const OPTION = '[role="option"]'

/** An option the keys reach. A disabled option takes no focus, and the keys pass over it. */
const ENABLED = `${OPTION}:not([aria-disabled="true"])`

/** How long a pause ends a run of typed letters, in milliseconds (the pattern's half second). */
const TYPEAHEAD_PAUSE = 500

/** What the member does when a key or a press asks for it. */
export interface ListboxActions {
  /** In a list of one choice: chooses the option. */
  select: (value: string) => void
  /** In a list of several choices: chooses the option, or lets it go. */
  toggle: (value: string) => void
  /** In a list of several choices: adds these options to the choice. */
  extend: (values: string[]) => void
  /** In a list of several choices: chooses every option, or none when every one is chosen. */
  all: () => void
}

interface Model {
  /** Whether focus has placed the stop. Until then it is the first chosen option, else the first. */
  placed: boolean
  /** Whether focus is in the list, or was when the option that had it left the document. */
  held: boolean
  /** The place among the enabled options of the option focus was last on. */
  at: number
  /** The option a run chosen with Shift starts from. */
  anchor: string | null
  /** The letters typed so far, and when the last one was typed. */
  typed: string
  typedAt: number
}

/** The options the keys move among, in the order they are drawn. */
export function optionsOf(list: HTMLElement): HTMLElement[] {
  return Array.from(list.querySelectorAll<HTMLElement>(ENABLED))
}

const valueOf = (option: Element): string => option.getAttribute('data-listbox-option') ?? ''

/** The words an option is found by when a reader types: its label, without its description. */
const labelOf = (option: Element): string =>
  (option.querySelector('[data-listbox-part="label"]')?.textContent ?? '').toLocaleLowerCase()

/**
 * Where the stop is: where focus placed it, while that option is drawn. Else
 * the first chosen option, else the first option, as the pattern asks of a list
 * that has not had focus.
 */
function stopOf(list: HTMLElement, model: Model): HTMLElement | null {
  const options = optionsOf(list)
  const placed = model.placed
    ? options.find((option) => option.getAttribute('tabindex') === '0')
    : undefined
  return (
    placed ??
    options.find((option) => option.getAttribute('aria-selected') === 'true') ??
    options[0] ??
    null
  )
}

/**
 * Exactly one `tabindex="0"` among the options. Every other option takes focus
 * from a press or a key and is no tab stop, and a disabled option takes none.
 * The attribute is compared before it is written, so an option already in
 * place is left alone.
 */
function rove(list: HTMLElement, stop: HTMLElement | null) {
  for (const option of Array.from(list.querySelectorAll<HTMLElement>(OPTION))) {
    if (option.getAttribute('aria-disabled') === 'true') {
      option.removeAttribute('tabindex')
      continue
    }
    const wanted = option === stop ? '0' : '-1'
    if (option.getAttribute('tabindex') !== wanted) option.setAttribute('tabindex', wanted)
  }
}

/**
 * Scrolls the list, and only the list, so the option is in view. The first
 * option of a group brings its heading with it, so the heading is never cut
 * off above the option it names, and the first and last options bring the
 * list's own inset with them.
 */
export function reveal(list: HTMLElement, option: HTMLElement) {
  const group = option.parentElement?.closest<HTMLElement>('[data-listbox-part="group"]')
  const head = group !== null && group?.querySelector(OPTION) === option ? group : option
  const top = head === list.firstElementChild ? 0 : head.offsetTop
  const options = list.querySelectorAll(OPTION)
  const bottom =
    options[options.length - 1] === option
      ? list.scrollHeight
      : option.offsetTop + option.offsetHeight
  if (top < list.scrollTop) list.scrollTop = top
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
}

/** Moves focus to an option without scrolling the page, and scrolls the list to it. */
function moveTo(list: HTMLElement, option: HTMLElement) {
  rove(list, option)
  option.focus({ preventScroll: true })
  reveal(list, option)
}

/**
 * Runs after every commit, because the options and the choice can both change.
 *
 * It keeps one tab stop, and on the first commit it scrolls the list to the
 * stop, so a chosen option below the fold is in view. It also keeps focus in
 * the list when the option that had it leaves the document, where a browser
 * would hand focus to the page: focus goes to the option that now has its
 * place, else the last option. Focus that has moved to another element is left
 * there.
 */
function settle(list: HTMLElement, model: Model, first: boolean) {
  const active = document.activeElement
  const fell = active === null || active === document.body
  if (model.held && !list.contains(active) && !fell) model.held = false
  const options = optionsOf(list)

  if (model.held && fell && options.length > 0) {
    const to = options[Math.min(model.at, options.length - 1)]!
    model.placed = true
    moveTo(list, to)
    return
  }
  const stop = stopOf(list, model)
  rove(list, stop)
  if (first && stop !== null) reveal(list, stop)
}

/** The enabled options from one option to another, both included, in the order they are drawn. */
function run(options: HTMLElement[], from: HTMLElement, to: HTMLElement): string[] {
  const a = options.indexOf(from)
  const b = options.indexOf(to)
  if (a < 0 || b < 0) return [valueOf(to)]
  return options.slice(Math.min(a, b), Math.max(a, b) + 1).map(valueOf)
}

export function useListboxKeyboard(ref: RefObject<HTMLElement | null>, actions: ListboxActions) {
  const model = useRef<Model>({
    placed: false,
    held: false,
    at: 0,
    anchor: null,
    typed: '',
    typedAt: 0,
  })
  const mounted = useRef(false)

  useEffect(() => {
    if (ref.current === null) return
    settle(ref.current, model.current, !mounted.current)
    mounted.current = true
  })

  /** The option a run chosen with Shift starts from: the anchor while it is drawn, else this one. */
  const anchorOf = (options: HTMLElement[], here: HTMLElement): HTMLElement =>
    options.find((option) => valueOf(option) === model.current.anchor) ?? here

  /** The next option whose label begins with the letters typed so far. */
  const find = (options: HTMLElement[], here: HTMLElement, key: string): HTMLElement | null => {
    const now = model.current
    const time = Date.now()
    now.typed = time - now.typedAt > TYPEAHEAD_PAUSE ? key : now.typed + key
    now.typedAt = time
    // One letter typed again and again steps through the options that begin with it.
    const repeated = [...now.typed].every((letter) => letter === now.typed[0])
    const words = repeated ? now.typed[0]! : now.typed
    const at = options.indexOf(here)
    const from = repeated || at < 0 ? at + 1 : at
    const order = [...options.slice(from), ...options.slice(0, from)]
    return order.find((option) => labelOf(option).startsWith(words)) ?? null
  }

  return {
    // Focus says where the stop is, so a press and a key end in the same state.
    onFocus(event: FocusEvent<HTMLElement>) {
      const list = ref.current
      const option = (event.target as Element).closest<HTMLElement>(ENABLED)
      if (list === null || option === null) return
      const now = model.current
      now.held = true
      now.placed = true
      now.at = Math.max(0, optionsOf(list).indexOf(option))
      rove(list, option)
    },

    // Focus that a person or the page moves to another element is no longer the list's to keep,
    // so a later render that removes the option it was on does not pull it back. Focus that
    // goes nowhere is kept: a browser blurs an option the render removes, with no element to go
    // to.
    onBlur(event: FocusEvent<HTMLElement>) {
      const list = ref.current
      const to = event.relatedTarget
      if (list !== null && to instanceof Node && !list.contains(to)) model.current.held = false
    },

    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      const list = ref.current
      const here = (event.target as Element).closest<HTMLElement>(ENABLED)
      if (list === null || here === null || event.altKey) return
      const multiple = list.getAttribute('aria-multiselectable') === 'true'
      const options = optionsOf(list)
      const at = options.indexOf(here)
      const command = event.ctrlKey || event.metaKey

      // Control or Command with A chooses every option, the pattern's select-all. Any
      // other key with Control or Command is the browser's or the application's.
      if (command) {
        if (!multiple || event.key.toLowerCase() !== 'a') return
        event.preventDefault()
        actions.all()
        return
      }

      let to: HTMLElement | null | undefined = null
      switch (event.key) {
        case 'ArrowDown':
          to = options[at + 1]
          break
        case 'ArrowUp':
          to = at > 0 ? options[at - 1] : null
          break
        case 'Home':
          to = options[0]
          break
        case 'End':
          to = options[options.length - 1]
          break
        case ' ':
          if (!multiple) actions.select(valueOf(here))
          else if (event.shiftKey) actions.extend(run(options, anchorOf(options, here), here))
          else {
            model.current.anchor = valueOf(here)
            actions.toggle(valueOf(here))
          }
          break
        case 'Enter':
          // In a list of one choice Enter chooses, as Space does. In a list of several it is
          // the application's: TransferList moves the option with it.
          if (multiple) return
          actions.select(valueOf(here))
          break
        default: {
          // A printable letter moves to the next option whose label begins with what was typed.
          if (event.key.length !== 1) return
          to = find(options, here, event.key.toLocaleLowerCase())
          if (to === null) {
            event.preventDefault()
            return
          }
        }
      }

      // The list takes its keys even at an edge, so a held ArrowDown on the last option stays
      // there instead of scrolling the page.
      event.preventDefault()
      if (to === null || to === undefined) return
      // Shift with an arrow, Home or End chooses the run from the anchor to where focus lands.
      const moves = event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End'
      if (multiple && event.shiftKey && moves) {
        const from = anchorOf(options, here)
        model.current.anchor = valueOf(from)
        actions.extend(run(options, from, to))
      }
      moveTo(list, to)
    },

    // A press chooses in a list of one choice, and toggles in a list of several. With Shift
    // it chooses the run from the anchor.
    onClick(event: MouseEvent<HTMLElement>) {
      const list = ref.current
      const option = (event.target as Element).closest<HTMLElement>(ENABLED)
      if (list === null || option === null) return
      if (list.getAttribute('aria-multiselectable') !== 'true') {
        actions.select(valueOf(option))
        return
      }
      const options = optionsOf(list)
      if (event.shiftKey && model.current.anchor !== null) {
        actions.extend(run(options, anchorOf(options, option), option))
        return
      }
      model.current.anchor = valueOf(option)
      actions.toggle(valueOf(option))
    },
  }
}
