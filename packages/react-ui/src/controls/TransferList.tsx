'use client'

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'

import { type ControlKind, memberAttr, useAgentMember, useFormControl } from '@polymorph/react'
import styles from '@polymorph/recipes/controls/transfer-list.module.css'
import { Button } from './Button'
import { Listbox, type ListboxOption, type ListboxOptionGroup } from './Listbox'
import { reveal } from './listbox-keyboard'

/**
 * Two lists side by side, the options not chosen and the chosen, with commands
 * that move options across (`design/components/transfer-list.md`).
 *
 * It is not MultiSelect, which holds a choice in a field and shows the options
 * only while its list is open: a TransferList shows both sides all the time,
 * for a choice among many options that a person builds and reviews in one
 * place. It is not a Listbox of several choices, which marks the chosen options
 * in place: here an option leaves one list for the other. It does not filter
 * the lists, order the chosen list (SortableList orders a list) or take an
 * option dragged from one list to the other.
 *
 * Each side is a Listbox of several choices, so the keys, the presses and the
 * marks are Listbox's. Enter or a double press on an option moves that option.
 */

/**
 * The words the member says for itself, localized by passing them (WCAG 3.1.2).
 * An omitted one keeps its English default.
 */
export interface TransferListMessages {
  /** The title over the options not chosen, which names that list. Default: `Available`. */
  available?: string
  /** The title over the chosen options, which names that list. Default: `Chosen`. */
  chosen?: string
  /** Moves the options selected in the available list. Default: `Add`. */
  add?: string
  /** Moves every option of the available list. Default: `Add all`. */
  addAll?: string
  /** Moves the options selected in the chosen list back. Default: `Remove`. */
  remove?: string
  /** Moves every option of the chosen list back. Default: `Remove all`. */
  removeAll?: string
  /** What the available list says while it has no option. Default: `Nothing left to add`. */
  availableEmpty?: string
  /** What the chosen list says while it has no option. Default: `Nothing chosen`. */
  chosenEmpty?: string
  /** Announced when options are added, with their labels. Default: `{label} added`, or `{count} added`. */
  added?: (labels: string[]) => string
  /** Announced when options are removed, with their labels. Default: `{label} removed`, or `{count} removed`. */
  removed?: (labels: string[]) => string
}

const MESSAGES = {
  available: 'Available',
  chosen: 'Chosen',
  add: 'Add',
  addAll: 'Add all',
  remove: 'Remove',
  removeAll: 'Remove all',
  availableEmpty: 'Nothing left to add',
  chosenEmpty: 'Nothing chosen',
  added: (labels: string[]) => `${labels.length === 1 ? labels[0] : labels.length} added`,
  removed: (labels: string[]) => `${labels.length === 1 ? labels[0] : labels.length} removed`,
} satisfies Required<TransferListMessages>

export interface TransferListProps {
  /** Every option, flat, grouped or mixed: Listbox's and Select's `options`. */
  options: (ListboxOption | ListboxOptionGroup)[]
  /** The chosen values, in options order. Controlled when given. */
  value?: string[]
  defaultValue?: string[]
  /** Called with the chosen values in options order after each move. */
  onChange?: (values: string[]) => void
  /** Posts each chosen value under this name, as a native select of several choices does. */
  name?: string
  disabled?: boolean
  invalid?: boolean
  id?: string
  messages?: TransferListMessages
  /** Wired by FormField; set directly only when there is no visible label. */
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-required'?: boolean
}

type Side = 'available' | 'chosen'

/**
 * Where focus goes after a move: whether it was in the list the options left,
 * the place there of the first moved option, and that option, to find it in
 * the list it moved to.
 */
interface Landing {
  from: Side
  /** Focus was in the member when the options moved. A move an agent makes leaves focus alone. */
  inside: boolean
  kept: boolean
  at: number
  value: string
}

const isGroup = (entry: ListboxOption | ListboxOptionGroup): entry is ListboxOptionGroup =>
  'options' in entry

/** The entries of `options` that hold one of these values, each group with only its own. */
function keep(
  options: (ListboxOption | ListboxOptionGroup)[],
  holds: (value: string) => boolean,
): (ListboxOption | ListboxOptionGroup)[] {
  return options.flatMap((entry): (ListboxOption | ListboxOptionGroup)[] => {
    if (!isGroup(entry)) return holds(entry.value) ? [entry] : []
    const kept = entry.options.filter((option) => holds(option.value))
    return kept.length === 0 ? [] : [{ label: entry.label, options: kept }]
  })
}

const OPTION = '[role="option"]:not([aria-disabled="true"])'

export function TransferList({
  options,
  value,
  defaultValue,
  onChange,
  name,
  disabled: disabledProp = false,
  invalid = false,
  id,
  messages,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  'aria-required': required,
}: TransferListProps) {
  const say = { ...MESSAGES, ...messages }
  const uid = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const availableRef = useRef<HTMLDivElement>(null)
  const chosenRef = useRef<HTMLDivElement>(null)
  const commandsRef = useRef<HTMLDivElement>(null)

  const [own, setOwn] = useState<string[]>(() => defaultValue ?? [])
  const chosen = value ?? own

  // What a person has selected in each list, which the commands move.
  const [picked, setPicked] = useState<Record<Side, string[]>>({ available: [], chosen: [] })
  // Disabled by its prop or by a disabled fieldset around it (`useFormControl`). A form's reset
  // puts back the values the member was drawn with and reports them as a move does. It also
  // clears what is selected in each list: the member holds the two lists, so their own resets
  // do not run.
  const [first] = useState(() => value ?? defaultValue ?? [])
  const disabled =
    useFormControl(rootRef, () => {
      setPicked({ available: [], chosen: [] })
      if (first.length === chosen.length && first.every((each) => chosen.includes(each))) return
      setOwn(first)
      onChange?.(first)
    }) || disabledProp
  const [announcement, setAnnouncement] = useState('')
  // Where focus goes after a move, if the element that had it can no longer hold it.
  const landing = useRef<Landing | null>(null)

  const flat = options.flatMap((entry) => (isGroup(entry) ? entry.options : [entry]))
  const able = (option: ListboxOption) => !disabled && option.disabled !== true
  const sideOf = (option: ListboxOption): Side =>
    chosen.includes(option.value) ? 'chosen' : 'available'
  const on = (side: Side) => flat.filter((option) => sideOf(option) === side)
  const selection = (side: Side) =>
    picked[side].filter((each) =>
      flat.some((option) => option.value === each && sideOf(option) === side),
    )
  const movable = (side: Side, values: readonly string[]) =>
    on(side).filter((option) => able(option) && values.includes(option.value))

  // The lists as they are drawn now, and their enabled options.
  const listOf = (side: Side) =>
    (side === 'available' ? availableRef : chosenRef).current?.querySelector<HTMLElement>(
      '[role="listbox"]',
    ) ?? null
  const enabledIn = (list: HTMLElement | null) =>
    Array.from(list?.querySelectorAll<HTMLElement>(OPTION) ?? [])
  const valueOf = (option: Element) => option.getAttribute('data-listbox-option') ?? ''

  /**
   * Moves the enabled options among `values` from one list to the other, and
   * returns whether any moved. The moved options are selected in the list they
   * land in, so Remove undoes an Add at once, and the rest of the selection in
   * the list they left stays.
   */
  const move = (from: Side, values: readonly string[]): boolean => {
    const moving = movable(from, values)
    if (moving.length === 0) return false
    const moved = moving.map((option) => option.value)
    // Where focus is, read before anything changes.
    const list = listOf(from)
    const place: Landing = {
      from,
      inside: rootRef.current?.contains(document.activeElement) ?? false,
      kept: list?.contains(document.activeElement) ?? false,
      at: Math.max(
        0,
        enabledIn(list).findIndex((each) => moved.includes(valueOf(each))),
      ),
      value: moved[0]!,
    }
    const to: Side = from === 'available' ? 'chosen' : 'available'
    const next = flat
      .filter((option) =>
        from === 'available'
          ? chosen.includes(option.value) || moved.includes(option.value)
          : chosen.includes(option.value) && !moved.includes(option.value),
      )
      .map((option) => option.value)
    setOwn(next)
    onChange?.(next)
    setPicked({
      [from]: selection(from).filter((each) => !moved.includes(each)),
      [to]: moved,
    } as Record<Side, string[]>)
    const labels = moving.map((option) => option.label)
    setAnnouncement(from === 'available' ? say.added(labels) : say.removed(labels))
    landing.current = place
    return true
  }

  // After a move, focus stays where it is while that element can hold it. A list the focused
  // option left keeps focus, on the option that took its place, so a person moves options one by
  // one with Enter; Listbox does the same, and whichever runs first, both land on that option. A
  // command that has nothing more to move is disabled and drops focus, and so does a list left
  // empty; focus then goes to the first moved option, in the list it moved to.
  useEffect(() => {
    const land = landing.current
    landing.current = null
    const root = rootRef.current
    if (land === null || root === null || !land.inside) return
    const active = document.activeElement
    const lost =
      active === null ||
      active === document.body ||
      (root.contains(active) && active instanceof HTMLButtonElement && active.disabled)
    if (!lost) return
    const left = enabledIn(listOf(land.from))
    const to = listOf(land.from === 'available' ? 'chosen' : 'available')
    const option =
      land.kept && left.length > 0
        ? left[Math.min(land.at, left.length - 1)]
        : enabledIn(to).find((each) => valueOf(each) === land.value)
    const list = option?.closest<HTMLElement>('[role="listbox"]')
    if (option === undefined || list === null || list === undefined) return
    // A list just drawn may not have set its tab stop yet, and an option without `tabindex` takes
    // no focus. Focus then makes it the stop.
    if (!option.hasAttribute('tabindex')) option.setAttribute('tabindex', '-1')
    option.focus({ preventScroll: true })
    reveal(list, option)
  })

  /** The value of the enabled option an event happened on, or `null`. */
  const optionAt = (target: EventTarget): string | null =>
    target instanceof Element
      ? (target.closest(OPTION)?.getAttribute('data-listbox-option') ?? null)
      : null

  // Enter moves the option focus is on, which Listbox leaves to the page in a list of several
  // choices. Enter with a modifier is the page's.
  const keyDown = (from: Side) => (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return
    const at = optionAt(event.target)
    if (at === null) return
    event.preventDefault()
    move(from, [at])
  }
  // A double press moves the option pressed. Its two presses toggled the option's selection
  // and back, so the rest of the selection is as it was.
  const doubleClick = (from: Side) => (event: MouseEvent<HTMLDivElement>) => {
    const at = optionAt(event.target)
    if (at !== null) move(from, [at])
  }

  const choicesOf = (side: Side) =>
    on(side).map((option) => ({
      id: option.value,
      label: option.label,
      ...(option.disabled === true ? { disabled: true } : {}),
    }))
  useAgentMember({
    member: 'TransferList',
    element: () => rootRef.current,
    state: () => ({
      value: on('chosen').map((option) => option.value),
      available: choicesOf('available'),
      chosen: choicesOf('chosen'),
      disabled,
      invalid,
    }),
    actions: {
      add: { argument: 'ids', among: 'available', run: (values) => void move('available', values) },
      remove: { argument: 'ids', among: 'chosen', run: (values) => void move('chosen', values) },
    },
    // The two lists and the commands are this member's parts: an agent moves options on the
    // TransferList, and does not find its Listboxes and Buttons as members of their own.
    withholds: () => [availableRef.current, chosenRef.current, commandsRef.current],
  })

  const pane = (side: Side, ref: typeof availableRef): ReactNode => {
    const titleId = `${uid}-${side}-title`
    const countId = `${uid}-${side}-count`
    return (
      <div className={styles.pane} data-transfer-list-part={side}>
        <div className={styles.header}>
          <span className={styles.title} id={titleId}>
            {side === 'available' ? say.available : say.chosen}
          </span>
          <span className={styles.count} id={countId}>
            {on(side).length}
          </span>
        </div>
        {/* Enter and a double press reach the pane from the list's options. The list is the
            element a person operates, so this wrapper takes no focus and has no role. */}
        <div
          ref={ref}
          className={styles.slot}
          onKeyDown={keyDown(side)}
          onDoubleClick={doubleClick(side)}
        >
          <Listbox
            multiple
            options={keep(options, (each) =>
              flat.some((option) => option.value === each && sideOf(option) === side),
            )}
            value={selection(side)}
            onChange={(next) => setPicked((now) => ({ ...now, [side]: next }))}
            disabled={disabled}
            // The chosen list is the value, so it carries the field's invalid and required states.
            invalid={side === 'chosen' && invalid}
            aria-required={side === 'chosen' ? required : undefined}
            // Named by its title and its count: "Chosen 3".
            aria-labelledby={`${titleId} ${countId}`}
            messages={{ empty: side === 'available' ? say.availableEmpty : say.chosenEmpty }}
          />
        </div>
      </div>
    )
  }

  const nothing = (side: Side, values: readonly string[]) =>
    disabled || movable(side, values).length === 0

  return (
    <div
      ref={rootRef}
      id={id}
      role="group"
      className={styles.root}
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      data-invalid={invalid ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      // Mirrored from the injected `aria-required`, as on CheckboxGroup's root: ARIA does not
      // allow it on `role="group"`. The chosen list carries it for assistive technology.
      data-required={required ? '' : undefined}
      {...memberAttr('TransferList')}
    >
      <div className={styles.layout}>
        {pane('available', availableRef)}
        {/* Each command is disabled while it has nothing to move. */}
        <div ref={commandsRef} className={styles.commands} data-transfer-list-part="commands">
          <span className={styles.command} data-transfer-list-part="add">
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={say.add}
              trailingIcon="next"
              disabled={nothing('available', selection('available'))}
              onClick={() => move('available', selection('available'))}
            />
          </span>
          <span className={styles.command} data-transfer-list-part="add-all">
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={say.addAll}
              trailingIcon="forward"
              disabled={nothing(
                'available',
                flat.map((option) => option.value),
              )}
              onClick={() =>
                move(
                  'available',
                  flat.map((option) => option.value),
                )
              }
            />
          </span>
          <span className={styles.command} data-transfer-list-part="remove">
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={say.remove}
              icon="previous"
              disabled={nothing('chosen', selection('chosen'))}
              onClick={() => move('chosen', selection('chosen'))}
            />
          </span>
          <span className={styles.command} data-transfer-list-part="remove-all">
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={say.removeAll}
              icon="back"
              disabled={nothing(
                'chosen',
                flat.map((option) => option.value),
              )}
              onClick={() =>
                move(
                  'chosen',
                  flat.map((option) => option.value),
                )
              }
            />
          </span>
        </div>
        {pane('chosen', chosenRef)}
      </div>
      {/* One polite region, rendered empty from the start so its first move is announced. */}
      <span role="status" className={styles.status}>
        {announcement}
      </span>
      {name === undefined
        ? null
        : on('chosen').map((option) => (
            <input
              key={option.value}
              type="hidden"
              name={name}
              value={option.value}
              disabled={disabled || undefined}
            />
          ))}
    </div>
  )
}

// Named by association, as CheckboxGroup: `<label for>` binds only to a labelable element, and
// a group of two lists is not one.
TransferList.controlKind = 'group' satisfies ControlKind
