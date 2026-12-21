import type { Place, Project, Screen } from '@polymorph/project'
import type { ComponentType } from 'react'

import { BlockSection, showsBlockSection } from '../blocks/BlockSection'
import { AdjustSection, showsAdjust } from '../oneoff/AdjustSection'
import type { StudioSlotProps } from '../shell/slots'
import { ScreenSystemSection, showsScreenSystem } from './system/ScreenSystemSection'

/**
 * The sections the inspector draws after its own fields, in this list's order. Each says when it
 * shows for what is inspected, and draws its own heading, at level 4.
 */

/** What the inspector shows: the screen, and what of it is selected, each with its place. */
export interface Inspected {
  screen: Screen
  /** The selected elements and placed blocks, in the order selected; empty for the screen. */
  ids: readonly string[]
  /** Each selected node with its place in the screen's tree, in the same order. */
  places: readonly Place[]
}

/** What a section is drawn with: what every slot is handed, and what is inspected. */
export interface InspectorSectionProps extends StudioSlotProps {
  selection: Inspected
}

export interface InspectorSection {
  /** A name for the section, unique in the list. */
  id: string
  /** Whether the section shows. `selection.ids` is empty while the screen itself is inspected. */
  when: (selection: Inspected, project: Project) => boolean
  Section: ComponentType<InspectorSectionProps>
}

/** The screen's system, and its copies: for the screen itself. */
export const SCREEN_SYSTEM_SECTION: InspectorSection = {
  id: 'screen-system',
  when: showsScreenSystem,
  Section: ScreenSystemSection,
}

/** Save as block for elements, and where a placed block is placed, with Detach. */
export const BLOCK_SECTION: InspectorSection = {
  id: 'block',
  when: showsBlockSection,
  Section: BlockSection,
}

/** Corners, padding, density and tone beyond a member's own props, which ask the one-off question. */
export const ADJUST_SECTION: InspectorSection = {
  id: 'adjust',
  when: showsAdjust,
  Section: AdjustSection,
}

export const INSPECTOR_SECTIONS: InspectorSection[] = [
  SCREEN_SYSTEM_SECTION,
  BLOCK_SECTION,
  ADJUST_SECTION,
]
