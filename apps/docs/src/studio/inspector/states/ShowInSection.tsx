import { memberWords } from '../../screen/names'
import {
  Alert,
  Button,
  CheckboxGroup,
  FormField,
  Heading,
  Inline,
  Stack,
} from '@polymorph/react-ui'
import { useState } from 'react'

import type { InspectorSectionProps } from '../sections'
import { selectedElement, stateOnShow } from '../target'
import { showIn } from './states'

/**
 * The states a selected element shows in. An element shows in every state until a person
 * chooses some, such as an empty state's message shown only in "Empty". The choice is written as
 * the element's `states`; choosing every state writes none.
 */
export function ShowInSection({ writable, dispatch, view, selection }: InspectorSectionProps) {
  const [error, setError] = useState<string | undefined>(undefined)
  const selected = selectedElement(selection)
  if (selected === undefined) return null
  const { screen, element } = selected
  const states = screen.states ?? []
  const all = states.map((state) => state.id)
  const shownIn = element.states ?? all
  const onShow = stateOnShow(screen, view.state)
  const onShowName = states.find((state) => state.id === onShow)?.name

  const write = (chosen: readonly string[], label: string) => {
    const planned = showIn(screen, element, chosen)
    if (!planned.ok) return setError(planned.reason)
    const result = dispatch(planned.ops, { label })
    setError(result.ok ? undefined : (result.faults[0]?.message ?? 'Couldn’t make this change.'))
  }

  const description =
    shownIn.length === all.length
      ? 'Shown in every state.'
      : `Shown in ${shownIn.length} of ${all.length} states.`

  return (
    <Stack gap={3}>
      <Heading level={4} size="md">
        States
      </Heading>
      <FormField label="Visible in" description={description}>
        <CheckboxGroup
          disabled={!writable}
          value={[...shownIn]}
          options={states.map((state) => ({
            value: state.id,
            label: state.name,
            // The last state it shows in stays: an element shown in none would never show.
            ...(shownIn.length === 1 && shownIn[0] === state.id ? { disabled: true } : {}),
          }))}
          onChange={(values) =>
            write(values, `Show ${memberWords(element.component)} in ${values.length} states`)
          }
        />
      </FormField>
      {writable && onShow !== undefined && !(shownIn.length === 1 && shownIn[0] === onShow) ? (
        <Inline>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            label={`Only in “${onShowName ?? ''}”`}
            onClick={() =>
              write(
                [onShow],
                `Show ${memberWords(element.component)} only in “${onShowName ?? ''}”`,
              )
            }
          />
        </Inline>
      ) : null}
      {writable && shownIn.length !== all.length ? (
        <Inline>
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            label="Show in every state"
            onClick={() => write(all, `Show ${memberWords(element.component)} in every state`)}
          />
        </Inline>
      ) : null}
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
    </Stack>
  )
}
