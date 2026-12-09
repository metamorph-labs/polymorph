'use client'

import { useRef, useState } from 'react'

import { Icon, type IconRole, memberAttr, useAgentMember, useFormControl } from '@polymorph/react'
import styles from '@polymorph/recipes/controls/toggle-group.module.css'

/**
 * A row of chips, any number of which may be on at once, applied immediately
 * (`design/components/toggle-group.md`). Filter chips over a list and the days a schedule
 * repeats on are such rows.
 *
 * It is not SegmentedControl, which always holds exactly one value: here each chip is its own
 * decision and none on is an answer. It is not CheckboxGroup, which is a form field named by
 * FormField: this control acts at once and names itself with `label`. With a `name`, a form posts
 * the values that are on, as it posts a CheckboxGroup's. It is not TagInput, whose values a person
 * types in: these choices are fixed and only turn on and off.
 *
 * Each chip is a native `<button>` with `aria-pressed` under one named `role="group"`, and each
 * is its own tab stop, as CheckboxGroup's boxes are. There is no substrate.
 */

export interface ToggleGroupOption {
  value: string
  label: string
  icon?: IconRole
  disabled?: boolean
}

export type ToggleGroupSize = 'sm' | 'md'

export interface ToggleGroupProps {
  /** Items render from data, because free-form children invite ad hoc layouts (Radio's law). */
  options: ToggleGroupOption[]
  value?: string[]
  defaultValue?: string[]
  /**
   * Reports the values that are on in **options order**, not press order, so the answer is
   * stable and comparable. The empty array is an answer ("no filter"), not an error.
   */
  onChange?: (values: string[]) => void
  /** The group's accessible name, because outside a form there is no FormField to name it. */
  label: string
  /** There is no `lg`: the chips sit in toolbars and filter rows beside `sm`/`md` controls. */
  size?: ToggleGroupSize
  /** Disables the whole group. Use `disabled` in `options` for single options. */
  disabled?: boolean
  /**
   * Posts each value that is on under this name, in options order, as a CheckboxGroup does. None
   * on posts nothing.
   */
  name?: string
}

export function ToggleGroup({
  options,
  value,
  defaultValue,
  onChange,
  label,
  size = 'md',
  disabled: disabledProp = false,
  name,
}: ToggleGroupProps) {
  // The member holds the value while the caller does not, and every chip reads it, so a person's
  // press and an agent's choice change it through the same setter.
  const [own, setOwn] = useState<string[]>(defaultValue ?? [])
  const current = value ?? own

  // Sets the values that are on and reports them. The same values report nothing.
  function commit(next: string[]) {
    if (next.length === current.length && next.every((each) => current.includes(each))) return
    if (value === undefined) setOwn(next)
    onChange?.(next)
  }

  // Disabled by its prop or by a disabled fieldset around it, and a form's reset puts back the
  // values the group was drawn with (`useFormControl`).
  const rootRef = useRef<HTMLDivElement>(null)
  const [first] = useState(value ?? defaultValue ?? [])
  const disabled = useFormControl(rootRef, () => commit(first)) || disabledProp

  // Built fresh from `options`, in options order, so press order never affects the answer.
  function toggle(pressed: string) {
    commit(
      options
        .filter((option) =>
          option.value === pressed
            ? !current.includes(option.value)
            : current.includes(option.value),
        )
        .map((option) => option.value),
    )
  }

  // An agent's choice sets the whole set of enabled options that are on, in options order. A
  // disabled option keeps what it holds, because a person cannot change it either.
  function choose(chosen: readonly string[]) {
    commit(
      options
        .filter((option) =>
          disabled || option.disabled === true
            ? current.includes(option.value)
            : chosen.includes(option.value),
        )
        .map((option) => option.value),
    )
  }

  useAgentMember({
    member: 'ToggleGroup',
    element: () => rootRef.current,
    state: () => ({
      value: current,
      options: options.map((option) => ({
        id: option.value,
        label: option.label,
        ...(option.disabled === true ? { disabled: true } : {}),
      })),
      disabled,
    }),
    actions: { choose: { argument: 'ids', run: (chosen) => choose(chosen) } },
  })

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label}
      className={styles.root}
      data-size={size}
      data-disabled={disabled ? '' : undefined}
      {...memberAttr('ToggleGroup')}
    >
      {options.map((option) => {
        const on = current.includes(option.value)
        const off = disabled || option.disabled === true
        return (
          <button
            key={option.value}
            type="button"
            className={styles.toggle}
            aria-pressed={on}
            disabled={off}
            data-state={on ? 'on' : 'off'}
            data-disabled={off ? '' : undefined}
            onClick={() => toggle(option.value)}
          >
            {/* The check takes the icon's place while the chip is on, so "on" is a shape as well
                as a colour, and the chip keeps its width. It fades in each time it is drawn. */}
            {on ? (
              <span key="check" className={`${styles.glyph} ${styles.check}`}>
                <Icon name="confirm" size={size} />
              </span>
            ) : option.icon === undefined ? null : (
              <span key="icon" className={styles.glyph}>
                <Icon name={option.icon} size={size} />
              </span>
            )}
            <span className={styles.label}>{option.label}</span>
          </button>
        )
      })}
      {/* The posted values. A disabled control posts nothing, as a disabled field does. */}
      {name === undefined
        ? null
        : options
            .filter((option) => current.includes(option.value))
            .map((option) => (
              <input
                key={option.value}
                type="hidden"
                name={name}
                value={option.value}
                disabled={disabled}
              />
            ))}
    </div>
  )
}
