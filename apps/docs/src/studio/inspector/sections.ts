import type { Project } from '@polymorph/project'
import type { ComponentType } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { DataSection } from './data/DataSection'
import { mayShowData } from './data/sources'
import { ShowInSection } from './states/ShowInSection'
import { StatesSection } from './states/StatesSection'
import { frameOf, selectedElement } from './target'

/**
 * The inspector's sections. The inspector draws, for what is selected, each section whose `when`
 * holds, in this order, under its title. A section draws no heading of its own.
 *
 * A section reads and changes the project through the props every part of Studio is handed
 * (`StudioSlotProps`), and takes the selection as the inspector reads it.
 */

export interface InspectorSectionProps extends StudioSlotProps {
  /** The lasting ids of what is selected: screens, elements, frames. */
  selection: readonly string[]
}

export interface InspectorSection {
  /** Unique among the sections. */
  id: string
  /** The words the inspector shows above the section. */
  title: string
  /** Whether the section has something to show for this selection. */
  when: (selection: readonly string[], project: Project) => boolean
  Section: ComponentType<InspectorSectionProps>
}

export const SECTIONS: readonly InspectorSection[] = [
  {
    id: 'states',
    title: 'States',
    // A screen, a frame, or nothing: the screen on show.
    when: (selection, project) =>
      (selection.length === 0 && project.manifest.screens.length > 0) ||
      (selection.length === 1 &&
        (project.screens[selection[0] as string] !== undefined ||
          frameOf(project, selection[0] as string) !== undefined)) ||
      false,
    Section: StatesSection,
  },
  {
    id: 'show-in',
    title: 'Show in',
    // An element in a place that draws, on a screen with more than one state.
    when: (selection, project) => {
      const selected = selectedElement(project, selection)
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
    title: 'Data',
    // An element that shows data: bound to the screen's, or structured data it holds itself.
    when: (selection, project) => {
      const selected = selectedElement(project, selection)
      return selected !== undefined && mayShowData(selected.screen, selected.element)
    },
    Section: DataSection,
  },
]
