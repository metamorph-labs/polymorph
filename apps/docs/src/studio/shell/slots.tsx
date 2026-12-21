import type { Project, ProjectRegistry } from '@polymorph/project'
import { EmptyState } from '@polymorph/react-ui'
import type { ComponentType } from 'react'

import { Canvas } from '../../harness/studio/Canvas'
import type { Dispatch } from '../state/context'
import type { StudioView } from '../state/view-store'

/**
 * The places on Studio's page whose contents are drawn by parts of their own: the body of the
 * design panel, and the Canvas and Screen areas under the bar. The page hands each the open project and the means
 * to change it, and draws them only while a project is open.
 *
 * Each also reads the same through the hooks in `state/context.tsx` (`useProject`, `useView`,
 * `useDispatch`, `useSetView`, `useSession`), which a part deep inside it uses instead of props.
 */
export interface StudioSlotProps {
  /** The open project, as the core holds it. Never changed in place: a change is dispatched. */
  project: Project
  /** Whether this tab may change the project; a tab that only reads it may not. */
  writable: boolean
  /**
   * Applies a labelled group of operations as one step of undo. A group that continues one edit,
   * such as a slider being dragged, passes the same `tag` each time, and the steps merge.
   */
  dispatch: Dispatch
  /** What a person is looking at: the selection by id, the canvas, the device, mode and state. */
  view: StudioView
  setView: (change: Partial<StudioView>) => void
  /** The vocabulary the project's screens are checked against. */
  registry: ProjectRegistry
}

/** What the design panel holds: the system's controls. */
export type DesignSlot = ComponentType<StudioSlotProps>

/** What the Canvas area shows: every frame of the project's canvas. */
export type CanvasSlot = ComponentType<StudioSlotProps>

/** What the Screen area shows: the preview of one of the project's screens. */
export type PreviewSlot = ComponentType<StudioSlotProps>

/** The design panel's body until the system's controls are joined to it. */
export function DesignPlaceholder() {
  return (
    <EmptyState
      icon="droplet"
      headingLevel={3}
      title="Your design system goes here"
      description="This panel will hold your colours, type, corners and spacing, with the simple choices first. Every screen follows what you set here."
    />
  )
}

/** The preview area until the preview is joined to it: an empty canvas. */
export function PreviewPlaceholder() {
  return (
    <Canvas
      label="Screens"
      description="Drag the canvas, scroll or use the arrow keys to move around. Scroll with Control or Command held, or press plus and minus, to zoom. Press zero to return to 100%."
      zoomLabel="Zoom"
    />
  )
}
