import type { Project } from '@polymorph/project'
import type { ComponentType } from 'react'

import { BlockSection, showsBlockSection } from '../blocks/BlockSection'
import { AdjustSection, showsAdjust } from '../oneoff/AdjustSection'
import type { StudioSlotProps } from '../shell/slots'
import { ScreenSystemSection, showsScreenSystem } from './system/ScreenSystemSection'

/**
 * The sections the inspector draws after the selected element's own props, in order. Each says
 * when it shows, from the selection and the project, and draws with what every part of Studio is
 * handed and the selection.
 */

/** What a section draws with: the open project and its means of change, and the selection. */
export interface SectionProps extends StudioSlotProps {
  /** The lasting ids selected: screens, elements and placements, or an element inside a block. */
  selection: readonly string[]
}

export interface InspectorSection {
  id: string
  when: (selection: readonly string[], project: Project) => boolean
  Section: ComponentType<SectionProps>
}

/** The screen's system, and its copies. Shows for a selected screen, or with nothing selected. */
export const SCREEN_SYSTEM_SECTION: InspectorSection = {
  id: 'screen-system',
  when: showsScreenSystem,
  Section: ScreenSystemSection,
}

/** A placed block: where it is placed, and Detach. */
export const BLOCK_SECTION: InspectorSection = {
  id: 'block',
  when: showsBlockSection,
  Section: BlockSection,
}

/** Corners, padding, density and tone beyond the member's own props, which ask the one-off question. */
export const ADJUST_SECTION: InspectorSection = {
  id: 'adjust',
  when: showsAdjust,
  Section: AdjustSection,
}

export const SECTIONS: readonly InspectorSection[] = [
  SCREEN_SYSTEM_SECTION,
  BLOCK_SECTION,
  ADJUST_SECTION,
]
