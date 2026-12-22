import {
  addCase,
  addCaseFrom,
  besideChoice,
  changeCase,
  chooseElement,
  deciders,
  formAround,
  freeDataName,
  listPaths,
  removeDrawn,
  renameItem,
  repeatElement,
  repeatFromWords,
  stopChoosing,
  stopRepeating,
  type Operation,
  type OperationFault,
  type TreeNode,
} from '@polymorph/project'
import {
  Alert,
  Button,
  FormField,
  Heading,
  Inline,
  Input,
  List,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'
import { useState } from 'react'

import { nodeName } from '../../screen/commands'
import { contentOf } from '../../screen/layers'
import { screenTitle } from '../../screen/names'
import type { InspectorSectionProps } from '../sections'
import { stateOnShow } from '../target'
import { DataDialog, type Asking } from './DataDialog'
import { dataName, pathWords } from './words'

/**
 * How often the selected element is drawn: once, once for each item of a list, or only while a
 * piece of the screen's data has one value, with something else for its other values.
 *
 * An element is repeated over a list the screen has, or over one made from the words it shows. An
 * element shown by a value shows only then, and a copy of it is the start of what another value
 * shows.
 */

/** The value the choice of a list holds for "make one from its words". */
const NEW = '+new'

/** A value that decides, in words: yes and no for a boolean, else the word itself. */
const valueWords = (value: string) =>
  value === 'true' ? 'Yes' : value === 'false' ? 'No' : screenTitle(value)

type Made = { ok: true; ops: Operation[] } | { ok: false; faults: OperationFault[] }

export function RepeatSection({
  project,
  writable,
  dispatch,
  view,
  setView,
  registry,
  selection,
}: InspectorSectionProps) {
  const [asking, setAsking] = useState<Asking | null>(null)
  const [error, setError] = useState<string | undefined>(undefined)
  const place = selection.places[0]
  if (place === undefined) return null
  const { screen } = selection
  const node = place.node
  const id = node.id as string
  const name = nodeName(node, project)
  const around = formAround(screen.root, id)
  const state = stateOnShow(screen, view.state)

  const run = (made: Made, label: string): string | undefined => {
    const result = made.ok ? dispatch(made.ops, { label }) : made
    const why = result.ok
      ? undefined
      : (result.faults[0]?.message ?? 'Studio could not make this change.')
    setError(why)
    return why
  }
  const refused = error === undefined ? null : <Alert tone="danger">{error}</Alert>

  if (around?.kind === 'repeat') {
    const { form } = around
    const lists = listPaths(screen, around.holder.id, registry)
    return (
      <Stack gap={3}>
        <Heading level={4} size="md">
          Repeat
        </Heading>
        <Text size="sm" tone="secondary">
          {`One ${name} for each item of ${pathWords(form.$each)}. Its fields can show what each item holds.`}
        </Text>
        <ItemName
          key={form.as}
          value={form.as}
          disabled={!writable}
          onSave={(as) =>
            as === form.as
              ? undefined
              : run(renameItem(screen, id, as), `Call each item “${screenTitle(as)}”`)
          }
        />
        {writable ? (
          <Inline>
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label="Stop repeating"
              onClick={() =>
                run(stopRepeating(screen, id, state, registry), `Stop repeating ${name}`)
              }
            />
          </Inline>
        ) : null}
        {lists.length === 0 ? (
          <Text size="sm" tone="secondary">
            Its list is no longer on this screen.
          </Text>
        ) : null}
        {refused}
      </Stack>
    )
  }

  if (around?.kind === 'choose') {
    const { form, value } = around
    const decider = deciders(screen, around.holder.id, registry).find(
      (each) => each.path === form.$when,
    )
    const beside = besideChoice(screen, id)
    const values = [
      ...(decider?.values ?? []),
      ...Object.keys(form.cases).filter((each) => decider?.values.includes(each) !== true),
    ]
    return (
      <Stack gap={3}>
        <Heading level={4} size="md">
          Show when
        </Heading>
        <Text size="sm" tone="secondary">
          {`What shows depends on ${pathWords(form.$when)}.`}
        </Text>
        <List label={`What shows for each value of ${pathWords(form.$when)}`}>
          {values.map((each) => {
            const held = Object.hasOwn(form.cases, each) ? nodesIn(form.cases[each]) : []
            const first = held[0]
            return (
              <List.Item
                key={each}
                title={valueWords(each)}
                current={each === value}
                description={
                  first === undefined
                    ? 'Shows nothing'
                    : `${nodeName(first, project)}${described(first)}`
                }
                {...(first !== undefined
                  ? { onSelect: () => setView({ selection: [first.id as string] }) }
                  : {})}
                {...(writable
                  ? {
                      trailingActions:
                        first === undefined
                          ? [
                              {
                                id: 'copy',
                                label: `Show a copy of this ${name}`,
                                icon: 'duplicate' as const,
                                onSelect: () => {
                                  const made = addCase(screen, id, each)
                                  const label = `Show another ${name} when ${pathWords(form.$when)} is ${valueWords(each)}`
                                  if (run(made, label) === undefined && made.ok) {
                                    setView({ selection: [made.id] })
                                  }
                                },
                              },
                              ...beside.map((other) => ({
                                id: `use-${other.id as string}`,
                                label: `Show the ${nodeName(other, project)} beside it${described(other)}`,
                                icon: 'add' as const,
                                onSelect: () =>
                                  void run(
                                    addCaseFrom(screen, id, each, other.id as string),
                                    `Show ${nodeName(other, project)} when ${pathWords(form.$when)} is ${valueWords(each)}`,
                                  ),
                              })),
                              {
                                id: 'move',
                                label: `Show this ${name} then instead`,
                                icon: 'forward' as const,
                                onSelect: () =>
                                  void run(
                                    changeCase(screen, id, each),
                                    `Show ${name} when ${pathWords(form.$when)} is ${valueWords(each)}`,
                                  ),
                              },
                            ]
                          : [
                              {
                                id: 'remove',
                                label: 'Show nothing then',
                                icon: 'delete' as const,
                                tone: 'danger' as const,
                                disabled: Object.keys(form.cases).length < 2 || held.length > 1,
                                onSelect: () => {
                                  const label = `Show nothing when ${pathWords(form.$when)} is ${valueWords(each)}`
                                  const made = removeDrawn(project, screen, first.id as string)
                                  if (run(made, label) === undefined && each === value) {
                                    setView({ selection: [] })
                                  }
                                },
                              },
                            ],
                      actionsLabel: (title: string) => `Actions for ${title}`,
                    }
                  : {})}
              />
            )
          })}
        </List>
        {writable ? (
          <Inline>
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={`Always show this ${name}`}
              onClick={() => run(stopChoosing(project, screen, id), `Always show ${name}`)}
            />
          </Inline>
        ) : null}
        {refused}
      </Stack>
    )
  }

  const lists = listPaths(screen, id, registry)
  const by = deciders(screen, id, registry)
  return (
    <Stack gap={3}>
      <Heading level={4} size="md">
        Repeat and show
      </Heading>
      <FormField label="Repeat for each">
        <Select
          size="sm"
          value={null}
          disabled={!writable}
          emptyOption="Nothing: it shows once"
          options={[
            ...lists.map((each) => ({
              value: each.path,
              label: `Item of ${pathWords(each.path)}`,
            })),
            { value: NEW, label: 'Make a list from this…' },
          ]}
          onChange={(list) => {
            setError(undefined)
            if (list === NEW) {
              const words = dataName(`${name.replace(/\./g, ' ')} items`)
              setAsking({ for: 'words', name: freeDataName(screen, words) })
            } else if (list !== null) {
              run(
                repeatElement(screen, id, list, registry),
                `Repeat ${name} for each item of ${pathWords(list)}`,
              )
            }
          }}
        />
      </FormField>
      {by.length === 0 ? (
        <Text size="sm" tone="secondary">
          Add a yes or no, or one of a set, to the screen’s data to show this only sometimes.
        </Text>
      ) : (
        <FormField label="Show when">
          <Select
            size="sm"
            value={null}
            disabled={!writable}
            emptyOption="Always"
            options={by.map((each) => ({
              label: pathWords(each.path),
              options: each.values.map((value) => ({
                value: `${each.path}=${value}`,
                label: `${pathWords(each.path)} is ${valueWords(value).toLowerCase()}`,
              })),
            }))}
            onChange={(chosen) => {
              if (chosen === null) return
              const at = chosen.indexOf('=')
              const path = chosen.slice(0, at)
              const value = chosen.slice(at + 1)
              run(
                chooseElement(screen, id, path, value, registry),
                `Show ${name} when ${pathWords(path)} is ${valueWords(value).toLowerCase()}`,
              )
            }}
          />
        </FormField>
      )}
      {refused}
      {asking === null ? null : (
        <DataDialog
          asking={asking}
          screen={screen}
          registry={registry}
          onClose={() => setAsking(null)}
          onSave={(answer) =>
            run(
              repeatFromWords(screen, id, answer.name, registry),
              `Make the list “${pathWords(answer.name)}” from ${name}`,
            )
          }
        />
      )}
    </Stack>
  )
}

/** The nodes a case draws: one, or a list of them. */
function nodesIn(value: unknown): TreeNode[] {
  if (Array.isArray(value)) return value.flatMap(nodesIn)
  if (typeof value !== 'object' || value === null) return []
  return 'component' in value || '$block' in value ? [value as TreeNode] : []
}

/** What a node shows, after its name. */
function described(node: TreeNode): string {
  const content = 'component' in node ? contentOf(node) : null
  return content === null ? '' : `, ${content}`
}

/** What each item is called, which its fields are listed under. Saved when the field is left. */
function ItemName({
  value,
  disabled,
  onSave,
}: {
  value: string
  disabled: boolean
  onSave: (as: string) => string | undefined
}) {
  const [typed, setTyped] = useState(screenTitle(value))
  const [error, setError] = useState<string | undefined>(undefined)
  const save = () => {
    const as = typed === screenTitle(value) ? value : dataName(typed)
    setError(as === '' ? 'Give each item a name.' : onSave(as))
  }
  return (
    <FormField label="Each item is called" {...(error === undefined ? {} : { error })}>
      <Input
        size="sm"
        value={typed}
        disabled={disabled}
        autoComplete="off"
        onChange={(next) => {
          setTyped(next)
          setError(undefined)
        }}
        onBlur={save}
      />
    </FormField>
  )
}
