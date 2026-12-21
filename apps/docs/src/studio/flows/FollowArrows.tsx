import type { Project } from '@polymorph/project'
import { Command, type CommandItem } from '@polymorph/react-ui'
import { useSyncExternalStore } from 'react'

import { screenTitle } from '../screen/names'
import type { KeyCommand } from '../shell/commands'
import type { Keys } from '../shell/keys'
import { typingIn } from '../shell/keys'
import { useProject, useSetView, useView } from '../state/context'
import type { StudioView } from '../state/view-store'
import { canvasSelection, selectOnCanvas } from './canvas-selection'
import { arrowsFromFrame, arrowsIntoFrame, elementOf, elementWords, placeWords } from './flows'

/**
 * Following arrows by keyboard on the canvas. With a frame selected, F lists the arrows that
 * leave it and Shift with F the arrows that arrive at it; choosing one selects and shows the frame
 * at its other end. The list is a command palette, so a person can type to narrow a long one.
 */

/** Which way a key follows arrows from the selected frame, or `null` for another key. */
export function followKeyOf(keys: Keys, target: EventTarget | null): 'leave' | 'arrive' | null {
  if (keys.metaKey || keys.ctrlKey || keys.altKey || typingIn(target)) return null
  if (keys.key.toLowerCase() !== 'f') return null
  return keys.shiftKey ? 'arrive' : 'leave'
}

/** The arrows to follow from a frame, as the list offers them. */
export function followItems(
  project: Project,
  frameId: string,
  way: 'leave' | 'arrive',
  onFollow: (frame: string) => void,
): CommandItem[] {
  const frame = project.canvas.frames.find((each) => each.id === frameId)
  if (frame === undefined) return []
  if (way === 'leave') {
    const screen = project.screens[frame.screen]
    return arrowsFromFrame(project, frame).map(({ arrow, to }) => {
      const element = screen === undefined ? undefined : elementOf(screen, arrow.from.element)
      const what = element === undefined ? 'An element' : elementWords(element)
      return {
        id: `${arrow.id}:${frame.id}`,
        label: `${what} opens ${placeWords(project, arrow.to)}`,
        disabled: to === null,
        ...(to === null ? { hint: 'Not on the canvas' } : {}),
        onSelect: () => {
          if (to !== null) onFollow(to.id)
        },
      }
    })
  }
  return arrowsIntoFrame(project, frame).map(({ arrow, from }) => {
    const source = project.screens[from.screen]
    const element = source === undefined ? undefined : elementOf(source, arrow.from.element)
    const what = element === undefined ? 'an element' : elementWords(element)
    return {
      id: `${arrow.id}:${from.id}`,
      label: `From ${source === undefined ? 'a screen' : screenTitle(source.name)}: ${what}`,
      onSelect: () => onFollow(from.id),
    }
  })
}

export interface FollowArrowsProps {
  project: Project
  /** The frame the arrows are followed from, by id. */
  frame: string | null
  /** The arrows listed: those that leave the frame, or those that arrive at it; `null` is closed. */
  way: 'leave' | 'arrive' | null
  onClose: () => void
  /** Selects and shows the frame at the arrow's other end. */
  onFollow: (frame: string) => void
}

/** The list of arrows to follow from the selected frame. */
export function FollowArrows({ project, frame, way, onClose, onFollow }: FollowArrowsProps) {
  const items =
    frame === null || way === null
      ? []
      : followItems(project, frame, way, (target) => {
          onClose()
          onFollow(target)
        })
  return (
    <Command
      open={frame !== null && way !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      label={way === 'arrive' ? 'Arrows that arrive here' : 'Arrows that leave here'}
      placeholder={way === 'arrive' ? 'Go to where an arrow starts' : 'Follow an arrow'}
      emptyMessage={
        way === 'arrive' ? 'No arrow arrives at this frame.' : 'No arrow leaves this frame.'
      }
      items={items}
    />
  )
}

/** The frame selected on the canvas that arrows are followed from: the first frame selected. */
export const followedFrame = (view: StudioView): string | null =>
  canvasSelection(view).find((id) => id.startsWith('frm_')) ?? null

/** Which list is open, held apart from the view: what a key opens and the list closes. */
interface Following {
  way: 'leave' | 'arrive' | null
  listeners: Set<() => void>
}

const following: Following = { way: null, listeners: new Set() }

function follow(way: 'leave' | 'arrive' | null) {
  if (following.way === way) return
  following.way = way
  for (const listener of following.listeners) listener()
}

const subscribe = (listener: () => void) => {
  following.listeners.add(listener)
  return () => following.listeners.delete(listener)
}

/**
 * F and Shift with F on the canvas: opens the list of the arrows that leave the selected frame,
 * or that arrive at it. It leaves the key alone while the person types, while the system sheet is
 * on show, and while no frame is selected on the canvas.
 */
export const FOLLOW_KEYS: KeyCommand = {
  id: 'follow-arrows',
  run(keys, target, slot) {
    const way = followKeyOf(keys, target)
    if (way === null || slot.view.area !== 'screens') return false
    if (followedFrame(slot.view) === null) return false
    follow(way)
    return true
  },
}

export interface FollowArrowsHostProps {
  /** Brings a frame into view on the canvas once it is selected, where the canvas offers it. */
  onShow?: (frame: string) => void
}

/**
 * The list `FOLLOW_KEYS` opens, drawn once on the page inside Studio's provider. Choosing an
 * arrow selects the frame at its other end on the canvas and asks the canvas to show it.
 */
export function FollowArrowsHost({ onShow }: FollowArrowsHostProps) {
  const project = useProject()
  const view = useView()
  const setView = useSetView()
  const way = useSyncExternalStore(subscribe, () => following.way)
  if (project === null) return null
  return (
    <FollowArrows
      project={project}
      frame={followedFrame(view)}
      way={way}
      onClose={() => follow(null)}
      onFollow={(frame) => {
        setView(selectOnCanvas([frame]))
        onShow?.(frame)
      }}
    />
  )
}
