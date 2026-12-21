import type { Arrow, Screen, ScreenElement } from '@polymorph/project'
import {
  Alert,
  Button,
  FormField,
  Heading,
  Inline,
  List,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'
import { useState } from 'react'

import {
  arrowsArriving,
  arrowsFrom,
  arrowsLeaving,
  elementOf,
  elementWords,
  firstState,
  leadOf,
  placeWords,
  pointElement,
  removeArrows,
  type FlowEdit,
} from '../../flows/flows'
import { usePlay } from '../../flows/PlayHost'
import { screenTitle } from '../../screen/names'
import type { InspectorSectionProps } from '../sections'
import { selectedElement, stateOnShow } from '../target'

/**
 * Where things lead, in the inspector. For an element that can lead somewhere, "When pressed":
 * the screen a press on it opens in Play, and the state that screen opens in, or nothing. For the
 * screen itself, "Flow": Play from here, what on the screen leads where, and what leads to it.
 * Each choice is one step: an arrow added, pointed elsewhere or removed (`flows/flows.ts`).
 */
export function FlowSection(props: InspectorSectionProps) {
  const selected = selectedElement(props.selection)
  if (props.selection.ids.length === 0) return <ScreenFlow {...props} />
  if (selected === undefined) return null
  return <WhenPressed {...props} screen={selected.screen} element={selected.element} />
}

/** What a step that was refused says, or `undefined` once one goes through. */
function useStep(dispatch: InspectorSectionProps['dispatch']) {
  const [error, setError] = useState<string | undefined>(undefined)
  const run = (edit: FlowEdit | null) => {
    if (edit === null) return
    const result = dispatch(edit.ops, { label: edit.label })
    setError(
      result.ok ? undefined : (result.faults[0]?.message ?? 'Studio could not make this change.'),
    )
  }
  return { error, run }
}

function WhenPressed({
  project,
  writable,
  dispatch,
  view,
  screen,
  element,
}: InspectorSectionProps & { screen: Screen; element: ScreenElement }) {
  const play = usePlay()
  const { error, run } = useStep(dispatch)
  const lead = leadOf(project, screen.id, element.id)
  const others = arrowsFrom(project, screen.id, element.id).length - 1
  const target = lead === null ? undefined : project.screens[lead.screen]
  const targetStates = target?.states ?? []
  const from = { screen: screen.id, element: element.id }

  const screenOptions = project.manifest.screens.flatMap((id) => {
    const each = project.screens[id]
    if (each === undefined) return []
    const title = screenTitle(each.name)
    return [{ value: id, label: id === screen.id ? `${title} (this screen)` : title }]
  })

  return (
    <Stack gap={4}>
      <Heading level={4} size="md">
        When pressed
      </Heading>
      <Stack gap={3}>
        <FormField label="Opens" description="The screen a press on it opens when you play.">
          <Select
            emptyOption="Nothing"
            options={screenOptions}
            value={lead?.screen ?? null}
            disabled={!writable}
            onChange={(value) =>
              run(pointElement(project, from, value === null ? null : { screen: value }))
            }
          />
        </FormField>
        {lead !== null && targetStates.length > 1 ? (
          <FormField label="In the state">
            <Select
              options={targetStates.map((state) => ({ value: state.id, label: state.name }))}
              value={lead.state ?? firstState(target as Screen) ?? null}
              disabled={!writable}
              onChange={(value) => {
                if (value === null) return
                run(pointElement(project, from, { screen: lead.screen, state: value }))
              }}
            />
          </FormField>
        ) : null}
      </Stack>
      <Text size="sm" tone="secondary">
        {lead === null
          ? 'When you play, pressing it does what it does on its own.'
          : `When you play, pressing it opens ${placeWords(project, lead)}.`}
      </Text>
      {others > 0 ? (
        <Alert tone="info">
          {`It has ${String(others)} more ${others === 1 ? 'arrow' : 'arrows'}, which Play does not follow. A new choice here keeps one.`}
        </Alert>
      ) : null}
      {play === null ? null : (
        <Inline>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="run"
            label="Play from this screen"
            onClick={() => {
              const state = stateOnShow(screen, view.state)
              play({ screen: screen.id, ...(state === undefined ? {} : { state }) })
            }}
          />
        </Inline>
      )}
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
    </Stack>
  )
}

/** An arrow's start in words, read from its screen. */
function startOf(arrow: Arrow, screen: Screen | undefined): string {
  const element = screen === undefined ? undefined : elementOf(screen, arrow.from.element)
  return element === undefined ? 'An element' : elementWords(element)
}

function ScreenFlow({
  project,
  writable,
  dispatch,
  view,
  setView,
  selection,
}: InspectorSectionProps) {
  const play = usePlay()
  const { error, run } = useStep(dispatch)
  const { screen } = selection
  const leaving = arrowsLeaving(project, screen.id)
  const arriving = arrowsArriving(project, screen.id)

  return (
    <Stack gap={4}>
      <Heading level={4} size="md">
        Flow
      </Heading>
      {play === null ? null : (
        <Inline>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="run"
            label="Play from here"
            onClick={() => {
              const state = stateOnShow(screen, view.state)
              play({ screen: screen.id, ...(state === undefined ? {} : { state }) })
            }}
          />
        </Inline>
      )}
      <Stack gap={2}>
        <Text size="sm">Leads to</Text>
        {leaving.length === 0 ? (
          <Text size="sm" tone="secondary">
            Nothing on this screen leads anywhere yet. Select a button or a link and choose where it
            goes under “When pressed”.
          </Text>
        ) : (
          <List label="Leads to">
            {leaving.map((arrow) => (
              <List.Item
                key={arrow.id}
                title={startOf(arrow, screen)}
                description={`Opens ${placeWords(project, arrow.to)}`}
                onSelect={() => setView({ selection: [arrow.from.element] })}
                {...(writable
                  ? {
                      trailingActions: [
                        {
                          id: 'remove',
                          label: 'Remove the arrow',
                          icon: 'delete' as const,
                          tone: 'danger' as const,
                          onSelect: () => run(removeArrows(project, [arrow.id])),
                        },
                      ],
                    }
                  : {})}
              />
            ))}
          </List>
        )}
      </Stack>
      <Stack gap={2}>
        <Text size="sm">Arrives from</Text>
        {arriving.length === 0 ? (
          <Text size="sm" tone="secondary">
            Nothing leads to this screen yet.
          </Text>
        ) : (
          <List label="Arrives from">
            {arriving.map((arrow) => {
              const source = project.screens[arrow.from.screen]
              return (
                <List.Item
                  key={arrow.id}
                  title={source === undefined ? 'A screen that is gone' : screenTitle(source.name)}
                  description={`From ${startOf(arrow, source)}`}
                  onSelect={() =>
                    setView({
                      screen: arrow.from.screen,
                      state: null,
                      selection: [arrow.from.element],
                    })
                  }
                />
              )
            })}
          </List>
        )}
      </Stack>
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
    </Stack>
  )
}
