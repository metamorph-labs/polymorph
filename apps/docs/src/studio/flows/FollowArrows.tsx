import type { Project } from '@polymorph/project'
import { Command, type CommandItem } from '@polymorph/react-ui'

import type { Keys } from '../shell/keys'
import { typingIn } from '../shell/keys'
import { screenTitle } from '../screen/names'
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
