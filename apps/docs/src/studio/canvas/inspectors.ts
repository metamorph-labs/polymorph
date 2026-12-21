import type { Project } from '@polymorph/project'
import type { ComponentType } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { ArrowInspector } from '../flows/ArrowInspector'
import { NoteInspector } from '../notes/NoteInspector'
import { ArrangeSection, showsArrange } from './ArrangeSection'
import { FrameInspector } from './FrameInspector'
import { GroupInspector } from './GroupInspector'

/**
 * The places other parts of Studio fill in the inspector while the canvas is on show: the end
 * panel shows what is selected on the canvas.
 *
 * One thing selected is drawn by the inspector of its kind, which is handed what every slot is
 * handed and the thing's id under the kind's name: a frame (`frame`), a group (`group`), a note
 * (`note`) or a flow arrow (`arrow`). An arrow's inspector is also handed `onShowStart`, which
 * opens the screen an arrow starts on with the element it starts from selected. A kind with no
 * inspector shows its name alone.
 *
 * After it, or for several things selected, the inspector draws each section of
 * `CANVAS_SECTIONS` whose `when` holds, in the list's order, each after a separator: lining frames
 * up and spacing them evenly, for one.
 *
 * Each draws its own heading at level 3, as the inspector of a screen does, and changes the
 * project only through `dispatch`, as one labelled step.
 */
export interface CanvasInspectors {
  frame: ComponentType<StudioSlotProps & { frame: string }>
  group: ComponentType<StudioSlotProps & { group: string }>
  note?: ComponentType<StudioSlotProps & { note: string }>
  arrow?: ComponentType<
    StudioSlotProps & { arrow: string; onShowStart?: (screen: string, element: string) => void }
  >
}

export const CANVAS_INSPECTORS: CanvasInspectors = {
  frame: FrameInspector,
  group: GroupInspector,
  note: NoteInspector,
  arrow: ArrowInspector,
}

/** What a canvas section is drawn with: what every slot is handed, and what is selected. */
export interface CanvasSectionProps extends StudioSlotProps {
  /** The ids selected on the canvas, in the order they were selected. */
  selection: readonly string[]
}

export interface CanvasSection {
  /** A name for the section, unique in the list. */
  id: string
  when: (selection: readonly string[], project: Project) => boolean
  Section: ComponentType<CanvasSectionProps>
}

/** Lining up, spacing evenly and grouping, for two frames or more. */
export const ARRANGE_SECTION: CanvasSection = {
  id: 'arrange',
  when: showsArrange,
  Section: ArrangeSection,
}

export const CANVAS_SECTIONS: CanvasSection[] = [ARRANGE_SECTION]
