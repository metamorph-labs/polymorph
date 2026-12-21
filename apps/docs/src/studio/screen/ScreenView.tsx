import { EmptyState, Heading, Separator, Stack } from '@polymorph/react-ui'
import { Fragment } from 'react'

import { DragLayer } from '../drag/DragLayer'
import { slotDragStore } from '../drag/store'
import { Inspector } from '../inspector/Inspector'
import type { StudioSlotProps } from '../shell/slots'
import { SCREEN_VIEW_PARTS, type StartPart } from '../shell/start-parts'
import { NewScreenButton } from '../templates/NewScreenButton'
import { shownScreen } from './layers'
import { ScreenLayers } from './ScreenLayers'

export interface ScreenViewProps extends StudioSlotProps {
  /** Whether the inspector is drawn here, under the layers: where one panel fits at a time. */
  inspector: boolean
  /** The parts after the layers; `SCREEN_VIEW_PARTS` when absent. */
  parts?: readonly StartPart[]
}

/**
 * The design panel's Screen view: the layers of the screen on show, and the parts after them.
 * While the system sheet covers the preview, it draws what a drag shows and says itself, which the
 * preview draws otherwise (`drag/DragLayer.tsx`).
 */
export function ScreenView({ inspector, parts = SCREEN_VIEW_PARTS, ...slot }: ScreenViewProps) {
  const screen = shownScreen(slot.project, slot.view)
  if (screen === null) {
    return (
      <EmptyState
        icon="add"
        headingLevel={3}
        title="No screen yet"
        description="Add a screen, and its layers show here."
        action={<NewScreenButton {...slot} main />}
      />
    )
  }
  return (
    <Stack gap={5}>
      <Stack gap={2}>
        <Heading level={3} size="md">
          Layers
        </Heading>
        <ScreenLayers key={screen.id} {...slot} />
      </Stack>
      {parts.map(({ id, title, Part }) => (
        <Fragment key={id}>
          <Separator />
          <Stack gap={2}>
            <Heading level={3} size="md">
              {title}
            </Heading>
            <Part {...slot} />
          </Stack>
        </Fragment>
      ))}
      {inspector ? (
        <>
          <Separator />
          <Inspector {...slot} />
        </>
      ) : null}
      {slot.view.area === 'sheet' ? (
        <DragLayer store={slotDragStore(slot)} project={slot.project} />
      ) : null}
    </Stack>
  )
}
