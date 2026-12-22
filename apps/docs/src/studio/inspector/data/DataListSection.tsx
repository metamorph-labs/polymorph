import {
  addData,
  changeData,
  dataUses,
  removeData,
  type Built,
  type Operation,
} from '@polymorph/project'
import { Alert, Button, Collapsible, Heading, Inline, List, Stack, Text } from '@polymorph/react-ui'
import { isActionType } from '@polymorph/spec/action-type'
import { useState } from 'react'

import { screenTitle } from '../../screen/names'
import type { InspectorSectionProps } from '../sections'
import { DataDialog, type Asking } from './DataDialog'
import { inputWords, typeWords, usesWords } from './words'

/** How many pieces a screen has before its lists open closed, to leave its states in sight. */
const SHORT = 6

/**
 * The screen's data and its actions, while the screen itself is inspected: each with its kind and
 * what on the screen uses it. Data is added, changed and taken out here, and shown by an element
 * from the element's own fields. What nothing uses is taken out one by one or all at once.
 */
export function DataListSection({
  project,
  writable,
  dispatch,
  registry,
  selection,
}: InspectorSectionProps) {
  const [asking, setAsking] = useState<Asking | null>(null)
  const [error, setError] = useState<string | undefined>(undefined)
  const { screen } = selection
  const uses = dataUses(project, screen)
  const data = screen.inputs.filter((input) => !isActionType(input.type))
  const actions = screen.inputs.filter((input) => isActionType(input.type))
  const unused = screen.inputs.filter((input) => !uses.has(input.name))

  const run = (ops: Operation[], label: string): string | undefined => {
    const result = dispatch(ops, { label })
    return result.ok
      ? undefined
      : (result.faults[0]?.message ?? 'Studio could not make this change.')
  }
  const takeOut = (names: string[], label: string) => {
    const built: Built = removeData(project, screen, names, registry)
    setError(built.ok ? run(built.ops, label) : built.faults[0]?.message)
  }

  const list = (label: string, inputs: typeof data) => (
    <List label={label}>
      {inputs.map((input) => {
        const words = inputWords(input)
        const used = uses.has(input.name)
        return (
          <List.Item
            key={input.name}
            title={words}
            description={`${typeWords(input.type, registry)} · ${usesWords(uses.get(input.name), project)}`}
            {...(writable
              ? {
                  onSelect: () => setAsking({ for: 'change', name: input.name }),
                  trailingActions: [
                    {
                      id: 'change',
                      label: 'Change',
                      icon: 'edit' as const,
                      onSelect: () => setAsking({ for: 'change', name: input.name }),
                    },
                    {
                      id: 'remove',
                      label: used ? 'Take out (in use)' : 'Take out',
                      icon: 'delete' as const,
                      tone: 'danger' as const,
                      disabled: used,
                      onSelect: () => takeOut([input.name], `Take out “${words}”`),
                    },
                  ],
                  actionsLabel: (title: string) => `Actions for ${title}`,
                }
              : {})}
          />
        )
      })}
    </List>
  )

  return (
    <Stack gap={4}>
      <Stack gap={1}>
        <Heading level={4} size="md">
          Data and actions
        </Heading>
        <Text size="sm" tone="secondary">
          What this screen shows that can differ, and what happens on a press. Select an element to
          show data in it.
        </Text>
      </Stack>
      {data.length === 0 ? null : (
        <Collapsible
          label={`Data (${String(data.length)})`}
          defaultOpen={screen.inputs.length <= SHORT}
        >
          {list(`Data of ${screenTitle(screen.name)}`, data)}
        </Collapsible>
      )}
      {actions.length === 0 ? null : (
        <Collapsible
          label={`Actions (${String(actions.length)})`}
          defaultOpen={screen.inputs.length <= SHORT}
        >
          {list(`Actions of ${screenTitle(screen.name)}`, actions)}
        </Collapsible>
      )}
      {writable ? (
        <Inline gap={2} wrap>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="add"
            label="Add data"
            onClick={() => setAsking({ for: 'data' })}
          />
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="add"
            label="Add an action"
            onClick={() => setAsking({ for: 'action' })}
          />
          {unused.length > 1 ? (
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={`Take out ${String(unused.length)} not used`}
              onClick={() =>
                takeOut(
                  unused.map((input) => input.name),
                  `Take out ${String(unused.length)} pieces of data nothing uses`,
                )
              }
            />
          ) : null}
        </Inline>
      ) : null}
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
      {asking === null ? null : (
        <DataDialog
          asking={asking}
          screen={screen}
          registry={registry}
          onClose={() => setAsking(null)}
          onSave={({ name, type, fields }) => {
            setError(undefined)
            if (asking.for !== 'change') {
              return run(
                addData(screen, { name, type }, registry),
                `Add “${inputWords({ name, type })}”`,
              )
            }
            const built = changeData(project, screen, asking.name, { name, type, fields }, registry)
            return built.ok
              ? run(built.ops, `Change “${inputWords({ name, type })}”`)
              : built.faults[0]?.message
          }}
        />
      )}
    </Stack>
  )
}
