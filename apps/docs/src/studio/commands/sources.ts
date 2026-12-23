import { duplicateScreen, type Operation } from '@polymorph/project'
import { toast, type MenuLeafEntry } from '@polymorph/react-ui'

import { faultWords } from '../blocks/words'
import { alignFrames, distributeFrames, type Alignment } from '../canvas/arrange'
import { FRAME_ACTIONS } from '../canvas/frame-actions'
import { besideEntries } from '../canvas/FrameMenu'
import { openFrame } from '../canvas/open'
import { arrange } from '../canvas/run'
import { only, selectedFrames } from '../canvas/selection'
import { playNow } from '../flows/PlayHost'
import { disconnectAgent, liveSnapshot } from '../live/store'
import { shownScreen, shownState } from '../screen/layers'
import { screenTitle } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import type { StudioView } from '../state/view-store'
import { VIEW_COMMANDS } from '../views/commands'
import {
  canvasViewCommands,
  GROUPS,
  hintFor,
  type CommandSource,
  type StudioCommand,
} from './search'

/**
 * The commands the search offers that have no key of their own: what a selected frame's menu
 * offers, lining frames up, the inspector's actions for a screen, the preview's switches, the
 * project's screens and the live agent. Each runs what the part that draws it runs.
 */

/** Lowers the first letter, for words put after others: "Show beside it on a phone". */
const lowered = (words: string) => `${words.charAt(0).toLowerCase()}${words.slice(1)}`

/** What the menu of the one frame selected on the canvas offers (`canvas/FrameMenu.tsx`). */
export const frameCommands: CommandSource = (slot) => {
  const { project, view, setView } = slot
  if (view.area !== 'canvas') return []
  const id = only(view.canvasSelection, 'frame')
  const frame = project.canvas.frames.find((each) => each.id === id)
  if (frame === undefined) return []
  let part = ''
  const beside = besideEntries(slot, frame).flatMap((entry: MenuLeafEntry): StudioCommand[] => {
    if (entry.kind === 'label') part = entry.label
    if (entry.kind !== undefined && entry.kind !== 'item') return []
    return [
      {
        id: `frame:beside:${part}:${entry.label}`,
        label: `Show beside it ${lowered(entry.label)}`,
        group: GROUPS.frame,
        words: ['variant', 'compare', 'copy', part],
        ...(slot.writable && entry.disabled !== true ? {} : { disabled: true }),
        run: entry.onSelect,
      },
    ]
  })
  const actions = FRAME_ACTIONS.filter((action) => action.when?.(frame, project) ?? true)
  return [
    {
      id: 'frame:open',
      label: 'Open its screen',
      group: GROUPS.frame,
      words: ['edit', 'go into', 'screen'],
      hint: 'Enter',
      run: () => openFrame(setView, frame),
    },
    ...beside,
    ...actions.map((action) => ({
      id: `frame:${action.id}`,
      label: action.label,
      group: GROUPS.frame,
      words: ['frame'],
      run: () => action.run(frame, slot),
    })),
  ]
}

/** Lining up the frames selected on the canvas, as the inspector's Line up does. */
const ALIGNMENTS: readonly { id: Alignment; label: string }[] = [
  { id: 'left', label: 'Line up their left edges' },
  { id: 'centre', label: 'Line up their centres' },
  { id: 'right', label: 'Line up their right edges' },
  { id: 'top', label: 'Line up their tops' },
  { id: 'middle', label: 'Line up their middles' },
  { id: 'bottom', label: 'Line up their bottoms' },
]

/** Lining up and spacing evenly the frames selected on the canvas (`canvas/ArrangeSection.tsx`). */
export const arrangeCommands: CommandSource = (slot) => {
  const { project, view, writable } = slot
  const frames = view.area === 'canvas' ? selectedFrames(project, view.canvasSelection) : []
  const selection = view.canvasSelection
  const words = ['align', 'arrange', 'frames']
  return [
    ...ALIGNMENTS.map(({ id, label }) => ({
      id: `canvas:align-${id}`,
      label,
      group: GROUPS.canvas,
      words,
      ...(writable && frames.length >= 2 ? {} : { disabled: true }),
      run: () => void arrange(slot, alignFrames(project, selection, id)),
    })),
    ...(['across', 'down'] as const).map((way) => ({
      id: `canvas:distribute-${way}`,
      label: `Space them evenly ${way}`,
      group: GROUPS.canvas,
      words: ['distribute', 'arrange', 'gap', 'frames'],
      ...(writable && frames.length >= 3 ? {} : { disabled: true }),
      run: () => void arrange(slot, distributeFrames(project, selection, way)),
    })),
  ]
}

/** The screen a copy adds, from the operations that add it. */
const addedScreen = (ops: readonly Operation[]): string | null => {
  const add = ops.find((op) => op.type === 'screen.add')
  return add?.type === 'screen.add' ? add.screen.id : null
}

/**
 * The inspector's actions for the screen on show (`inspector/flow/FlowSection.tsx`,
 * `inspector/system/ScreenSystemSection.tsx`): play from it and duplicate it.
 */
export const screenCommands: CommandSource = (slot) => {
  const { project, view, writable, dispatch, setView } = slot
  const screen = view.area === 'screens' ? shownScreen(project, view) : null
  const off = screen === null ? { disabled: true } : {}
  return [
    {
      id: 'screen:play',
      label: 'Play from this screen',
      group: GROUPS.screen,
      words: ['prototype', 'present', 'flow', 'try'],
      ...off,
      run: () => {
        if (screen === null) return
        const state = shownState(screen, view)
        playNow({ screen: screen.id, ...(state === null ? {} : { state: state.id }) })
      },
    },
    {
      id: 'screen:duplicate',
      label: 'Duplicate this screen',
      group: GROUPS.screen,
      words: ['copy', 'clone', 'page'],
      ...(writable ? off : { disabled: true }),
      run: () => {
        if (screen === null) return
        const built = duplicateScreen(project, screen.id, {})
        const result = built.ok
          ? dispatch(built.ops, { label: `Duplicate “${screenTitle(screen.name)}”` })
          : built
        if (!result.ok) {
          toast({ tone: 'info', title: faultWords(result.faults) })
          return
        }
        const added = built.ok ? addedScreen(built.ops) : null
        if (added !== null) setView({ screen: added, selection: [] })
      },
    },
  ]
}

/** One of the preview's switches: a value of the view, offered while it is not the one on show. */
function switchTo<K extends 'device' | 'mode' | 'dir' | 'pointer'>(
  slot: StudioSlotProps,
  key: K,
  value: StudioView[K],
  label: string,
  words: readonly string[],
): StudioCommand {
  const shown = slot.view.area === 'screens' && slot.view[key] !== value
  return {
    id: `screen:${key}-${String(value)}`,
    label,
    group: GROUPS.screen,
    words,
    ...(shown ? {} : { disabled: true }),
    run: () => slot.setView({ [key]: value }),
  }
}

/** The preview's switches: the device, light or dark, the direction, and trying the screen. */
export const previewCommands: CommandSource = (slot) => [
  switchTo(slot, 'device', 'phone', 'Show it on a phone', ['device', 'mobile', 'small', 'size']),
  switchTo(slot, 'device', 'tablet', 'Show it on a tablet', ['device', 'ipad', 'size']),
  switchTo(slot, 'device', 'desktop', 'Show it on a desktop', ['device', 'wide', 'size']),
  switchTo(slot, 'mode', 'light', 'Show it in light', ['mode', 'theme', 'day']),
  switchTo(slot, 'mode', 'dark', 'Show it in dark', ['mode', 'theme', 'night']),
  switchTo(slot, 'dir', 'rtl', 'Show it right to left', ['direction', 'rtl', 'arabic', 'hebrew']),
  switchTo(slot, 'dir', 'ltr', 'Show it left to right', ['direction', 'ltr']),
  switchTo(slot, 'pointer', 'try', 'Try it: use the screen as a person would', [
    'use',
    'interact',
    'press',
    'click',
  ]),
  switchTo(slot, 'pointer', 'select', 'Stop trying it, and select on the screen', [
    'pick',
    'choose',
    'stop trying',
  ]),
]

/** Every screen of the project, shown in the Screen area. */
export const screenListCommands: CommandSource = ({ project, view, setView }) =>
  project.manifest.screens.flatMap((id) => {
    const screen = project.screens[id]
    if (screen === undefined) return []
    const shown = view.area === 'screens' && shownScreen(project, view)?.id === id
    return [
      {
        id: `screens:${id}`,
        label: `Show “${screenTitle(screen.name)}”`,
        group: GROUPS.screens,
        words: ['screen', 'go to', 'open', 'page', screen.name],
        ...(shown ? { disabled: true } : {}),
        run: () => setView({ area: 'screens', screen: id, state: null, selection: [] }),
      },
    ]
  })

/** What the design panel shows: the system, or the screen's layers. */
export const panelCommands: CommandSource = ({ view, setView }) => {
  const open = (start: 'system' | 'screen') => () =>
    setView({ start, panels: { ...view.panels, design: true } })
  return [
    {
      id: 'panel:system',
      label: 'Show the system in the design panel',
      group: GROUPS.show,
      words: ['colours', 'colors', 'type', 'fonts', 'corners', 'spacing', 'theme', 'palette'],
      run: open('system'),
    },
    {
      id: 'panel:layers',
      label: 'Show the layers in the design panel',
      group: GROUPS.show,
      words: ['tree', 'elements', 'outline', 'insert', 'blocks'],
      run: open('screen'),
    },
  ]
}

/**
 * The views of the screens (`views/commands.ts`): each turns a view on or off, wherever Studio is,
 * with its key where it has one.
 */
export const viewCommands: CommandSource = ({ view, setView }) =>
  VIEW_COMMANDS.map((command) => {
    const hint = hintFor(command.id)
    return {
      id: `views:${command.id}`,
      label: command.label,
      group: GROUPS.views,
      words: ['see as', 'accessibility', 'simulate', 'preview'],
      ...(hint === undefined ? {} : { hint }),
      ...(command.id === 'view-off' && !VIEW_COMMANDS.some((each) => each.pressed(view.views))
        ? { disabled: true }
        : {}),
      run: () => setView({ views: command.next(view.views) }),
    }
  })

/** Ending the live agent's connection, while one is open. */
export const agentCommands: CommandSource = () => {
  const { status } = liveSnapshot()
  return status.kind === 'connected'
    ? [
        {
          id: 'agent:disconnect',
          label: `Disconnect ${status.agent}`,
          group: GROUPS.share,
          words: ['agent', 'ai', 'stop', 'end', 'live'],
          run: disconnectAgent,
        },
      ]
    : []
}

/**
 * The lists of commands with no key of their own, in the order the search lists them within a
 * group. A part of Studio with commands to offer adds a source here.
 */
export const COMMAND_SOURCES: CommandSource[] = [
  frameCommands,
  arrangeCommands,
  canvasViewCommands,
  screenCommands,
  previewCommands,
  panelCommands,
  viewCommands,
  screenListCommands,
  agentCommands,
]
