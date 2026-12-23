import type { Project } from '@polymorph/project'
import { Heading, SegmentedControl, Separator, Stack } from '@polymorph/react-ui'
import { Fragment } from 'react'

import { CanvasInspector } from '../canvas/CanvasInspector'
import { CanvasList } from '../canvas/CanvasList'
import { ScreenView } from '../screen/ScreenView'
import type { StartView, StudioView } from '../state/view-store'
import type { DesignSlot, StudioSlotProps } from './slots'
import { SYSTEM_VIEW_PARTS } from './start-parts'

/** The view the design panel shows: the one chosen, else Screen once the project has a screen. */
export function startViewOf(view: Pick<StudioView, 'start'>, project: Project): StartView {
  if (view.start !== null) return view.start
  return Object.keys(project.screens).length > 0 ? 'screen' : 'system'
}

const VIEWS = [
  { value: 'screen', label: 'Layers' },
  { value: 'system', label: 'System' },
]

const CANVAS_VIEWS = [
  { value: 'screen', label: 'Screens' },
  { value: 'system', label: 'System' },
]

/**
 * What the design panel holds: a switch between the system every screen wears (its controls) and,
 * on the canvas, the screens and groups on it, or, on one screen, that screen (its layers, and
 * what is inserted into it). Where one panel fits at a time, the canvas's inspector follows its
 * list, as a screen's follows its layers. Beside the components it holds the system alone, because
 * the components are what the system draws and no screen is on show.
 */
export function StartPanel({
  design: Design,
  inspector,
  ...slot
}: StudioSlotProps & {
  design: DesignSlot
  /** Whether the Screen view holds the inspector, where one panel fits at a time. */
  inspector: boolean
}) {
  const sheet = slot.view.area === 'sheet'
  const shown = sheet ? 'system' : startViewOf(slot.view, slot.project)
  return (
    <Stack gap={4}>
      {sheet ? null : (
        <SegmentedControl
          label="What the panel shows"
          size="sm"
          value={shown}
          options={slot.view.area === 'canvas' ? CANVAS_VIEWS : VIEWS}
          onChange={(value) => slot.setView({ start: value === 'screen' ? 'screen' : 'system' })}
        />
      )}
      {shown === 'screen' && slot.view.area === 'canvas' ? (
        <Stack gap={5}>
          <CanvasList {...slot} />
          {inspector ? (
            <>
              <Separator />
              <CanvasInspector {...slot} />
            </>
          ) : null}
        </Stack>
      ) : shown === 'screen' ? (
        <ScreenView {...slot} inspector={inspector} />
      ) : (
        <Stack gap={5}>
          <Design {...slot} />
          {SYSTEM_VIEW_PARTS.map(({ id, title, Part }) => (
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
        </Stack>
      )}
    </Stack>
  )
}
