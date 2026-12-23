import { setAxis, setOverride, type Operation, type Project } from '@polymorph/project'
import { ColorInput, FormField, Heading, Stack } from '@polymorph/react-ui'
import {
  AXIS_VALUES,
  catalogueFont,
  FONT_CATALOGUE,
  MAX_NEUTRAL_TINT,
  MODE_PREFERENCES,
  oklchOf,
  TYPE_BASE_PX,
  TYPE_BASE_RANGE_PX,
  type FontSpec,
} from '@polymorph/theme'
import { useEffect, useRef, useState } from 'react'

import { FAMILY_LOADERS } from '../../fonts'
import { accentChange, brandChange, COLOURED_STRENGTH, unpinBrand } from './accent'
import { useDesign } from './context'
import { ChoiceField, SliderField, type Choice } from './fields'
import { AccentSample } from './Samples'
import { readColour } from './tokens'
import {
  CONTRAST,
  CORNERS,
  DEPTH,
  hueWords,
  MODE,
  MOTION,
  optionsOf,
  SPACING,
  tintWords,
  TYPE_STYLE,
} from './words'

/**
 * The simple controls: one control for each decision a designer makes first, in their words.
 * The engine's names and the finer settings are under "More controls".
 */

const FALLBACK_WORDS = { sans: 'Sans serif', serif: 'Serif', mono: 'Monospaced' } as const

/** A family's name as a designer reads it: without the ` Variable` Fontsource adds. */
export const familyWords = (family: string) => family.replace(/ Variable$/, '')

/**
 * The families a font slot may name: the catalogue's, the project's own fonts, and the one the
 * slot names now when it is neither. A family the site cannot load says so, because the panel
 * then draws it in its fallback face.
 */
export function fontOptions(project: Project, current: string): Choice[] {
  const own = Object.values(project.assets)
    .filter((asset) => asset.kind === 'font')
    .map((asset) => asset.family ?? asset.name)
  const options: Choice[] = []
  const add = (family: string, description: string) => {
    if (options.some((option) => option.value === family)) return
    const loads = FAMILY_LOADERS[family] !== undefined || own.includes(family)
    options.push({
      value: family,
      label: familyWords(family),
      description: loads ? description : `${description}. Shown here in a fallback face`,
    })
  }
  for (const family of own) add(family, 'Your font')
  for (const font of FONT_CATALOGUE) add(font.family, FALLBACK_WORDS[font.fallback])
  add(current, 'Named in the system')
  return options
}

/** A font slot with a new family: the catalogue's fallback class for it, and the slot's style. */
export function withFamily(slot: FontSpec, family: string): FontSpec {
  const fallback = catalogueFont(family)?.fallback ?? slot.fallback
  return {
    family,
    ...(fallback === undefined ? {} : { fallback }),
    ...(slot.style === undefined ? {} : { style: slot.style }),
  }
}

const FONT_SLOTS = [
  { role: 'body', label: 'Body font', spot: 'font-body' },
  { role: 'display', label: 'Display font', spot: 'font-display' },
  { role: 'mono', label: 'Code font', spot: 'font-mono' },
] as const

export function SimpleControls() {
  const { project, system, palette, token, change, passes, errorAt } = useDesign()

  const axis =
    <K extends keyof typeof AXIS_VALUES>(
      spot: string,
      name: K,
      label: string,
      words: Record<string, { label: string }>,
    ) =>
    (value: string | undefined) => {
      if (value === undefined) return
      change(
        spot,
        setAxis(project, system.name, name, value),
        `${label}: ${words[value]?.label ?? value}`,
      )
    }

  const seed = (spot: string, field: string, value: number, label: string) =>
    change(
      spot,
      [{ type: 'palette.set', name: palette.name, path: [field], value }] satisfies Operation[],
      label,
      `design:${spot}`,
    )

  // Setting the hue while the strength is None raises the strength in the same step
  // (`accent.ts`). A slider moved on sends a step for each value, which the history merges into
  // the first while the move goes on, under the latest label. So while the project is the one
  // the last raising step made, the next step raises it too, and the merged step still says so.
  const raisedTo = useRef<Project | null>(null)
  const raised = useRef(false)
  useEffect(() => {
    if (!raised.current) return
    raised.current = false
    raisedTo.current = project
  }, [project])
  const setHue = (hue: number, tag?: string) => {
    const raise =
      palette.chromaBudget === 'none' ||
      (raisedTo.current === project && palette.chromaBudget === COLOURED_STRENGTH)
    const { ops, label } = accentChange(palette, hue, raise)
    // A hue set by hand takes the place of a brand colour kept exactly, or it would change nothing.
    const refused = change('accent', [...unpinBrand(palette), ...ops], label, tag)
    raised.current = raise && refused.length === 0
    if (!raised.current) raisedTo.current = null
  }

  // The field shows the brand colour while the accent keeps it: exactly, where it is pinned, or by
  // its hue. Otherwise it shows the accent's fill, so it opens on the accent and follows the slider
  // and undo.
  const [typed, setTyped] = useState<{ hex: string; accentHue: number } | null>(null)
  const pinned = palette.pins?.light?.['accent.bg']
  const nearest = typed !== null && typed.accentHue === palette.accentHue
  const brand = pinned ?? (nearest ? typed.hex : readColour(token('light', '--pm-accent-bg') ?? ''))
  const setBrand = (hex: string) => {
    const read = oklchOf(hex)?.h ?? null
    const hue = read === null ? null : Math.round(read) % 360
    const made = brandChange(palette, hex, hue, passes)
    setTyped({ hex, accentHue: hue ?? palette.accentHue })
    raisedTo.current = null
    if (made === null) {
      change(
        'brand',
        {
          ok: false,
          faults: [{ path: 'pins', message: 'words on this grey would be hard to read.' }],
        },
        'Brand colour',
      )
      return
    }
    change('brand', made.ops, `Brand colour: ${hex}`, 'design:brand')
  }
  const brandWords =
    pinned !== undefined && palette.pins?.dark?.['accent.bg'] !== undefined
      ? 'Your main buttons use this exact colour.'
      : pinned !== undefined
        ? 'Your main buttons use this exact colour in light mode. Dark mode takes a shade of it that stays readable.'
        : nearest
          ? 'Words on this colour would be hard to read, so your buttons take its nearest readable shade.'
          : 'Pick it or paste its code. Main buttons, links and focus follow it.'
  const plain = palette.chromaBudget === 'none' && pinned === undefined
  const brandError = errorAt('brand')

  const base = system.overrides?.type?.base ?? TYPE_BASE_PX

  return (
    <Stack gap={6}>
      <Stack gap={4}>
        <Heading level={3} size="md">
          Colour
        </Heading>
        <FormField
          label="Brand colour"
          {...(brandError === undefined ? { description: brandWords } : { error: brandError })}
        >
          <ColorInput
            pickerLabel="Choose your brand colour"
            {...(brand === undefined ? {} : { value: brand })}
            onChange={setBrand}
          />
        </FormField>
        <AccentSample system={system} palette={palette} />
        <SliderField
          spot="accent"
          label="Hue"
          description="Or move along the rainbow until it feels right."
          value={palette.accentHue}
          min={0}
          max={359}
          step={1}
          format={(hue) => (plain ? 'No colour yet' : hueWords(hue))}
          onChange={(hue) => setHue(hue, 'design:accent')}
        />
        <SliderField
          spot="tint"
          label="Tint in the greys"
          description="How much of the colour the backgrounds, lines and grey text take."
          value={palette.neutralTint}
          min={0}
          max={MAX_NEUTRAL_TINT}
          step={0.001}
          format={(tint) => tintWords(tint, MAX_NEUTRAL_TINT)}
          onChange={(tint) =>
            seed(
              'tint',
              'neutralTint',
              tint,
              `Tint in the greys: ${tintWords(tint, MAX_NEUTRAL_TINT)}`,
            )
          }
        />
      </Stack>

      <ChoiceField
        spot="corners"
        label="Corners"
        value={system.axes.geometry}
        options={optionsOf(AXIS_VALUES.geometry, CORNERS)}
        onChoose={axis('corners', 'geometry', 'Corners', CORNERS)}
      />
      <ChoiceField
        spot="spacing"
        label="Spacing"
        value={system.axes.density}
        options={optionsOf(AXIS_VALUES.density, SPACING)}
        onChoose={axis('spacing', 'density', 'Spacing', SPACING)}
      />

      <Stack gap={4}>
        <Heading level={3} size="md">
          Type
        </Heading>
        <ChoiceField
          spot="type-style"
          label="Type style"
          value={system.axes.typePersonality}
          options={optionsOf(AXIS_VALUES.typePersonality, TYPE_STYLE)}
          onChoose={axis('type-style', 'typePersonality', 'Type style', TYPE_STYLE)}
        />
        <SliderField
          spot="type-size"
          label="Text size"
          description="The size of body text. Every other step of type follows it."
          value={base}
          min={TYPE_BASE_RANGE_PX.min}
          max={TYPE_BASE_RANGE_PX.max}
          step={0.5}
          format={(px) => `${String(px)}px`}
          onChange={(px) =>
            change(
              'type-size',
              setOverride(
                project,
                system.name,
                ['type', 'base'],
                px === TYPE_BASE_PX ? undefined : px,
              ),
              `Text size: ${String(px)}px`,
              'design:type-size',
            )
          }
        />
        {FONT_SLOTS.map(({ role, label, spot }) => (
          <ChoiceField
            key={role}
            spot={spot}
            label={label}
            value={system.fonts[role].family}
            options={fontOptions(project, system.fonts[role].family)}
            onChoose={(family) => {
              if (family === undefined) return
              change(
                spot,
                [
                  {
                    type: 'system.set',
                    name: system.name,
                    path: ['fonts', role],
                    value: withFamily(system.fonts[role], family),
                  },
                ],
                `${label}: ${familyWords(family)}`,
              )
            }}
          />
        ))}
      </Stack>

      <ChoiceField
        spot="depth"
        label="Depth"
        description="How cards and panels stand off the page."
        value={system.axes.depth}
        options={optionsOf(AXIS_VALUES.depth, DEPTH)}
        onChoose={axis('depth', 'depth', 'Depth', DEPTH)}
      />
      <ChoiceField
        spot="contrast"
        label="Contrast"
        value={system.axes.contrastTemperament}
        options={optionsOf(AXIS_VALUES.contrastTemperament, CONTRAST)}
        onChoose={axis('contrast', 'contrastTemperament', 'Contrast', CONTRAST)}
      />
      <ChoiceField
        spot="motion"
        label="Motion"
        value={system.axes.motionTemperament}
        options={optionsOf(AXIS_VALUES.motionTemperament, MOTION)}
        onChoose={axis('motion', 'motionTemperament', 'Motion', MOTION)}
      />
      <ChoiceField
        spot="mode"
        label="Light or dark at first"
        description="What a person sees before they choose. Both modes are always there."
        value={system.defaultMode}
        options={optionsOf(MODE_PREFERENCES, MODE)}
        onChoose={(mode) => {
          if (mode === undefined) return
          change(
            'mode',
            [{ type: 'system.set', name: system.name, path: ['defaultMode'], value: mode }],
            `Light or dark at first: ${MODE[mode].label}`,
          )
        }}
      />
    </Stack>
  )
}
