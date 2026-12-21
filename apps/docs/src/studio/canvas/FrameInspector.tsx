import type { Frame, FrameField, Operation } from '@polymorph/project'
import {
  Button,
  Collapsible,
  FormField,
  Grid,
  Heading,
  Inline,
  Menu,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { DEVICES } from '../../harness/studio/ScreenFrame'
import { screenTitle } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import { removeFromCanvas } from './arrange'
import { FRAME_ACTIONS } from './frame-actions'
import { besideEntries } from './FrameMenu'
import { openFrame } from './open'
import { arrange } from './run'
import { deviceWords, frameName, quoted } from './words'

/**
 * The inspector of one frame on the canvas: the screen it shows and how it shows it (its device,
 * state, light or dark, direction and system), where it is, and what can be done with it: open
 * its screen, show it beside itself another way, take it off the canvas, and what other parts of
 * Studio add to a frame's menu. A change is one step of undo; a number typed in place is one step
 * however many characters it takes.
 */

const SIZES = [
  { value: 'phone', label: 'Phone' },
  { value: 'tablet', label: 'Tablet' },
  { value: 'desktop', label: 'Desktop' },
  { value: 'other', label: 'Other' },
] as const

type SizeName = (typeof SIZES)[number]['value']

function sizeName(frame: Frame): SizeName {
  const named = (['phone', 'tablet', 'desktop'] as const).find(
    (device) => DEVICES[device].width === frame.width && DEVICES[device].height === frame.height,
  )
  return named ?? 'other'
}

export function FrameInspector({ frame: id, ...slot }: StudioSlotProps & { frame: string }) {
  const { project, writable, setView } = slot
  const frame = project.canvas.frames.find((each) => each.id === id)
  if (frame === undefined) return null
  const screen = project.screens[frame.screen]
  const states = screen?.states ?? []
  const shownState = frame.state ?? states[0]?.id
  const name = frameName(project, frame)

  /** Sets fields of the frame as one step; a value of `undefined` leaves the field out. */
  const set = (fields: Partial<Record<FrameField, unknown>>, label: string, tag?: string) => {
    const ops: Operation[] = (Object.entries(fields) as [FrameField, unknown][]).map(
      ([field, value]) => ({
        type: 'frame.set',
        id: frame.id,
        field,
        ...(value === undefined ? {} : { value }),
      }),
    )
    arrange(slot, { ok: true, ops, label }, tag === undefined ? {} : { tag })
  }

  const actions = FRAME_ACTIONS.filter((action) => action.when?.(frame, project) ?? true)
  const beside = besideEntries(slot, frame)

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          {name}
        </Heading>
        <Text size="sm" tone="secondary">
          {`A frame of ${screen === undefined ? 'a missing screen' : quoted(screenTitle(screen.name))}, on a ${deviceWords(frame.width)}.`}
        </Text>
      </Stack>
      <Inline gap={2} wrap>
        <Button
          variant="soft"
          size="sm"
          label="Open the screen"
          disabled={screen === undefined}
          onClick={() => openFrame(setView, frame)}
        />
        {beside.length === 0 ? null : (
          <Menu
            trigger={
              <Button
                variant="outline"
                tone="neutral"
                size="sm"
                label="Show beside it"
                trailingIcon="down"
                disabled={!writable}
              />
            }
            items={beside}
          />
        )}
      </Inline>
      <FormField label="Screen">
        <Select
          size="sm"
          value={frame.screen}
          disabled={!writable}
          options={project.manifest.screens.flatMap((screenId) => {
            const each = project.screens[screenId]
            return each === undefined ? [] : [{ value: each.id, label: screenTitle(each.name) }]
          })}
          onChange={(next) => {
            if (next === null || next === frame.screen) return
            const target = project.screens[next]
            set(
              { screen: next, state: undefined },
              `Show ${quoted(target === undefined ? 'another screen' : screenTitle(target.name))} in the frame`,
            )
          }}
        />
      </FormField>
      <FormField label="Device">
        <SegmentedControl
          size="sm"
          label="Device"
          value={sizeName(frame)}
          disabled={!writable}
          options={SIZES.map(({ value, label }) => ({ value, label }))}
          onChange={(next) => {
            if (next === 'other' || next === sizeName(frame)) return
            const size = DEVICES[next as Exclude<SizeName, 'other'>]
            set({ width: size.width, height: size.height }, `Show ${quoted(name)} on a ${next}`)
          }}
        />
      </FormField>
      <Grid columns={2} gap={3}>
        <FormField label="Width">
          <NumberInput
            size="sm"
            value={frame.width}
            min={120}
            max={4096}
            disabled={!writable}
            onChange={(next) => {
              if (next !== null && next !== frame.width) {
                set(
                  { width: Math.round(next) },
                  `Make ${quoted(name)} ${String(Math.round(next))} wide`,
                  `frame:${frame.id}:width`,
                )
              }
            }}
          />
        </FormField>
        <FormField label="Height">
          <NumberInput
            size="sm"
            value={frame.height}
            min={120}
            max={8192}
            disabled={!writable}
            onChange={(next) => {
              if (next !== null && next !== frame.height) {
                set(
                  { height: Math.round(next) },
                  `Make ${quoted(name)} ${String(Math.round(next))} tall`,
                  `frame:${frame.id}:height`,
                )
              }
            }}
          />
        </FormField>
      </Grid>
      {states.length > 1 ? (
        <FormField label="State">
          <Select
            size="sm"
            value={shownState ?? ''}
            disabled={!writable}
            options={states.map((state) => ({ value: state.id, label: state.name }))}
            onChange={(next) => {
              if (next === shownState) return
              const state = states.find((each) => each.id === next)
              set(
                { state: next === states[0]?.id ? undefined : next },
                `Show ${quoted(name)} in ${quoted(state?.name ?? 'another state')}`,
              )
            }}
          />
        </FormField>
      ) : null}
      <FormField label="Light or dark">
        <SegmentedControl
          size="sm"
          label="Light or dark"
          value={frame.mode ?? 'light'}
          disabled={!writable}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          onChange={(next) => {
            if (next === (frame.mode ?? 'light')) return
            set({ mode: next === 'dark' ? 'dark' : undefined }, `Show ${quoted(name)} in ${next}`)
          }}
        />
      </FormField>
      <Collapsible label="More ways to show it">
        <Stack gap={4}>
          <FormField label="Reading direction">
            <SegmentedControl
              size="sm"
              label="Reading direction"
              value={frame.dir ?? 'ltr'}
              disabled={!writable}
              options={[
                { value: 'ltr', label: 'Left to right' },
                { value: 'rtl', label: 'Right to left' },
              ]}
              onChange={(next) => {
                if (next === (frame.dir ?? 'ltr')) return
                set(
                  { dir: next === 'rtl' ? 'rtl' : undefined },
                  `Show ${quoted(name)} ${next === 'rtl' ? 'right to left' : 'left to right'}`,
                )
              }}
            />
          </FormField>
          <FormField label="System" description="A frame can wear another system, to compare.">
            <Select
              size="sm"
              value={
                frame.theme === undefined ? '' : `${frame.theme.system}/${frame.theme.palette}`
              }
              emptyOption="Same as the screen"
              disabled={!writable}
              options={Object.values(project.systems).flatMap((system) =>
                Object.keys(project.palettes).map((palette) => ({
                  value: `${system.name}/${palette}`,
                  label: `${system.name}, ${palette}`,
                })),
              )}
              onChange={(next) => {
                const [system, palette] = (next ?? '').split('/')
                set(
                  {
                    theme:
                      system === undefined || palette === undefined || next === ''
                        ? undefined
                        : { system, palette },
                  },
                  next === '' || next === null
                    ? `Show ${quoted(name)} in its screen’s system`
                    : `Show ${quoted(name)} in ${system ?? ''}`,
                )
              }}
            />
          </FormField>
          <Grid columns={2} gap={3}>
            <FormField label="Across">
              <NumberInput
                size="sm"
                value={frame.x}
                disabled={!writable}
                onChange={(next) => {
                  if (next !== null && next !== frame.x)
                    set({ x: Math.round(next) }, `Move ${quoted(name)}`, `frame:${frame.id}:x`)
                }}
              />
            </FormField>
            <FormField label="Down">
              <NumberInput
                size="sm"
                value={frame.y}
                disabled={!writable}
                onChange={(next) => {
                  if (next !== null && next !== frame.y)
                    set({ y: Math.round(next) }, `Move ${quoted(name)}`, `frame:${frame.id}:y`)
                }}
              />
            </FormField>
          </Grid>
        </Stack>
      </Collapsible>
      <Inline gap={2} wrap>
        {actions.map((action) => (
          <Button
            key={action.id}
            variant="outline"
            tone="neutral"
            size="sm"
            label={action.label}
            onClick={() => action.run(frame, slot)}
          />
        ))}
        <Button
          variant="ghost"
          tone="danger"
          size="sm"
          icon="remove"
          label="Take off the canvas"
          disabled={!writable}
          onClick={() => arrange(slot, removeFromCanvas(project, [frame.id]))}
        />
      </Inline>
    </Stack>
  )
}
