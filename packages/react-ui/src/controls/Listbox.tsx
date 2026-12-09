'use client'

import { useId, useRef, useState } from 'react'

import {
  type ControlKind,
  type ControlSize,
  Icon,
  memberAttr,
  useAgentMember,
  useFormControl,
} from '@polymorph/react'
import styles from '@polymorph/recipes/controls/listbox.module.css'
import { useListboxKeyboard } from './listbox-keyboard'

/**
 * A list of options that stays open on the page, to choose one or several
 * (`design/components/listbox.md`).
 *
 * It is not Select, whose list opens from a trigger and hides the options
 * while closed: a Listbox shows them all the time, for a choice a person reads
 * as they make it. It is not List, whose rows are followed or picked one at a
 * time and which is no form control: a Listbox holds a value, posts it under
 * `name` and takes a FormField's label. Its `options` are Select's, so a
 * product moves between the two without rewriting its data.
 *
 * It is `role="listbox"` with one tab stop and the whole keyboard model of the
 * pattern (`listbox-keyboard.ts`).
 */

export interface ListboxOption {
  value: string
  label: string
  /** A second line under the label, as in Select and Combobox. */
  description?: string
  disabled?: boolean
}

/** A named group of options, under a heading the group is announced by, as in Select. */
export interface ListboxOptionGroup {
  label: string
  options: ListboxOption[]
}

/**
 * The words the list says for itself, localized by passing them (WCAG 3.1.2).
 * An omitted one keeps its English default.
 */
export interface ListboxMessages {
  /** What the list says while it has no option. Default: `No options`. */
  empty?: string
}

const MESSAGES = { empty: 'No options' } satisfies Required<ListboxMessages>

interface ListboxBaseProps {
  /** Flat, grouped, or mixed: Select's `options`. */
  options: (ListboxOption | ListboxOptionGroup)[]
  /** The type step of the options, as the fields take it. */
  size?: ControlSize
  invalid?: boolean
  disabled?: boolean
  /** Posts each chosen value under this name, as a native select does. */
  name?: string
  id?: string
  messages?: ListboxMessages
  /** Wired by FormField; set directly only when there is no visible label. */
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-required'?: boolean
}

export interface SingleListboxProps extends ListboxBaseProps {
  multiple?: false
  /**
   * The chosen option's value, or with `multiple` the chosen values. Controlled when given, and
   * `null` chooses nothing.
   */
  value?: string | null
  defaultValue?: string | null
  /**
   * Called with the value a person chooses, or with `multiple` the chosen values in options order.
   * Choosing the chosen option again calls nothing.
   */
  onChange?: (value: string) => void
}

export interface MultipleListboxProps extends ListboxBaseProps {
  /** Several options may be chosen: Space toggles one, Shift chooses a run. */
  multiple: true
  /** The chosen values, in options order. Controlled when given. */
  value?: string[]
  defaultValue?: string[]
  /** Called with the chosen values in options order, never in the order they were pressed. */
  onChange?: (values: string[]) => void
}

export type ListboxProps = SingleListboxProps | MultipleListboxProps

/** A value as the list of chosen values the member works with. */
function asList(value: string | null | string[] | undefined): string[] | undefined {
  if (value === undefined) return undefined
  if (value === null) return []
  return typeof value === 'string' ? [value] : value
}

const isGroup = (entry: ListboxOption | ListboxOptionGroup): entry is ListboxOptionGroup =>
  'options' in entry

export function Listbox(props: ListboxProps) {
  const {
    options,
    size = 'md',
    invalid = false,
    disabled: disabledProp = false,
    name,
    id,
    messages,
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    'aria-required': required,
  } = props
  const multiple = props.multiple === true
  const said = { ...MESSAGES, ...messages }
  const uid = useId()
  const listRef = useRef<HTMLUListElement>(null)

  // The member holds the choice while the caller does not, and a person's key, a press and an
  // agent's action change it through the same setters.
  const [own, setOwn] = useState<string[]>(() => asList(props.defaultValue) ?? [])
  const chosen = asList(props.value) ?? own

  const flat = options.flatMap((entry) => (isGroup(entry) ? entry.options : [entry]))
  const able = (option: ListboxOption) => !disabled && option.disabled !== true

  /** Reports a list of several choices, built from `options` so it is in options order. */
  const commit = (next: string[]) => {
    if (next.length === chosen.length && next.every((each) => chosen.includes(each))) return
    setOwn(next)
    ;(props.onChange as ((values: string[]) => void) | undefined)?.(next)
  }
  // A person chooses and cannot let go of the choice in a list of one choice, so choosing the
  // chosen option again reports nothing.
  const select = (value: string) => {
    if (chosen.length === 1 && chosen[0] === value) return
    setOwn([value])
    ;(props.onChange as ((value: string) => void) | undefined)?.(value)
  }

  // Disabled by its prop or by a disabled fieldset around it (`useFormControl`). A form's reset
  // puts back the choice the list was drawn with, as a person's choice is made, in options order.
  // A list of one choice drawn with nothing chosen goes back to nothing chosen and reports
  // nothing, because its `onChange` takes a chosen value and a person never clears the choice.
  const [first] = useState(() => asList(props.value) ?? asList(props.defaultValue) ?? [])
  const disabled =
    useFormControl(listRef, () => {
      if (multiple)
        commit(flat.filter((option) => first.includes(option.value)).map((option) => option.value))
      else if (first[0] !== undefined) select(first[0])
      else if (chosen.length > 0) setOwn([])
    }) || disabledProp

  const toggle = (value: string) =>
    commit(
      flat
        .filter((option) =>
          option.value === value ? !chosen.includes(value) : chosen.includes(option.value),
        )
        .map((option) => option.value),
    )
  const extend = (values: string[]) =>
    commit(
      flat
        .filter((option) => chosen.includes(option.value) || values.includes(option.value))
        .map((option) => option.value),
    )
  // Every enabled option, or none of them once every one is chosen. A disabled option keeps
  // what it holds, because a person cannot change it either.
  const all = () => {
    const every = flat.filter(able).every((option) => chosen.includes(option.value))
    commit(
      flat
        .filter((option) => (able(option) ? !every : chosen.includes(option.value)))
        .map((option) => option.value),
    )
  }

  const keyboard = useListboxKeyboard(listRef, { select, toggle, extend, all })

  /** An agent names an option by its value; one that names none is refused. */
  const known = (value: string) => {
    if (!flat.some((option) => option.value === value)) {
      throw new Error(`"${value}" is not an option of this list.`)
    }
  }
  useAgentMember({
    member: 'Listbox',
    element: () => listRef.current,
    state: () => ({
      value: flat.filter((option) => chosen.includes(option.value)).map((option) => option.value),
      options: flat.map((option) => ({
        id: option.value,
        label: option.label,
        ...(option.disabled === true ? { disabled: true } : {}),
      })),
      multiple,
      disabled,
      invalid,
    }),
    actions: {
      choose: {
        argument: 'id',
        run: (value) => {
          known(value)
          if (multiple) extend([value])
          else select(value)
        },
      },
      toggle: {
        argument: 'id',
        run: (value) => {
          if (!multiple) throw new Error('A list of one choice has no toggle; choose an option.')
          known(value)
          toggle(value)
        },
      },
    },
  })

  const empty = flat.length === 0
  const emptyId = `${uid}-empty`
  const described = [describedBy, empty ? emptyId : undefined].filter(Boolean).join(' ')
  let index = 0

  const renderOption = (option: ListboxOption) => {
    const at = index++
    const off = !able(option)
    const selected = chosen.includes(option.value)
    const labelId = `${uid}-${at}-label`
    const descriptionId = `${uid}-${at}-description`
    return (
      <li
        key={option.value}
        className={styles.option}
        role="option"
        // Named by its label alone and described by its second line, so a reader hears the
        // label first and the option is found by it.
        aria-labelledby={labelId}
        aria-describedby={option.description === undefined ? undefined : descriptionId}
        aria-selected={selected}
        aria-disabled={off ? true : undefined}
        data-listbox-option={option.value}
        data-selected={selected ? '' : undefined}
        data-disabled={off ? '' : undefined}
      >
        <span className={styles.check} aria-hidden="true">
          {selected ? <Icon name="confirm" size="sm" /> : null}
        </span>
        <span className={styles.text}>
          <span className={styles.label} id={labelId} data-listbox-part="label">
            {option.label}
          </span>
          {option.description === undefined ? null : (
            <span className={styles.description} id={descriptionId}>
              {option.description}
            </span>
          )}
        </span>
      </li>
    )
  }

  return (
    <div
      className={styles.root}
      data-size={size}
      data-invalid={invalid ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      {...memberAttr('Listbox')}
    >
      <ul
        ref={listRef}
        id={id}
        className={styles.list}
        role="listbox"
        aria-multiselectable={multiple ? true : undefined}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={described === '' ? undefined : described}
        aria-required={required}
        aria-invalid={invalid ? true : undefined}
        aria-disabled={disabled ? true : undefined}
        // A list with no option is the tab stop itself, so a reader still reaches it and hears
        // that it is empty. A disabled list is never a tab stop.
        tabIndex={empty && !disabled ? 0 : undefined}
        data-listbox-part="list"
        {...keyboard}
      >
        {options.map((entry, at) =>
          isGroup(entry) ? (
            // The heading names the group, so a screen reader announces the group's options
            // under it, as Select's groups are announced.
            <li
              key={`group-${at}-${entry.label}`}
              className={styles.group}
              role="presentation"
              data-listbox-part="group"
            >
              <span className={styles.groupLabel} id={`${uid}-group-${at}`} role="presentation">
                {entry.label}
              </span>
              <ul className={styles.groupList} role="group" aria-labelledby={`${uid}-group-${at}`}>
                {entry.options.map(renderOption)}
              </ul>
            </li>
          ) : (
            renderOption(entry)
          ),
        )}
      </ul>
      {empty ? (
        <p className={styles.empty} id={emptyId}>
          {said.empty}
        </p>
      ) : null}
      {name === undefined
        ? null
        : (multiple ? chosen : [chosen[0] ?? '']).map((value) => (
            <input
              key={value}
              type="hidden"
              name={name}
              value={value}
              disabled={disabled || undefined}
            />
          ))}
    </div>
  )
}

// Column-labelled but named by association, as CheckboxGroup: `<label for>` binds only to a
// labelable element, and a `role="listbox"` list is not one.
Listbox.controlKind = 'group' satisfies ControlKind
