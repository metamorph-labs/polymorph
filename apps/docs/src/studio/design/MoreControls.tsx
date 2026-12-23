import {
  removeMemberException,
  setAxis,
  setMemberException,
  setPin,
  type DocumentPath,
  type Operation,
} from '@polymorph/project'
import {
  Accordion,
  Button,
  Collapsible,
  ColorInput,
  FormField,
  Inline,
  Input,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
} from '@polymorph/react-ui'
import { memberSlug } from '@polymorph/registry/exceptions'
import {
  AXIS_VALUES,
  CHIP_ON_FILLS,
  CHROMA_BUDGETS,
  cssVarName,
  FIELD_FOCUS_STYLES,
  HEADING_WEIGHT_RANGE,
  INSET_ASSIGNMENT_CLASSES,
  LABEL_WEIGHT_RANGE,
  MODES,
  NAV_CURRENT_FILLS,
  NUMERIC_ALIGNS,
  OVERLINE_CASES,
  PIN_ROLES,
  RADIUS_ASSIGNMENT_CLASSES,
  RADIUS_STEPS,
  SHADOW_ASSIGNMENT_CLASSES,
  SHADOW_STEPS,
  SHELL_RAILS,
  SPACE_LADDER_PX,
  SPACE_STEPS,
  TYPE_RATIO,
  UNFILLED_HOVERS,
  type ComponentException,
  type Mode,
} from '@polymorph/theme'
import { useState, type ReactNode } from 'react'

import { REGISTRY } from '../../registry'
import { useDesign } from './context'
import { ChoiceField, engineName, OverrideChoice, OverrideSlider, SliderField } from './fields'
import { familyWords, fontOptions } from './SimpleControls'
import {
  advancedSpots,
  CATEGORIES,
  faultsByCategory,
  pinSpot,
  exceptionSpot,
  type Category,
} from './spots'
import { readColour, readPx, tokenEditor } from './tokens'
import { memberWords } from '../screen/names'
import {
  CHIP,
  CLASS_WORDS,
  FAMILY_WORDS,
  FIELD_FOCUS,
  HOVER,
  hueWords,
  NAV,
  NUMERIC,
  optionsOf,
  OVERLINE,
  PIN_WORDS,
  RADIUS_STEP_WORDS,
  RAIL,
  SHADOW_STEP_WORDS,
  STRATEGY,
  STRENGTH,
  TEXTURE,
} from './words'

/**
 * "More controls": every setting a system and a palette have, grouped by what it changes. Each
 * names the engine's field under its label, so a designer can find it in the system file.
 */

const CATEGORY_WORDS: Record<Category, string> = {
  colour: 'Colour',
  corners: 'Corners',
  spacing: 'Spacing',
  depth: 'Depth',
  type: 'Type',
  focus: 'Focus',
  details: 'Details',
  exceptions: 'Component exceptions',
  about: 'About this system',
}

const px = (value: number) => `${String(value)}px`
const weights = (range: { min: number; max: number }) =>
  Array.from(
    { length: (range.max - range.min) / 100 + 1 },
    (_, index) => range.min + index * 100,
  ).map((weight) => ({ value: weight, label: String(weight) }))

/** The step an assignment token points to, from the value the table shows: `var(--pm-radius-md)`. */
const stepOf = (value: string | undefined) =>
  /var\(--pm-[a-z]+-([\w-]+)\)/.exec(value ?? '')?.[1] ?? '?'

export function MoreControls() {
  const { system, palette, placed } = useDesign()
  const [open, setOpen] = useState(false)
  const counts = faultsByCategory(placed, advancedSpots(system, palette))
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0)
  const title = (category: Category) => {
    const count = counts.get(category) ?? 0
    return count === 0
      ? CATEGORY_WORDS[category]
      : `${CATEGORY_WORDS[category]} (${String(count)} to fix)`
  }
  const content: Record<Category, ReactNode> = {
    colour: <ColourMore />,
    corners: <CornersMore />,
    spacing: <SpacingMore />,
    depth: <DepthMore />,
    type: <TypeMore />,
    focus: <FocusMore />,
    details: <DetailsMore />,
    exceptions: <ExceptionsMore />,
    about: <AboutMore />,
  }
  return (
    <Collapsible
      label={total === 0 ? 'More controls' : `More controls (${String(total)} to fix)`}
      open={open}
      onOpenChange={setOpen}
    >
      <Stack gap={4}>
        <Accordion
          type="multiple"
          headingLevel={3}
          items={CATEGORIES.map((category) => ({
            value: category,
            label: title(category),
            content: content[category],
          }))}
        />
        <ResetOverrides />
      </Stack>
    </Collapsible>
  )
}

function ColourMore() {
  const { project, system, palette, change } = useDesign()
  const set = (spot: string, path: DocumentPath, value: unknown, label: string, tag?: string) =>
    change(
      spot,
      [
        {
          type: 'palette.set',
          name: palette.name,
          path,
          ...(value === undefined ? {} : { value }),
        },
      ],
      label,
      tag,
    )
  const others = Object.keys(project.palettes).filter((name) => name !== palette.name)
  return (
    <Stack gap={4}>
      <ChoiceField
        spot="strategy"
        label="Colour use"
        description={engineName(['axes', 'colorStrategy'])}
        value={system.axes.colorStrategy}
        options={optionsOf(AXIS_VALUES.colorStrategy, STRATEGY)}
        onChoose={(value) =>
          value !== undefined &&
          change(
            'strategy',
            setAxis(project, system.name, 'colorStrategy', value),
            `Colour use: ${STRATEGY[value].label}`,
          )
        }
      />
      <ChoiceField
        spot="strength"
        label="Colour strength"
        description={engineName(['chromaBudget'])}
        value={palette.chromaBudget}
        options={optionsOf(CHROMA_BUDGETS, STRENGTH)}
        onChoose={(value) =>
          value !== undefined &&
          set('strength', ['chromaBudget'], value, `Colour strength: ${STRENGTH[value].label}`)
        }
      />
      <HueSwitch
        spot="gradient-hue"
        field="gradientHue"
        label="A gradient on the accent"
        sliderLabel="Gradient ends at"
        value={palette.gradientHue}
        start={(palette.accentHue + 40) % 360}
        onSet={(hue, label, tag) => set('gradient-hue', ['gradientHue'], hue, label, tag)}
      />
      <HueSwitch
        spot="neutral-hue"
        field="neutralHue"
        label="Greys with their own hue"
        sliderLabel="Hue of the greys"
        value={palette.neutralHue}
        start={palette.accentHue}
        onSet={(hue, label, tag) => set('neutral-hue', ['neutralHue'], hue, label, tag)}
      />
      <Pins />
      <ChoiceField
        spot="more-contrast"
        label="Palette for more contrast"
        description={`Worn when a person asks their device for more contrast · ${engineName(['moreContrast'])}`}
        value={palette.moreContrast}
        options={others.map((name) => ({ value: name, label: name }))}
        empty="None"
        onChoose={(value) =>
          set(
            'more-contrast',
            ['moreContrast'],
            value,
            `Palette for more contrast: ${value ?? 'none'}`,
          )
        }
      />
    </Stack>
  )
}

/** A hue the palette may leave out: a switch that sets it, and its slider while it is set. */
function HueSwitch({
  spot,
  field,
  label,
  sliderLabel,
  value,
  start,
  onSet,
}: {
  spot: string
  field: string
  label: string
  sliderLabel: string
  value: number | undefined
  start: number
  onSet: (hue: number | undefined, label: string, tag?: string) => readonly string[]
}) {
  const { errorAt } = useDesign()
  const error = value === undefined ? errorAt(spot) : undefined
  return (
    <Stack gap={2}>
      <Switch
        label={label}
        checked={value !== undefined}
        onCheckedChange={(on) => onSet(on ? start : undefined, `${label}: ${on ? 'on' : 'off'}`)}
      />
      {error === undefined ? null : (
        <Text size="sm" tone="secondary">
          {error}
        </Text>
      )}
      {value === undefined ? null : (
        <SliderField
          spot={spot}
          label={sliderLabel}
          description={engineName([field])}
          value={value}
          min={0}
          max={359}
          step={1}
          format={hueWords}
          onChange={(hue) => onSet(hue, `${sliderLabel}: ${hueWords(hue)}`, `design:${spot}`)}
        />
      )}
    </Stack>
  )
}

const PINNABLE = [...PIN_ROLES, 'accent.gradientTo'] as const

/** The colours the palette pins, each editable and removable, and a way to pin another. */
function Pins() {
  const { project, pairing, palette, table, token, change, errorAt } = useDesign()
  const [role, setRole] = useState<string>('accent.bg')
  const [mode, setMode] = useState<Mode>('light')
  const pinned = MODES.flatMap((each) =>
    Object.entries((palette.pins?.[each] ?? {}) as Record<string, string>).map(([name, value]) => ({
      mode: each,
      role: name,
      value,
    })),
  )
  const pin = () => {
    const editor = tokenEditor(cssVarName(role))
    const value = token(mode, cssVarName(role))
    if (editor === undefined || value === undefined || table === null) return
    const edited = editor.edit(project, pairing, mode, readColour(value) ?? value, table)
    if (!edited.ok) {
      change('pin-new', { ok: false, faults: [{ path: 'pins', message: edited.reason }] }, '')
      return
    }
    change('pin-new', edited.ops, edited.label)
  }
  const newError = errorAt('pin-new')
  return (
    <Stack gap={4}>
      <Text size="sm" tone="secondary">
        A pinned colour is used exactly as you set it, in one mode. The contrast rules still check
        it.
      </Text>
      {pinned.map(({ mode: each, role: name, value }) => {
        const spot = pinSpot(each, name)
        const error = errorAt(spot)
        const words = `${PIN_WORDS[name as (typeof PINNABLE)[number]] ?? name}, ${each}`
        const remove = (
          <Button
            variant="ghost"
            size="sm"
            label="Unpin"
            aria-label={`Unpin ${words.toLowerCase()}`}
            onClick={() =>
              change(spot, setPin(project, palette.name, each, name), `Unpinned: ${words}`)
            }
          />
        )
        const hex = /^#[0-9a-f]{6}$/.test(value)
        return (
          <FormField
            key={spot}
            label={words}
            description={engineName(['pins', each, name])}
            labelEnd={remove}
            {...(error === undefined ? {} : { error })}
          >
            {hex ? (
              <ColorInput
                pickerLabel={`Choose the colour for ${words.toLowerCase()}`}
                value={value}
                onChange={(next) =>
                  change(
                    spot,
                    setPin(project, palette.name, each, name, next),
                    `Pinned colour: ${words}`,
                    `design:${spot}`,
                  )
                }
              />
            ) : (
              <Input
                value={value}
                onChange={(next) => {
                  const colour = readColour(next)
                  if (colour !== undefined)
                    change(
                      spot,
                      setPin(project, palette.name, each, name, colour),
                      `Pinned colour: ${words}`,
                    )
                }}
              />
            )}
          </FormField>
        )
      })}
      <Stack gap={2}>
        <Inline gap={2} wrap align="end">
          <FormField label="Colour to pin">
            <Select
              value={role}
              options={PINNABLE.map((value) => ({ value, label: PIN_WORDS[value] }))}
              onChange={(value) => value !== null && setRole(value)}
            />
          </FormField>
          <FormField label="In">
            <Select
              value={mode}
              options={MODES.map((value) => ({
                value,
                label: value === 'light' ? 'Light mode' : 'Dark mode',
              }))}
              onChange={(value) => value !== null && setMode(value as Mode)}
            />
          </FormField>
          <Button label="Pin" variant="soft" onClick={pin} />
        </Inline>
        {newError === undefined ? null : (
          <Text size="sm" tone="secondary">
            {newError}
          </Text>
        )}
      </Stack>
    </Stack>
  )
}

function CornersMore() {
  const { system, token } = useDesign()
  return (
    <Stack gap={4}>
      {(['sm', 'md', 'lg'] as const).map((step) => (
        <OverrideSlider
          key={step}
          spot={`radius-${step}`}
          label={`${RADIUS_STEP_WORDS[step] ?? step} corners`}
          path={['radius', step]}
          value={readPx(token('light', `--pm-radius-${step}`) ?? '') ?? 0}
          set={system.overrides?.radius?.[step]}
          min={0}
          max={64}
          step={1}
          format={px}
        />
      ))}
      {RADIUS_ASSIGNMENT_CLASSES.map((cls) => (
        <OverrideChoice
          key={cls}
          spot={`assign-radius-${cls}`}
          label={`Corners of ${(CLASS_WORDS[`radius/${cls}`] ?? cls).toLowerCase()}`}
          path={['assign', 'radius', cls]}
          set={system.overrides?.assign?.radius?.[cls]}
          derived={RADIUS_STEP_WORDS[stepOf(token('light', `--pm-radius-${cls}`))] ?? '?'}
          options={RADIUS_STEPS.map((step) => ({
            value: step,
            label: RADIUS_STEP_WORDS[step] ?? step,
          }))}
        />
      ))}
    </Stack>
  )
}

function SpacingMore() {
  const { system, token } = useDesign()
  return (
    <Stack gap={4}>
      <Text size="sm" tone="secondary">
        Steps are set at standard spacing. Compact and roomy spacing scale them.
      </Text>
      {SPACE_STEPS.filter((step) => step > 0).map((step) => {
        const set = (system.overrides?.space as Readonly<Record<string, number>> | undefined)?.[
          String(step)
        ]
        return (
          <OverrideSlider
            key={step}
            spot={`space-${String(step)}`}
            label={`Space step ${String(step)}`}
            path={['space', String(step)]}
            value={set ?? SPACE_LADDER_PX[step] ?? 0}
            set={set}
            min={2}
            max={128}
            step={1}
            format={px}
          />
        )
      })}
      {INSET_ASSIGNMENT_CLASSES.map((cls) => (
        <OverrideChoice
          key={cls}
          spot={`assign-inset-${cls}`}
          label={`Padding of ${(CLASS_WORDS[`inset/${cls}`] ?? cls).toLowerCase()}`}
          path={['assign', 'inset', cls]}
          set={system.overrides?.assign?.inset?.[cls]}
          derived={`step ${stepOf(token('light', `--pm-inset-${cls}`))}`}
          options={SPACE_STEPS.map((step) => ({
            value: step,
            label: `Step ${String(step)}, ${px(SPACE_LADDER_PX[step] ?? 0)}`,
          }))}
        />
      ))}
      {(['sm', 'md', 'lg'] as const).map((size) => {
        const set = system.overrides?.controlHeight?.[size]
        return (
          <OverrideSlider
            key={size}
            spot={`height-${size}`}
            label={`Height of ${size === 'sm' ? 'small' : size === 'md' ? 'medium' : 'large'} controls`}
            path={['controlHeight', size]}
            value={set ?? ({ sm: 32, md: 36, lg: 40 } as const)[size]}
            set={set}
            min={24}
            max={64}
            step={1}
            format={px}
          />
        )
      })}
    </Stack>
  )
}

function DepthMore() {
  const { project, system, token, change } = useDesign()
  const throwSet = system.overrides?.shadow?.throw
  return (
    <Stack gap={4}>
      <OverrideSlider
        spot="shadow-throw"
        label="Shadow reach"
        path={['shadow', 'throw']}
        value={throwSet ?? 1}
        set={throwSet}
        min={0.5}
        max={1.75}
        step={0.05}
        format={(value) => `${value.toFixed(2)}×`}
      />
      {SHADOW_ASSIGNMENT_CLASSES.map((cls) => (
        <OverrideChoice
          key={cls}
          spot={`assign-shadow-${cls}`}
          label={`Shadow of ${(CLASS_WORDS[`shadow/${cls}`] ?? cls).toLowerCase()}`}
          path={['assign', 'shadow', cls]}
          set={system.overrides?.assign?.shadow?.[cls]}
          derived={SHADOW_STEP_WORDS[stepOf(token('light', `--pm-shadow-${cls}`))] ?? '?'}
          options={SHADOW_STEPS.map((step) => ({
            value: step,
            label: SHADOW_STEP_WORDS[step] ?? step,
          }))}
        />
      ))}
      <ChoiceField
        spot="texture"
        label="Texture"
        description={engineName(['axes', 'ornament'])}
        value={system.axes.ornament}
        options={optionsOf(AXIS_VALUES.ornament, TEXTURE)}
        onChoose={(value) =>
          value !== undefined &&
          change(
            'texture',
            setAxis(project, system.name, 'ornament', value),
            `Texture: ${TEXTURE[value].label}`,
          )
        }
      />
    </Stack>
  )
}

function TypeMore() {
  const { project, system, token, change } = useDesign()
  const type = system.overrides?.type
  const rem = (name: string) => readPx(token('light', name) ?? '') ?? 0
  const heading = system.fonts.heading
  const italic = system.fonts.display.style === 'italic'
  return (
    <Stack gap={4}>
      <ChoiceField
        spot="font-heading"
        label="Heading font"
        description={engineName(['fonts', 'heading'])}
        value={heading?.family}
        options={fontOptions(project, heading?.family ?? system.fonts.body.family)}
        empty="Same as the body font"
        onChoose={(family) =>
          change(
            'font-heading',
            [
              {
                type: 'system.set',
                name: system.name,
                path: ['fonts', 'heading'],
                ...(family === undefined ? {} : { value: { family } }),
              },
            ] satisfies Operation[],
            `Heading font: ${family === undefined ? 'same as body' : familyWords(family)}`,
          )
        }
      />
      <Switch
        label="Italic display type"
        checked={italic}
        onCheckedChange={(on) =>
          change(
            'display-italic',
            [
              {
                type: 'system.set',
                name: system.name,
                path: ['fonts', 'display', 'style'],
                ...(on ? { value: 'italic' } : {}),
              },
            ],
            `Italic display type: ${on ? 'on' : 'off'}`,
          )
        }
      />
      <OverrideSlider
        spot="type-ratio"
        label="Type scale"
        path={['type', 'ratio']}
        value={type?.ratio ?? TYPE_RATIO[system.axes.density]}
        set={type?.ratio}
        min={1.125}
        max={1.4}
        step={0.005}
        format={(ratio) => `${ratio.toFixed(3)}×`}
      />
      <OverrideSlider
        spot="type-sm"
        label="Small text"
        path={['type', 'sm']}
        value={type?.sm ?? rem('--pm-text-sm-size')}
        set={type?.sm}
        min={10}
        max={20}
        step={0.5}
        format={px}
      />
      <OverrideSlider
        spot="type-xs"
        label="Smallest text"
        path={['type', 'xs']}
        value={type?.xs ?? rem('--pm-text-xs-size')}
        set={type?.xs}
        min={10}
        max={20}
        step={0.5}
        format={px}
      />
      <OverrideChoice
        spot="title-weight"
        label="Title weight"
        path={['type', 'titleWeight']}
        set={type?.titleWeight}
        derived={token('light', '--pm-text-2xl-weight') ?? '?'}
        options={weights(HEADING_WEIGHT_RANGE)}
      />
      <OverrideChoice
        spot="display-weight"
        label="Display weight"
        path={['type', 'displayWeight']}
        set={type?.displayWeight}
        derived={token('light', '--pm-display-md-weight') ?? '?'}
        options={weights(HEADING_WEIGHT_RANGE)}
      />
      <OverrideChoice
        spot="label-weight"
        label="Label weight"
        path={['type', 'labelWeight']}
        set={type?.labelWeight}
        derived={token('light', '--pm-text-label-weight') ?? '?'}
        options={weights(LABEL_WEIGHT_RANGE)}
      />
      <OverrideChoice
        spot="overline"
        label="Overlines"
        path={['type', 'overline']}
        set={type?.overline}
        derived={
          OVERLINE[(token('light', '--pm-overline-case') ?? 'uppercase') as 'uppercase']?.label ??
          '?'
        }
        options={optionsOf(OVERLINE_CASES, OVERLINE)}
      />
    </Stack>
  )
}

function FocusMore() {
  const { system, token } = useDesign()
  const focus = system.overrides?.focus
  return (
    <Stack gap={4}>
      <OverrideSlider
        spot="focus-width"
        label="Focus line width"
        path={['focus', 'width']}
        value={focus?.width ?? readPx(token('light', '--pm-focus-width') ?? '') ?? 2}
        set={focus?.width}
        min={2}
        max={6}
        step={1}
        format={px}
      />
      <OverrideSlider
        spot="focus-offset"
        label="Focus line offset"
        path={['focus', 'offset']}
        value={focus?.offset ?? readPx(token('light', '--pm-focus-offset') ?? '') ?? 0}
        set={focus?.offset}
        min={-6}
        max={4}
        step={1}
        format={px}
      />
      <OverrideChoice
        spot="focus-field"
        label="Focus on a field"
        path={['focus', 'field']}
        set={focus?.field}
        derived={
          FIELD_FOCUS[(token('light', '--pm-focus-field') ?? 'ring') as 'ring']?.label ?? '?'
        }
        options={optionsOf(FIELD_FOCUS_STYLES, FIELD_FOCUS)}
      />
    </Stack>
  )
}

function DetailsMore() {
  const { system, token } = useDesign()
  const overrides = system.overrides
  const derived = <T extends string>(name: string, words: Record<T, { label: string }>) =>
    words[(token('light', name) ?? '') as T]?.label ?? '?'
  return (
    <Stack gap={4}>
      <OverrideChoice
        spot="hover"
        label="Pointing at a plain button"
        path={['hover', 'unfilled']}
        set={overrides?.hover?.unfilled}
        derived={derived('--pm-hover-unfilled', HOVER)}
        options={optionsOf(UNFILLED_HOVERS, HOVER)}
      />
      <OverrideChoice
        spot="chip"
        label="Chosen chips"
        path={['chip', 'on']}
        set={overrides?.chip?.on}
        derived={derived('--pm-chip-on', CHIP)}
        options={optionsOf(CHIP_ON_FILLS, CHIP)}
      />
      <OverrideChoice
        spot="nav"
        label="Current page in navigation"
        path={['nav', 'current']}
        set={overrides?.nav?.current}
        derived={derived('--pm-nav-current', NAV)}
        options={optionsOf(NAV_CURRENT_FILLS, NAV)}
      />
      <OverrideChoice
        spot="rail"
        label="Side rail"
        path={['shell', 'rail']}
        set={overrides?.shell?.rail}
        derived={derived(cssVarName('shell.rail'), RAIL)}
        options={optionsOf(SHELL_RAILS, RAIL)}
      />
      <OverrideChoice
        spot="numeric"
        label="Numbers in tables"
        path={['numeric', 'align']}
        set={overrides?.numeric?.align}
        derived={derived('--pm-numeric-align', NUMERIC)}
        options={optionsOf(NUMERIC_ALIGNS, NUMERIC)}
      />
    </Stack>
  )
}

/** Every (family, class) pair an exception may re-point, with the token that names it. */
const DECISIONS = [
  ...RADIUS_ASSIGNMENT_CLASSES.map((cls) => ({ family: 'radius' as const, cls })),
  ...SHADOW_ASSIGNMENT_CLASSES.map((cls) => ({ family: 'shadow' as const, cls })),
  ...INSET_ASSIGNMENT_CLASSES.map((cls) => ({ family: 'inset' as const, cls })),
].map((decision) => ({ ...decision, token: `--pm-${decision.family}-${decision.cls}` }))

/** The members an exception may name: those whose stylesheet reads a class token. */
const WEARERS = REGISTRY.components
  .filter((component) => DECISIONS.some((decision) => component.tokens.includes(decision.token)))
  .map((component) => ({
    name: component.name,
    slug: memberSlug(component.name),
    tokens: component.tokens,
  }))
  .sort((a, b) => a.name.localeCompare(b.name))

function stepChoices(family: ComponentException['family']) {
  if (family === 'radius')
    return RADIUS_STEPS.map((step) => ({ value: step, label: RADIUS_STEP_WORDS[step] ?? step }))
  if (family === 'shadow')
    return SHADOW_STEPS.map((step) => ({ value: step, label: SHADOW_STEP_WORDS[step] ?? step }))
  return SPACE_STEPS.map((step) => ({
    value: String(step),
    label: `Step ${String(step)}, ${px(SPACE_LADDER_PX[step] ?? 0)}`,
  }))
}

function exceptionWords(exception: ComponentException): string {
  const member = memberWords(
    WEARERS.find((wearer) => wearer.slug === exception.component)?.name ?? exception.component,
  )
  const decision = CLASS_WORDS[`${exception.family}/${exception.class}`] ?? exception.class
  const step =
    exception.family === 'inset'
      ? `step ${String(exception.step)}`
      : (
          (exception.family === 'radius' ? RADIUS_STEP_WORDS : SHADOW_STEP_WORDS)[exception.step] ??
          exception.step
        ).toLowerCase()
  return `${member}: ${FAMILY_WORDS[exception.family].toLowerCase()} of ${decision.toLowerCase()} set to ${step}`
}

/** The system's member exceptions: one member takes its own step for one decision, with a reason. */
function ExceptionsMore() {
  const { project, system, change, errorAt } = useDesign()
  const list = system.overrides?.exceptions ?? []
  const [member, setMember] = useState<string | null>(null)
  const [decision, setDecision] = useState<string | null>(null)
  const [step, setStep] = useState<string | null>(null)
  const [because, setBecause] = useState('')
  const wearer = WEARERS.find((candidate) => candidate.slug === member)
  const decisions = DECISIONS.filter(
    (candidate) => wearer?.tokens.includes(candidate.token) ?? false,
  )
  const chosen = decisions.find((candidate) => `${candidate.family}/${candidate.cls}` === decision)
  const add = () => {
    if (wearer === undefined || chosen === undefined || step === null) return
    const exception = {
      component: wearer.slug,
      family: chosen.family,
      class: chosen.cls,
      step: chosen.family === 'inset' ? Number(step) : step,
      because,
    } as ComponentException
    const refused = change(
      'exception-new',
      setMemberException(project, system.name, exception, REGISTRY),
      `Exception: ${exceptionWords(exception)}`,
    )
    if (refused.length === 0) {
      setStep(null)
      setBecause('')
    }
  }
  const error = errorAt('exception-new')
  return (
    <Stack gap={4}>
      <Text size="sm" tone="secondary">
        Change how one component looks everywhere, and leave the rest of the system as it is. Say
        why, so the next person knows it was meant.
      </Text>
      {list.map((exception, index) => {
        const spot = exceptionSpot(index)
        const fault = errorAt(spot)
        return (
          <Stack key={`${exception.component}/${exception.family}/${exception.class}`} gap={1}>
            <Inline gap={2} justify="between" align="center">
              <Text>{exceptionWords(exception)}</Text>
              <Button
                variant="ghost"
                size="sm"
                label="Remove"
                aria-label={`Remove the exception for ${exceptionWords(exception)}`}
                onClick={() =>
                  change(
                    spot,
                    removeMemberException(project, system.name, exception),
                    `Removed exception: ${exceptionWords(exception)}`,
                  )
                }
              />
            </Inline>
            <Text size="sm" tone="secondary">
              {fault ?? `Because: ${exception.because}`}
            </Text>
          </Stack>
        )
      })}
      <FormField label="Component">
        <Select
          value={member}
          placeholder="Choose a component"
          options={WEARERS.map((candidate) => ({
            value: candidate.slug,
            label: memberWords(candidate.name),
          }))}
          onChange={(value) => {
            setMember(value)
            setDecision(null)
            setStep(null)
          }}
        />
      </FormField>
      <FormField label="Decision">
        <Select
          value={decision}
          placeholder="Choose what to change"
          disabled={wearer === undefined}
          options={decisions.map((candidate) => ({
            value: `${candidate.family}/${candidate.cls}`,
            label: `${FAMILY_WORDS[candidate.family]} of ${(CLASS_WORDS[`${candidate.family}/${candidate.cls}`] ?? candidate.cls).toLowerCase()}`,
          }))}
          onChange={(value) => {
            setDecision(value)
            setStep(null)
          }}
        />
      </FormField>
      <FormField label="Its own step">
        <Select
          value={step}
          placeholder="Choose a step"
          disabled={chosen === undefined}
          options={chosen === undefined ? [] : stepChoices(chosen.family)}
          onChange={setStep}
        />
      </FormField>
      <FormField label="Why" {...(error === undefined ? {} : { error })}>
        <Input value={because} onChange={(value) => setBecause(value)} />
      </FormField>
      <Inline>
        <Button
          label="Add the exception"
          variant="soft"
          disabled={chosen === undefined || step === null || because.trim() === ''}
          onClick={add}
        />
      </Inline>
    </Stack>
  )
}

function AboutMore() {
  const { system, change, errorAt } = useDesign()
  const error = errorAt('register')
  return (
    <FormField
      label="What this system is for"
      description={`A paragraph that tells people, and agents, when to use this system · ${engineName(['register'])}`}
      {...(error === undefined ? {} : { error })}
    >
      <Textarea
        rows={4}
        value={system.register ?? ''}
        onChange={(text) =>
          change(
            'register',
            [
              {
                type: 'system.set',
                name: system.name,
                path: ['register'],
                ...(text.trim() === '' ? {} : { value: text }),
              },
            ],
            'What this system is for',
            'design:register',
          )
        }
      />
    </FormField>
  )
}

/** Removes every override the system sets, and keeps its member exceptions. */
function ResetOverrides() {
  const { system, change, errorAt } = useDesign()
  const overrides = system.overrides
  const { exceptions, ...rest } = overrides ?? {}
  const error = errorAt('reset')
  if (Object.keys(rest).length === 0) return null
  return (
    <Stack gap={1}>
      <Inline>
        <Button
          label="Remove every override"
          variant="outline"
          onClick={() =>
            change(
              'reset',
              [
                {
                  type: 'system.set',
                  name: system.name,
                  path: ['overrides'],
                  ...(exceptions === undefined ? {} : { value: { exceptions } }),
                },
              ],
              'Removed every override',
            )
          }
        />
      </Inline>
      <Text size="sm" tone="secondary">
        {error ??
          'Every setting returns to what the look derives. Exceptions for one component stay.'}
      </Text>
    </Stack>
  )
}
