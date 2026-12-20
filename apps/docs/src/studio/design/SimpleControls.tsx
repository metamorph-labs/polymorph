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
import { accentChange, COLOURED_STRENGTH } from './accent'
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
  const { project, system, palette, token, change } = useDesign()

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
    const refused = change('accent', ops, label, tag)
    raised.current = raise && refused.length === 0
    if (!raised.current) raisedTo.current = null
  }

  // The field shows the colour the designer typed while the accent is the hue it gave, and the
  // accent's fill otherwise, so it opens on the accent and follows the slider and undo.
  const [typed, setTyped] = useState<{ hex: string; accentHue: number } | null>(null)
  const matched =
    typed !== null && typed.accentHue === palette.accentHue
      ? typed.hex
      : readColour(token('light', '--pm-accent-bg') ?? '')
  const match = (hex: string) => {
    const hue = oklchOf(hex)?.h ?? null
    setTyped({ hex, accentHue: hue === null ? palette.accentHue : Math.round(hue) % 360 })
    if (hue === null) {
      change(
        'accent',
        {
          ok: false,
          faults: [
            {
              path: 'accentHue',
              message:
                'that colour is a grey, so it has no hue to match. For grey buttons, set the colour strength to None under More controls.',
            },
          ],
        },
        'Accent colour',
      )
      return
    }
    raisedTo.current = null
    setHue(Math.round(hue) % 360)
  }

  const base = system.overrides?.type?.base ?? TYPE_BASE_PX

  return (
    <Stack gap={6}>
      <Stack gap={4}>
        <Heading level={3} size="md">
          Colour
        </Heading>
        <SliderField
          spot="accent"
          label="Accent colour"
          description="The colour of the main buttons, links and focus."
          value={palette.accentHue}
          min={0}
          max={359}
          step={1}
          format={hueWords}
          onChange={(hue) => setHue(hue, 'design:accent')}
        />
        <AccentSample system={system} palette={palette} />
        <FormField
          label="Match a colour you have"
          description="Pick or paste your brand colour, and its hue becomes the accent. To use the exact colour, pin it under More controls."
        >
          <ColorInput
            pickerLabel="Choose a colour to match"
            {...(matched === undefined ? {} : { value: matched })}
            onChange={match}
          />
        </FormField>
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
