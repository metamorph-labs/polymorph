import type { Frame, Pairing, Project } from '@polymorph/project'
import { Button, Menu, type MenuEntry, type MenuLeafEntry } from '@polymorph/react-ui'

import { modifier } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import { DEVICE_WIDTHS } from '../state/view-store'
import { DEVICES } from '../../harness/studio/ScreenFrame'
import {
  duplicateFrames,
  groupFrames,
  removeFromCanvas,
  showBeside,
  ungroupFrames,
  type Beside,
} from './arrange'
import { FRAME_ACTIONS } from './frame-actions'
import { openFrame } from './open'
import { arrange } from './run'
import { groupOf } from './selection'
import { canvasSpace } from './space'
import { frameName } from './words'

/**
 * A frame's menu: open its screen, show it beside itself another way (another device, state, mode,
 * direction or system), duplicate it, group it, take it off the canvas, and what other parts of
 * Studio add (`frame-actions.ts`). The canvas draws it over the selected frame's top right corner,
 * and the frame inspector offers "Show beside it" as a menu of its own.
 */

const DEVICE_WORDS = { phone: 'phone', tablet: 'tablet', desktop: 'desktop' } as const
const DEVICE_LABELS = { phone: 'Phone', tablet: 'Tablet', desktop: 'Desktop' } as const

/** The other ways a frame's screen can be shown beside it, as the menu lists them. */
export function besideEntries(slot: StudioSlotProps, frame: Frame): MenuLeafEntry[] {
  const { project } = slot
  const show = (beside: Beside) => () =>
    arrange(slot, showBeside(project, frame.id, beside, canvasSpace(project)))
  const screen = project.screens[frame.screen]
  const sizes = (Object.keys(DEVICE_WIDTHS) as (keyof typeof DEVICE_WIDTHS)[])
    .filter((device) => DEVICE_WIDTHS[device] !== frame.width)
    .map((device): MenuLeafEntry => ({
      label: DEVICE_LABELS[device],
      onSelect: show({ kind: 'size', ...DEVICES[device], words: DEVICE_WORDS[device] }),
    }))
  const shownState = frame.state ?? screen?.states?.[0]?.id
  const states = (screen?.states ?? [])
    .filter((state) => state.id !== shownState)
    .map((state): MenuLeafEntry => ({
      label: state.name,
      onSelect: show({ kind: 'state', state: state.id }),
    }))
  const looks: MenuLeafEntry[] = [
    frame.mode === 'dark'
      ? { label: 'Light', onSelect: show({ kind: 'mode', mode: 'light' }) }
      : { label: 'Dark', onSelect: show({ kind: 'mode', mode: 'dark' }) },
    frame.dir === 'rtl'
      ? { label: 'Left to right', onSelect: show({ kind: 'dir', dir: 'ltr' }) }
      : { label: 'Right to left', onSelect: show({ kind: 'dir', dir: 'rtl' }) },
  ]
  const systems = otherPairings(project, frame).map(({ label, theme }): MenuLeafEntry => ({
    label,
    onSelect: show({ kind: 'theme', theme }),
  }))
  const part = (title: string, entries: MenuLeafEntry[]): MenuLeafEntry[] =>
    entries.length === 0 ? [] : [{ kind: 'label', label: title }, ...entries]
  const parts = [
    part('Device', sizes),
    part('State', states),
    part('Look', looks),
    part('System', systems),
  ].filter((each) => each.length > 0)
  return parts.flatMap((each, index) =>
    index === 0 ? each : [{ kind: 'separator' } as MenuLeafEntry, ...each],
  )
}

/**
 * The systems a frame could be shown in that it is not shown in now: each of the project's systems
 * with its own palette, or the project's main palette when the project lacks that one, and the
 * screen's own look when the frame wears another.
 */
export function otherPairings(
  project: Project,
  frame: Frame,
): { label: string; theme: Pairing | null }[] {
  const screen = project.screens[frame.screen]
  const own = screen?.theme ?? project.manifest.main
  const worn = frame.theme ?? own
  const others = Object.values(project.systems).flatMap((system) => {
    if (system.name === worn.system) return []
    const palette =
      system.defaultPalette !== undefined && project.palettes[system.defaultPalette] !== undefined
        ? system.defaultPalette
        : project.manifest.main.palette
    return [{ label: system.name, theme: { system: system.name, palette } }]
  })
  return frame.theme === undefined
    ? others
    : [{ label: 'Screen’s own system', theme: null }, ...others]
}

/** Every entry of a frame's menu. */
export function frameEntries(slot: StudioSlotProps, frame: Frame): MenuEntry[] {
  const { project, view, setView } = slot
  const key = modifier()
  const selection = view.canvasSelection.includes(frame.id) ? view.canvasSelection : [frame.id]
  const grouped = groupOf(project, frame.id)
  const beside = besideEntries(slot, frame)
  const actions = FRAME_ACTIONS.filter((action) => action.when?.(frame, project) ?? true)
  return [
    { label: 'Open', kbd: 'Enter', onSelect: () => openFrame(setView, frame) },
    ...(beside.length === 0
      ? []
      : [{ kind: 'submenu' as const, label: 'Compare with', items: beside }]),
    {
      label: 'Duplicate',
      icon: 'duplicate',
      kbd: `${key}D`,
      onSelect: () => arrange(slot, duplicateFrames(project, selection, canvasSpace(project))),
    },
    grouped === undefined
      ? {
          label: 'Group',
          kbd: `${key}G`,
          onSelect: () => arrange(slot, groupFrames(project, selection)),
        }
      : {
          label: `Ungroup “${grouped.name}”`,
          onSelect: () => arrange(slot, ungroupFrames(project, [grouped.id])),
        },
    ...(actions.length === 0
      ? []
      : [
          { kind: 'separator' as const },
          ...actions.map((action) => ({
            label: action.label,
            onSelect: () => action.run(frame, slot),
          })),
        ]),
    { kind: 'separator' },
    {
      label: 'Remove from canvas',
      icon: 'remove',
      tone: 'danger',
      kbd: 'Delete',
      onSelect: () => arrange(slot, removeFromCanvas(project, selection)),
    },
  ]
}

export interface FrameMenuProps extends StudioSlotProps {
  frame: Frame
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/** The menu over the selected frame, behind a small button named for the frame. */
export function FrameMenu({ frame, open, onOpenChange, ...slot }: FrameMenuProps) {
  return (
    <Menu
      align="end"
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange === undefined ? {} : { onOpenChange })}
      trigger={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="overflow"
          label={`Actions for “${frameName(slot.project, frame)}”`}
        />
      }
      items={frameEntries(slot, frame)}
    />
  )
}
