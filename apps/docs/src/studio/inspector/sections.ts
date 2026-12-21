import type { Project } from '@polymorph/project'
import type { ComponentType } from 'react'

import type { Inspected } from '../screen/layers'
import type { StudioSlotProps } from '../shell/slots'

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

/**
 * The sections, in the order they are drawn. The screen's system and its states, and an
 * element's sample data and the states it shows in, are added here as their parts are joined.
 */
export const INSPECTOR_SECTIONS: InspectorSection[] = []
