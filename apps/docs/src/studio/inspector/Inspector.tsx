import { EmptyState, Separator, Stack } from '@polymorph/react-ui'
import { Fragment } from 'react'

import { inspected } from '../screen/layers'
import type { StudioSlotProps } from '../shell/slots'
import { ElementFields } from './ElementFields'
import { ScreenFields } from './ScreenFields'
import { INSPECTOR_SECTIONS, type InspectorSection } from './sections'
import { stateOnShow } from './target'

export interface InspectorProps extends StudioSlotProps {
  /** The sections drawn after the inspector's own fields; `INSPECTOR_SECTIONS` when absent. */
  sections?: readonly InspectorSection[]
}

/**
 * What the selection is and what can be set on it: one element's props, the props several
 * selected elements share, or, while nothing is selected, the screen's own name and purpose. The
 * sections other parts of Studio add follow, each where its `when` holds.
 */
export function Inspector({ sections = INSPECTOR_SECTIONS, ...slot }: InspectorProps) {
  const { project, registry, writable, dispatch } = slot
  const selection = inspected(project, slot.view)
  if (selection === null) {
    return (
      <EmptyState
        icon="edit"
        headingLevel={3}
        title="No screen yet"
        description="Add a screen, and what you select on it shows here."
      />
    )
  }
  const { screen } = selection
  const shown = sections.filter((section) => section.when(selection, project))
  return (
    <Stack gap={5}>
      {selection.ids.length === 0 ? (
        <ScreenFields project={project} screen={screen} writable={writable} dispatch={dispatch} />
      ) : (
        <ElementFields
          project={project}
          screen={screen}
          places={selection.places}
          registry={registry}
          state={stateOnShow(screen, slot.view.state)}
          writable={writable}
          dispatch={dispatch}
        />
      )}
      {shown.map(({ id, Section }) => (
        <Fragment key={id}>
          <Separator />
          <Section {...slot} selection={selection} />
        </Fragment>
      ))}
    </Stack>
  )
}
