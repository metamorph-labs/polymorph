import type { Project } from '@polymorph/project'
import type { ComponentType } from 'react'

import { REGISTRY } from '../../registry'
import type { Inspected } from '../screen/layers'
import type { StudioSlotProps } from '../shell/slots'
import { BlockSection, showsBlockSection } from '../blocks/BlockSection'
import { MoveSection, showsMoveSection } from '../drag/MoveSection'
import { AdjustSection, showsAdjust } from '../oneoff/AdjustSection'
import { DataListSection } from './data/DataListSection'
import { DataSection } from './data/DataSection'
import { RepeatSection } from './data/RepeatSection'
import { FLOW_SECTION } from './flow/section'
import { dataProps, mayShowData } from './data/sources'
import { ShowInSection } from './states/ShowInSection'
import { StatesSection } from './states/StatesSection'
import { ScreenSystemSection, showsScreenSystem } from './system/ScreenSystemSection'
import { selectedElement } from './target'

/**
 * The sections the inspector draws after its own fields: the places other parts of Studio fill.
 * The inspector draws its own fields first (an element's props, or the screen's name and purpose),
 * then each section here whose `when` holds for the selection, in this list's order, each under
 * a separator. A section draws its own heading, at level 4, under the inspector's level 3 heading
 * that names what is inspected.
 *
 * A section changes the project only through `dispatch`, as one labelled step, and reads the view
 * through `view`, as every slot does.
 */

export type { Inspected }

/** What a section is drawn with: what every slot is handed, and what is inspected. */
export interface InspectorSectionProps extends StudioSlotProps {
  selection: Inspected
}

export interface InspectorSection {
  /** A name for the section, unique in the list. */
  id: string
  /**
   * Whether the section shows for this selection. `selection.ids` is empty while the screen
   * itself is inspected.
   */
  when: (selection: Inspected, project: Project) => boolean
  Section: ComponentType<InspectorSectionProps>
}

/** The screen's system, and its copies: for the screen itself. */
export const SCREEN_SYSTEM_SECTION: InspectorSection = {
  id: 'screen-system',
  when: showsScreenSystem,
  Section: ScreenSystemSection,
}

/** The screen's states, while the screen itself is inspected. */
export const STATES_SECTION: InspectorSection = {
  id: 'states',
  when: (selection) => selection.ids.length === 0,
  Section: StatesSection,
}

/** The data one element shows: bound to the screen's, or structured data it holds itself. */
export const DATA_SECTION: InspectorSection = {
  id: 'data',
  when: (selection) => {
    const selected = selectedElement(selection)
    return (
      selected !== undefined &&
      (mayShowData(selected.screen, selected.element) ||
        dataProps(selected.element.component, REGISTRY).length > 0)
    )
  },
  Section: DataSection,
}

/** The screen's data and actions, while the screen itself is inspected. */
export const DATA_LIST_SECTION: InspectorSection = {
  id: 'screen-data',
  when: (selection) => selection.ids.length === 0,
  Section: DataListSection,
}

/** Whether one element is drawn once, for each item of a list, or for one value of the data. */
export const REPEAT_SECTION: InspectorSection = {
  id: 'repeat',
  when: (selection) => selection.places.length === 1 && selection.places[0]?.seat.kind !== 'root',
  Section: RepeatSection,
}

/** The states one element shows in, on a screen with more than one state. */
export const SHOW_IN_SECTION: InspectorSection = {
  id: 'show-in',
  when: (selection) => {
    const selected = selectedElement(selection)
    return (
      selected !== undefined &&
      selected.place.seat.kind !== 'root' &&
      selected.place.seat.kind !== 'nested' &&
      (selected.screen.states?.length ?? 0) > 1
    )
  },
  Section: ShowInSection,
}

/** Corners, padding, density and tone beyond a member's own props, which ask the one-off question. */
export const ADJUST_SECTION: InspectorSection = {
  id: 'adjust',
  when: showsAdjust,
  Section: AdjustSection,
}

/** Where the selection is among its siblings, and Move, which picks it up to move by keys. */
export const MOVE_SECTION: InspectorSection = {
  id: 'move',
  when: showsMoveSection,
  Section: MoveSection,
}

/** Save as block for elements, and where a placed block is placed, with Detach. */
export const BLOCK_SECTION: InspectorSection = {
  id: 'block',
  when: showsBlockSection,
  Section: BlockSection,
}

/**
 * The sections, in the order they are drawn. For the screen: its system, its data and actions, its
 * states, then its flow. For an element: where it is, where a press on it leads, the data it shows,
 * how often it is drawn, the states it shows in, adjustments beyond its props, then blocks.
 */
export const INSPECTOR_SECTIONS: InspectorSection[] = [
  SCREEN_SYSTEM_SECTION,
  DATA_LIST_SECTION,
  STATES_SECTION,
  FLOW_SECTION,
  MOVE_SECTION,
  DATA_SECTION,
  REPEAT_SECTION,
  SHOW_IN_SECTION,
  ADJUST_SECTION,
  BLOCK_SECTION,
]
