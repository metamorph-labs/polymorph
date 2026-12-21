import { EmptyState, Heading, Separator, Stack } from '@polymorph/react-ui'
import { Fragment } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import {
  CANVAS_INSPECTORS,
  CANVAS_SECTIONS,
  type CanvasInspectors,
  type CanvasSection,
} from './inspectors'
import { kindOf, liveCanvasSelection } from './selection'
import { count } from './words'

export interface CanvasInspectorProps extends StudioSlotProps {
  /** The inspector of each kind; `CANVAS_INSPECTORS` when absent. */
  inspectors?: CanvasInspectors
  /** The sections drawn after; `CANVAS_SECTIONS` when absent. */
  sections?: readonly CanvasSection[]
}

const KIND_WORDS = {
  frame: 'A frame',
  group: 'A group',
  note: 'A note',
  arrow: 'An arrow',
} as const

/**
 * What is selected on the canvas and what can be set on it: one frame, group, note or arrow by
 * the inspector of its kind, then each section whose `when` holds for the selection.
 */
export function CanvasInspector({
  inspectors = CANVAS_INSPECTORS,
  sections = CANVAS_SECTIONS,
  ...slot
}: CanvasInspectorProps) {
  const { project, setView } = slot
  const selection = liveCanvasSelection(project, slot.view.canvasSelection)
  const shown = sections.filter((section) => section.when(selection, project))
  const [only] = selection
  if (only === undefined) {
    return (
      <EmptyState
        icon="edit"
        headingLevel={3}
        title="Nothing selected"
        description="Select a frame on the canvas to see its screen and how it shows it. Double-click a frame to open its screen."
      />
    )
  }
  const kind = selection.length === 1 ? kindOf(only) : null
  const showStart = (screen: string, element: string) =>
    setView({
      area: 'screens',
      screen,
      state: null,
      selection: [element],
      hover: null,
      editing: null,
    })
  const own = (() => {
    switch (kind) {
      case 'frame':
        return <inspectors.frame {...slot} frame={only} />
      case 'group':
        return <inspectors.group {...slot} group={only} />
      case 'note':
        return inspectors.note === undefined ? null : <inspectors.note {...slot} note={only} />
      case 'arrow':
        return inspectors.arrow === undefined ? null : (
          <inspectors.arrow {...slot} arrow={only} onShowStart={showStart} />
        )
      case null:
        return null
    }
  })()
  return (
    <Stack gap={5}>
      {own ??
        (shown.length > 0 ? null : (
          <Heading level={3} size="md">
            {kind === null ? `${count(selection.length, 'thing')} selected` : KIND_WORDS[kind]}
          </Heading>
        ))}
      {shown.map(({ id, Section }, index) => (
        <Fragment key={id}>
          {own === null && index === 0 ? null : <Separator />}
          <Section {...slot} selection={selection} />
        </Fragment>
      ))}
    </Stack>
  )
}
