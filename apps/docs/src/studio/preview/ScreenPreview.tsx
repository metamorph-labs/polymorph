import type { Project } from '@polymorph/project'
import {
  Alert,
  Button,
  EmptyState,
  FormField,
  Inline,
  SegmentedControl,
  Popover,
  Select,
  Stack,
} from '@polymorph/react-ui'
import { useMemo, useState, type ReactNode, type Ref } from 'react'

import { FitMarks } from '../../harness/studio/FitMarks'
import {
  DEVICES,
  ScreenFrame,
  type Device,
  type FrameDrawn,
  type FrameRequest,
  type ScreenFrameHandle,
  type ScreenFrameProps,
} from '../../harness/studio/ScreenFrame'
import type { FrameFault, FrameFit } from '../../screen/protocol'
import { screenTitle } from '../screen/names'
import { FitList, fitMarks } from '../views/FitList'
import { ViewSwitches } from '../views/ViewSwitches'
import { ViewsNotice } from '../views/ViewsNotice'
import { frameViews, measuresFit, type ScreenViews } from '../views/views'
import { pairingOf, pairingSheet, screenAssets, screenBlocks, systemFonts } from './request'

/**
 * One screen of the project, drawn live under the project's own system, with the switches a
 * designer looks at it through: which screen, which state, which device, light or dark, which way
 * it reads, and the views of it (`views/`): colour vision, text size, language, reduced motion and
 * forced colours. While a view makes text larger or words longer, the text that does not fit is
 * listed and marked over the screen.
 *
 * What the preview shows is view state, which Studio keeps apart from the project: the caller
 * holds it (`view`) and is told each change (`onViewChange`). The screen is drawn in a sandboxed
 * frame (`ScreenFrame`). A change to the system or the palette swaps the frame's theme sheet and
 * draws nothing again. A change to the screen draws it again, and a member keeps what a person
 * typed into it.
 */

export type PreviewMode = 'light' | 'dark'
export type PreviewDirection = 'ltr' | 'rtl'

/** How the preview looks at the project. None of it is saved in the project. */
export interface PreviewView {
  /** The screen shown, by id. The project's first screen when absent or gone. */
  screen: string | null
  /** The state it is shown in, by id. The screen's first state when absent or gone. */
  state: string | null
  device: Device
  mode: PreviewMode
  dir: PreviewDirection
  /** The views the screen is seen through. The preview offers no views when absent. */
  views?: ScreenViews
}

/** The view a project opens in: its first screen, in its first state, on a phone, in light. */
export function defaultPreviewView(project: Project): PreviewView {
  return {
    screen: project.manifest.screens[0] ?? null,
    state: null,
    device: 'phone',
    mode: 'light',
    dir: 'ltr',
  }
}

/** The button that opens the other ways to look at the screen. */
export const VIEW_MENU = 'See it as'

export interface ScreenPreviewProps {
  project: Project
  view: PreviewView
  onViewChange: (view: PreviewView) => void
  /** How the screen fits the space it is given: to its width, or to its width and height. */
  fit?: 'width' | 'contain'
  /** Each time the frame has drawn or patched what it was sent. */
  onDrawn?: (drawn: FrameDrawn) => void
  /** After each drawing: what the frame could not draw, empty when it drew everything. */
  onFaults?: (faults: FrameFault[]) => void
  /** The frame, for a caller that reads a computed value from it or takes a picture of it. */
  frameRef?: Ref<ScreenFrameHandle>
  /** Said under the screen in place of its device and width. */
  note?: string
  /** How tall the frame is: the device's window when absent, or as tall as the page (`page`). */
  height?: ScreenFrameProps['height']
  /** Where each element is, each time the frame says. */
  onLayout?: ScreenFrameProps['onLayout']
  /** What the caller draws over the frame, at its scale: Studio's marks. */
  overlay?: ScreenFrameProps['overlay']
  /** A control at the start of the row of switches: the way back to the canvas. */
  leading?: ReactNode
  /** More switches, at the end of the row of switches. */
  controls?: ReactNode
  /** What the empty state offers while the project has no screen: a way to add one. */
  emptyAction?: ReactNode
  /** A control drawn just after the screen's switch: a way to add a screen. */
  screenAction?: ReactNode
  /** Selects an element of the screen, by its lasting id: a text listed as not fitting. */
  onSelectElement?: (element: string) => void
}

const DEVICE_NAMES: Record<Device, string> = {
  phone: 'Phone',
  tablet: 'Tablet',
  desktop: 'Desktop',
}

const DEVICE_OPTIONS = (Object.keys(DEVICE_NAMES) as Device[]).map((device) => ({
  value: device,
  label: DEVICE_NAMES[device],
}))

const MODE_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const DIRECTION_OPTIONS = [
  { value: 'ltr', label: 'Left to right' },
  { value: 'rtl', label: 'Right to left' },
]

const isDevice = (value: string): value is Device => Object.hasOwn(DEVICE_NAMES, value)

export function ScreenPreview({
  project,
  view,
  onViewChange,
  fit: fitTo = 'width',
  onDrawn,
  onFaults,
  note,
  frameRef,
  height,
  onLayout,
  overlay,
  leading,
  controls,
  emptyAction,
  screenAction,
  onSelectElement,
}: ScreenPreviewProps) {
  const has = (id: string | null): id is string => id !== null && project.screens[id] !== undefined
  // The screen shown: the one the view names, else the project's first.
  const screenId = has(view.screen) ? view.screen : project.manifest.screens.find(has)
  const screen = screenId === undefined ? null : (project.screens[screenId] ?? null)
  // The state it is shown in: the one the view names, else the screen's first.
  const stateId = screen?.states?.some((state) => state.id === view.state)
    ? (view.state ?? undefined)
    : screen?.states?.[0]?.id
  const pairing = screen === null ? project.manifest.main : pairingOf(project, screen)
  const system = project.systems[pairing.system]

  const sheet = useMemo(
    () => pairingSheet(project.systems, project.palettes, pairing),
    [project.systems, project.palettes, pairing],
  )
  const fonts = useMemo(
    () => (system === undefined ? [] : systemFonts(project.assets, project.files, system)),
    [project.assets, project.files, system],
  )
  const blocks = useMemo(
    () => (screen === null ? {} : screenBlocks(project.blocks, screen)),
    [project.blocks, screen],
  )
  const assets = useMemo(
    () => (screen === null ? {} : screenAssets(project.files, screen, blocks)),
    [project.files, screen, blocks],
  )
  const sent = useMemo(() => frameViews(view.views), [view.views])
  const request = useMemo<FrameRequest | null>(
    () =>
      screen === null || !('css' in sheet)
        ? null
        : {
            screen: screen as unknown as Record<string, unknown>,
            blocks,
            assets,
            pairing,
            themeCSS: sheet.css,
            fonts,
            mode: view.mode,
            dir: view.dir,
            ...(stateId === undefined ? {} : { state: stateId }),
            ...(sent === undefined ? {} : { views: sent }),
          },
    [screen, sheet, blocks, assets, pairing, fonts, view.mode, view.dir, stateId, sent],
  )

  // What the frame could not draw, for the screen it was drawn for.
  const [faults, setFaults] = useState<{ screen: string; faults: FrameFault[] } | null>(null)
  // The text that does not fit, as the frame last measured it, for the screen it measured.
  const [fit, setFit] = useState<{ screen: string; fit: FrameFit[] } | null>(null)

  if (screen === null) {
    return (
      <EmptyState
        icon="document"
        title="No screens yet"
        description="Add a screen to your project and it shows up here, drawn with your system."
        {...(emptyAction === undefined ? {} : { action: emptyAction })}
      />
    )
  }

  const screens = project.manifest.screens.flatMap((id) => {
    const each = project.screens[id]
    return each === undefined ? [] : [each]
  })
  const states = screen.states ?? []
  const state = states.find((each) => each.id === stateId) ?? null
  const change = (next: Partial<PreviewView>) => onViewChange({ ...view, ...next })
  const shown = faults !== null && faults.screen === screen.id ? faults.faults : []
  const views = view.views
  const measured =
    views !== undefined && measuresFit(views) && fit !== null && fit.screen === screen.id
      ? fit.fit
      : null
  const device = DEVICE_NAMES[view.device]
  const title = screenTitle(screen.name)
  const where = state === null ? title : `${title}, ${state.name}`

  return (
    <Stack gap={6}>
      {/* One row, so the screen has the height. Under it is room for a selected element's name. Each control's value says what it is; its name is
          for a screen reader. */}
      <Inline gap={2} align="center" wrap>
        {leading}
        <Select
          size="sm"
          aria-label="Screen"
          value={screen.id}
          onChange={(next) => change({ screen: next, state: null })}
          options={screens.map((each) => ({ value: each.id, label: screenTitle(each.name) }))}
        />
        {screenAction}
        {states.length > 0 && state !== null ? (
          <Select
            size="sm"
            aria-label="State"
            value={state.id}
            onChange={(next) => change({ state: next })}
            options={states.map((each) => ({ value: each.id, label: each.name }))}
          />
        ) : null}
        <Select
          size="sm"
          aria-label="Device"
          value={view.device}
          onChange={(next) => {
            if (next !== null && isDevice(next)) change({ device: next })
          }}
          options={DEVICE_OPTIONS}
        />
        <Popover
          label="How the screen is shown"
          align="end"
          trigger={
            <Button variant="ghost" tone="neutral" size="sm" icon="visible" label={VIEW_MENU} />
          }
        >
          <Stack gap={4}>
            <FormField label="Light or dark">
              <SegmentedControl
                size="sm"
                label="Light or dark"
                value={view.mode}
                onChange={(next) => change({ mode: next === 'dark' ? 'dark' : 'light' })}
                options={MODE_OPTIONS}
              />
            </FormField>
            <FormField label="Reading direction">
              <SegmentedControl
                size="sm"
                label="Reading direction"
                value={view.dir}
                onChange={(next) => change({ dir: next === 'rtl' ? 'rtl' : 'ltr' })}
                options={DIRECTION_OPTIONS}
              />
            </FormField>
            {views === undefined ? null : (
              <ViewSwitches views={views} onChange={(next) => change({ views: next })} />
            )}
          </Stack>
        </Popover>
        {controls}
      </Inline>
      {views === undefined ? null : (
        <ViewsNotice views={views} onChange={(next) => change({ views: next })} />
      )}
      {'fault' in sheet ? (
        <Alert tone="warning" title="This look can’t be drawn yet">
          {`You’re seeing the last look that worked. ${sheet.fault}`}
        </Alert>
      ) : null}
      {shown.length > 0 ? (
        <Alert tone="warning" title="Some parts of this screen can’t be drawn">
          {shown.length === 1
            ? `One part shows a note in its place: ${shown[0]?.message ?? ''}`
            : `${String(shown.length)} parts show a note in their place. The first: ${shown[0]?.message ?? ''}`}
        </Alert>
      ) : null}
      {measured === null ? null : (
        <FitList
          project={project}
          screen={screen}
          fit={measured}
          {...(onSelectElement === undefined ? {} : { onSelect: onSelectElement })}
        />
      )}
      <ScreenFrame
        ref={frameRef}
        request={request}
        device={view.device}
        fit={fitTo}
        {...(height === undefined ? {} : { height })}
        title={`${where}, on a ${device.toLowerCase()}`}
        label={note ?? `${device}, ${String(DEVICES[view.device].width)} pixels wide`}
        onDrawn={onDrawn}
        onLayout={(next) => {
          setFit(next.fit === undefined ? null : { screen: screen.id, fit: next.fit })
          onLayout?.(next)
        }}
        overlay={
          measured === null || measured.length === 0
            ? overlay
            : (frame) => (
                <>
                  {overlay?.(frame)}
                  <FitMarks scale={frame.scale} marks={fitMarks(measured)} />
                </>
              )
        }
        onFaults={(next) => {
          setFaults({ screen: screen.id, faults: next })
          onFaults?.(next)
        }}
      />
    </Stack>
  )
}
