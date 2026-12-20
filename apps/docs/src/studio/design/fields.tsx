import { setOverride, type DocumentPath } from '@polymorph/project'
import { Button, FormField, RadioGroup, Select, Slider } from '@polymorph/react-ui'

import { useDesign } from './context'

/**
 * The fields the design panel is built from. Each is one labelled control in a FormField, so the
 * reason a change was refused, or a fault the setting causes, is drawn under it and tied to it.
 */

export interface Choice<T extends string = string> {
  value: T
  label: string
  description?: string
}

/**
 * One choice of a few: radio buttons in a row for three short options or fewer, a select for
 * more. A select shows each option's description on a second line.
 */
export function ChoiceField<T extends string>({
  spot,
  label,
  description,
  value,
  options,
  empty,
  onChoose,
}: {
  spot: string
  label: string
  description?: string
  value: T | undefined
  options: readonly Choice<T>[]
  /** The label of choosing nothing, which reports `undefined`. Draws a select. */
  empty?: string
  onChoose: (value: T | undefined) => void
}) {
  const { errorAt } = useDesign()
  const error = errorAt(spot)
  const short = empty === undefined && options.length <= 3
  return (
    <FormField
      label={label}
      {...(description === undefined ? {} : { description })}
      {...(error === undefined ? {} : { error })}
    >
      {short ? (
        <RadioGroup
          orientation="horizontal"
          options={options.map(({ value: option, label: words }) => ({
            value: option,
            label: words,
          }))}
          {...(value === undefined ? {} : { value })}
          onChange={(next) => onChoose(next as T)}
        />
      ) : (
        <Select
          options={options.map((option) => ({ ...option }))}
          value={value ?? null}
          {...(empty === undefined ? {} : { emptyOption: empty })}
          onChange={(next) => onChoose(next === null ? undefined : (next as T))}
        />
      )}
    </FormField>
  )
}

/** A number on a slider, its value written beside the track. */
export function SliderField({
  spot,
  label,
  description,
  value,
  min,
  max,
  step,
  format,
  reset,
  onChange,
}: {
  spot: string
  label: string
  description?: string
  value: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  /** Draws a button that returns the setting to what the system derives. */
  reset?: () => void
  onChange: (value: number) => void
}) {
  const { errorAt } = useDesign()
  const error = errorAt(spot)
  return (
    <FormField
      label={label}
      {...(description === undefined ? {} : { description })}
      {...(error === undefined ? {} : { error })}
      {...(reset === undefined
        ? {}
        : {
            labelEnd: (
              <Button
                variant="ghost"
                size="sm"
                label="Reset"
                aria-label={`Reset ${label.toLowerCase()}`}
                onClick={reset}
              />
            ),
          })}
    >
      <Slider
        value={value}
        min={min}
        max={max}
        step={step}
        showValue
        formatValue={format}
        onChange={(next) => onChange(next as number)}
      />
    </FormField>
  )
}

/** The engine's name for a field, as the advanced controls show it under their label. */
export const engineName = (path: DocumentPath) => path.join('.')

/**
 * A number one of the system's overrides sets: the slider shows the value the system draws now,
 * and a Reset button while the override is set.
 */
export function OverrideSlider({
  spot,
  label,
  path,
  value,
  set,
  min,
  max,
  step,
  format,
}: {
  spot: string
  label: string
  /** The path inside `overrides`. */
  path: DocumentPath
  /** What the system draws now. */
  value: number
  /** The override, when the system sets one. */
  set: number | undefined
  min: number
  max: number
  step: number
  format: (value: number) => string
}) {
  const { project, system, change } = useDesign()
  const field = ['overrides', ...path]
  return (
    <SliderField
      spot={spot}
      label={label}
      description={`${set === undefined ? 'Derived' : 'Your override'} · ${engineName(field)}`}
      value={value}
      min={min}
      max={max}
      step={step}
      format={format}
      {...(set === undefined
        ? {}
        : {
            reset: () => change(spot, setOverride(project, system.name, path), `${label}: reset`),
          })}
      onChange={(next) =>
        change(
          spot,
          setOverride(project, system.name, path, next),
          `${label}: ${format(next)}`,
          `design:${spot}`,
        )
      }
    />
  )
}

/** A choice one of the system's overrides sets, with the value the system derives named. */
export function OverrideChoice<T extends string | number>({
  spot,
  label,
  path,
  set,
  derived,
  options,
}: {
  spot: string
  label: string
  path: DocumentPath
  set: T | undefined
  /** What the system draws when no override is set, named in the empty choice. */
  derived: string
  options: readonly { value: T; label: string; description?: string }[]
}) {
  const { project, system, change } = useDesign()
  const field = ['overrides', ...path]
  const words = options.map((option) => ({ ...option, value: String(option.value) }))
  return (
    <ChoiceField
      spot={spot}
      label={label}
      description={engineName(field)}
      value={set === undefined ? undefined : String(set)}
      options={words}
      empty={`Derived: ${derived}`}
      onChoose={(next) => {
        const chosen = options.find((option) => String(option.value) === next)?.value
        change(
          spot,
          setOverride(project, system.name, path, chosen),
          `${label}: ${chosen === undefined ? 'derived' : String(chosen)}`,
        )
      }}
    />
  )
}
