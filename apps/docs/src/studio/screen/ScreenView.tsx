import { EmptyState, Heading, Separator, Stack } from '@polymorph/react-ui'
import { Fragment } from 'react'

import { Inspector } from '../inspector/Inspector'
import type { StudioSlotProps } from '../shell/slots'
import { SCREEN_VIEW_PARTS, type StartPart } from '../shell/start-parts'
import { NewScreenButton } from '../templates/NewScreenButton'
import { shownScreen } from './layers'
import { ScreenLayers } from './ScreenLayers'

export interface ScreenViewProps extends StudioSlotProps {
  /** Whether the inspector is drawn here, under the layers: where one panel fits at a time. */
  inspector: boolean
  /** The parts around the layers; `SCREEN_VIEW_PARTS` when absent. */
  parts?: readonly StartPart[]
}

/**
 * The design panel's Screen view: what can be added, the layers of the screen on show, and the
 * project's blocks.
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
  const part = ({ id, title, Part }: StartPart) => (
    <Stack key={id} gap={2}>
      <Heading level={3} size="md">
        {title}
      </Heading>
      <Part {...slot} />
    </Stack>
  )
  return (
    <Stack gap={5}>
      {parts.filter((each) => each.above === true).map(part)}
      <Stack gap={2}>
        <Heading level={3} size="md">
          Layers
        </Heading>
        <ScreenLayers key={screen.id} {...slot} />
      </Stack>
      {parts
        .filter((each) => each.above !== true)
        .map((each) => (
          <Fragment key={each.id}>
            <Separator />
            {part(each)}
          </Fragment>
        ))}
      {inspector ? (
        <>
          <Separator />
          <Inspector {...slot} />
        </>
      ) : null}
    </Stack>
  )
}
