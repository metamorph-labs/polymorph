'use client'

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'
import {
  Icon,
  type IconRole,
  memberAttr,
  slideIndicator,
  useAgentMember,
  useDirection,
  useFormControl,
} from '@polymorph/react'
import { useArrowSelection } from './radio-arrows'
import styles from '@polymorph/recipes/controls/segmented-control.module.css'

/**
 * A joined row of segments that always holds one value (`design/components/segmented-control.md`).
 *
 * It picks one of a few options where the choice applies. It is not Tabs: it never shows
 * or hides a panel, it sets a value (a period, a scope, a mode). If choosing changes which
 * content region is visible, use Tabs. It is not RadioGroup, which has the same semantics
 * (one of a few, all visible) but a different use. RadioGroup is a form list, wired by
 * FormField, and may render with nothing chosen. This is a toolbar control that applies
 * immediately and is never empty. So an uncontrolled one with no `defaultValue` selects
 * the first option (Tabs' default, for the same reason).
 *
 * With a `name`, a form posts the value it holds, so a form that holds one sends its setting
 * with the rest. A question a form asks, with one answer, is still a RadioGroup in a FormField.
 * It is horizontal only, because a vertical stack of joined segments would just be RadioGroup
 * with different styling.
 */

export interface SegmentedControlOption {
  value: string
  label: string
  icon?: IconRole
  disabled?: boolean
}

export type SegmentedControlSize = 'sm' | 'md'

export interface SegmentedControlProps {
  /** Items render from data, because free-form children invite ad hoc layouts (Radio's law). */
  options: SegmentedControlOption[]
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /**
   * There is no `lg`, on purpose. A segmented control is an inline control used in
   * toolbars, page headers and filter rows next to `sm`/`md` controls. A form-sized single
   * choice is RadioGroup in a FormField, not this at 44px.
   */
  size?: SegmentedControlSize
  /** The group's accessible name, because outside a form there is no FormField to name it. */
  label: string
  /** Disables the whole group. Use `disabled` in `options` for single options. */
  disabled?: boolean
  /** Posts the chosen option's `value` under this name, as a native radio group does. */
  name?: string
}

/**
 * The composition seam for the identity attribute (`data-member`), as Dialog's
 * `DialogPanelMember` is. ModeSwitch is a preset with no track of its own: the
 * track below is its track. So it renders under this provider, and the track
 * carries `mode-switch` instead of `segmented-control`. It is context rather
 * than a prop, because the member a track belongs to is not the caller's
 * decision.
 */
const TrackMember = createContext('SegmentedControl')

/**
 * Where the member that lends this track its identity reads the track, when it asks to:
 * ModeSwitch's agent handle names the track and withholds the SegmentedControl on it, as
 * ConfirmDialog reads its Dialog's panel through `DialogPanelMember`.
 */
const LentTrack = createContext<((track: HTMLElement | null) => void) | null>(null)

export function SegmentedControlMember({
  member,
  track = null,
  children,
}: {
  member: string
  /** Called with the track when it mounts, and with `null` when it unmounts. */
  track?: ((track: HTMLElement | null) => void) | null
  children: ReactNode
}) {
  return (
    <TrackMember value={member}>
      <LentTrack value={track}>{children}</LentTrack>
    </TrackMember>
  )
}

export function SegmentedControl({
  options,
  value,
  defaultValue,
  onChange,
  size = 'md',
  label,
  disabled: disabledProp = false,
  name,
}: SegmentedControlProps) {
  const member = useContext(TrackMember)
  const lentTrack = useContext(LentTrack)
  // The direction of the place the member is in, which Radix would otherwise take to be
  // left-to-right.
  const trackRef = useRef<HTMLDivElement | null>(null)
  const dir = useDirection(trackRef)
  // Disabled by its prop or by a disabled fieldset around it (`useFormControl`). Radix puts the
  // first value back when the form resets, through `change`.
  const disabled = useFormControl(trackRef) || disabledProp
  // Arrow-key selection that also works for a quick tap (`radio-arrows.ts`).
  const arrows = useArrowSelection()

  // The member holds the value, and Radix is always controlled by it: by `value` when the caller
  // gives it, and by the member's own state when not, seeded with the first option because the
  // control is never empty. So one setter changes the value in both forms, for a person's press
  // through Radix and for an agent's choice, and `onChange` reports both the same way.
  const [own, setOwn] = useState<string | undefined>(defaultValue ?? options[0]?.value)
  const current = value ?? own
  const change = (next: string) => {
    if (next === current) return
    if (value === undefined) setOwn(next)
    onChange?.(next)
  }

  // The chip is one element that marks the checked segment. The stylesheet places it in that
  // segment's column, so it is in its place on the first paint and with motion off; after a change
  // it slides there from the segment it marked (`slideIndicator`, the spec's Motion).
  const checked = options.findIndex((option) => option.value === current)
  const chip = useRef<HTMLSpanElement | null>(null)
  useLayoutEffect(() => {
    slideIndicator(chip.current, trackRef.current?.querySelector(':scope > [data-state="checked"]'))
  }, [checked])

  const holdTrack = useCallback(
    (track: HTMLDivElement | null) => {
      trackRef.current = track
      lentTrack?.(track)
    },
    [lentTrack],
  )
  useAgentMember({
    member: 'SegmentedControl',
    element: () => trackRef.current,
    state: () => ({
      value: current ?? null,
      options: options.map((option) => ({
        id: option.value,
        label: option.label,
        ...(option.disabled === true ? { disabled: true } : {}),
      })),
      disabled,
    }),
    actions: { choose: { argument: 'id', run: (choice) => change(choice) } },
  })

  return (
    <RadioGroupPrimitive.Root
      ref={holdTrack}
      dir={dir}
      className={styles.track}
      value={current ?? null}
      // The control always renders with a value. An empty state with nothing chosen
      // belongs to RadioGroup, not this member.
      defaultValue={defaultValue ?? options[0]?.value}
      onValueChange={change}
      disabled={disabled}
      aria-label={label}
      // Radix writes `data-disabled` on the root. `data-size` is this member's.
      // There is no `orientation`, because the control is always horizontal. Leaving
      // Radix's roving focus without an orientation lets all four arrow keys move the
      // selection, which is the native radio behaviour WAI-APG requires.
      data-size={size}
      {...memberAttr(member)}
    >
      {/* Decorative, because the state is in `aria-checked`. First in the track, so the
          segments' labels paint over it as it passes under them. */}
      {checked === -1 ? null : (
        <span
          ref={chip}
          className={styles.chip}
          aria-hidden="true"
          style={{ gridColumnStart: checked + 1 }}
          data-disabled={disabled || options[checked]?.disabled === true ? '' : undefined}
        />
      )}
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          className={styles.segment}
          value={option.value}
          disabled={option.disabled}
          {...arrows}
          // In a track that pans, focus brings its segment into view. A browser scrolls to a
          // focused element that is out of view, and not to one that is cut by the track's edge.
          // The arrow selection's own focus handler runs first.
          onFocus={(event) => {
            arrows.onFocus(event)
            event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          }}
        >
          {option.icon === undefined ? null : (
            <span className={styles.glyph}>
              <Icon name={option.icon} size={size} />
            </span>
          )}
          <span className={styles.label}>{option.label}</span>
        </RadioGroupPrimitive.Item>
      ))}
      {/* The posted value. A disabled control posts nothing, as a disabled field does. */}
      {name === undefined ? null : (
        <input type="hidden" name={name} value={current ?? ''} disabled={disabled} />
      )}
    </RadioGroupPrimitive.Root>
  )
}
