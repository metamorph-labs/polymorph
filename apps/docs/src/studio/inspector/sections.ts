import type { Place, Project, Screen } from '@polymorph/project'
import type { ComponentType } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { DataSection } from './data/DataSection'
import { mayShowData } from './data/sources'
import { ShowInSection } from './states/ShowInSection'
import { StatesSection } from './states/StatesSection'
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
  /**
   * Whether the section shows for this selection. `selection.ids` is empty while the screen
   * itself is inspected.
   */
  when: (selection: Inspected, project: Project) => boolean
  Section: ComponentType<InspectorSectionProps>
}

/**
 * The sections, in the order they are drawn: the screen's states while the screen is inspected,
 * and for one element the states it shows in and the data it shows.
 */
export const INSPECTOR_SECTIONS: InspectorSection[] = [
  {
    id: 'states',
    when: (selection) => selection.ids.length === 0,
    Section: StatesSection,
  },
  {
    id: 'show-in',
    // An element in a place that draws, on a screen with more than one state.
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
  },
  {
    id: 'data',
    // An element that shows data: bound to the screen's, or structured data it holds itself.
    when: (selection) => {
      const selected = selectedElement(selection)
      return selected !== undefined && mayShowData(selected.screen, selected.element)
    },
    Section: DataSection,
  },
]
