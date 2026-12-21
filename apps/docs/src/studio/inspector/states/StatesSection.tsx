import { sampleData, type Json, type Screen } from '@polymorph/project'
import {
  Alert,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  FormField,
  Heading,
  Inline,
  Input,
  List,
  Select,
  Stack,
  Switch,
  Text,
} from '@polymorph/react-ui'
import { useState, type FormEvent } from 'react'

import { inputSources, sourceValue, writeSource, type StateSource } from '../data/sources'
import { ValueEditor } from '../data/ValueEditor'
import { screenTitle } from '../../screen/names'
import type { InspectorSectionProps } from '../sections'
import { stateOnShow } from '../target'
import {
  addState,
  duplicateState,
  freeName,
  moveState,
  nameFault,
  removalOf,
  removeState,
  renameState,
  type Planned,
} from './states'

/**
 * The states of the screen being inspected: the named sets of sample data the screen is shown
 * with. A person picks the state the preview shows,
 * adds, renames, duplicates, moves and deletes states, and edits the data of the state on show.
 *
 * The first state is the one a screen opens in. Each change is one step of undo.
 */
export function StatesSection({
  project,
  writable,
  dispatch,
  view,
  setView,
  registry,
  selection,
}: InspectorSectionProps) {
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [everyState, setEveryState] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  // Each dialog opens fresh, with the name it starts from.
  const [opened, setOpened] = useState(0)

  const screen = selection.screen
  const states = screen.states ?? []
  const shown = stateOnShow(screen, view.state)

  const run = (planned: Planned, label: string, tag?: string): boolean => {
    if (!planned.ok) {
      setError(planned.reason)
      return false
    }
    const result = dispatch(planned.ops, { label, ...(tag === undefined ? {} : { tag }) })
    if (!result.ok) {
      setError(result.faults[0]?.message ?? 'Studio could not make this change.')
      return false
    }
    setError(undefined)
    return true
  }

  /** Shows a state on the stage. */
  const show = (id: string) => setView({ screen: screen.id, state: id })

  const duplicate = (id: string) => {
    const planned = duplicateState(screen, id)
    const name = states.find((state) => state.id === id)?.name ?? ''
    if (run(planned, `Duplicate the state “${name}”`) && planned.ok && planned.id !== undefined) {
      show(planned.id)
    }
  }

  const move = (id: string, by: -1 | 1) => {
    const name = states.find((state) => state.id === id)?.name ?? ''
    run(moveState(screen, id, by), `Move the state “${name}” ${by < 0 ? 'up' : 'down'}`)
  }

  const remove = (id: string) => {
    const name = states.find((state) => state.id === id)?.name ?? ''
    if (run(removeState(project, screen, id), `Delete the state “${name}”`) && shown === id) {
      setView({ state: null })
    }
    setDeleting(null)
  }

  /** Deletes at once when nothing goes with the state; asks first when something does. */
  const askToRemove = (id: string) => {
    const removal = removalOf(project, screen, id)
    if (removal.elements.length === 0 && removal.threads === 0 && removal.frames === 0) remove(id)
    else setDeleting(id)
  }

  const shownState = states.find((state) => state.id === shown)
  const sources = inputSources(screen, registry)

  return (
    <Stack gap={4}>
      <Heading level={4} size="md">
        States
      </Heading>
      {states.length === 0 ? (
        <EmptyState
          icon="add"
          headingLevel={4}
          title="One look so far"
          description="Add a state to show this screen with other data, such as empty, loading or with an error."
          {...(writable
            ? {
                action: (
                  <Button
                    label="Add a state"
                    icon="add"
                    onClick={() => {
                      setOpened((count) => count + 1)
                      setAdding(true)
                    }}
                  />
                ),
              }
            : {})}
        />
      ) : (
        <Stack gap={2}>
          <List label={`States of ${screenTitle(screen.name)}`}>
            {states.map((state, index) => (
              <List.Item
                key={state.id}
                title={state.name}
                current={state.id === shown}
                {...(index === 0 ? { description: 'The screen opens in this state' } : {})}
                onSelect={() => show(state.id)}
                {...(writable
                  ? {
                      trailingActions: [
                        {
                          id: 'rename',
                          label: 'Rename',
                          icon: 'edit' as const,
                          onSelect: () => {
                            setOpened((count) => count + 1)
                            setRenaming(state.id)
                          },
                        },
                        {
                          id: 'duplicate',
                          label: 'Duplicate',
                          icon: 'duplicate' as const,
                          onSelect: () => duplicate(state.id),
                        },
                        {
                          id: 'up',
                          label: 'Move up',
                          icon: 'up' as const,
                          disabled: index === 0,
                          onSelect: () => move(state.id, -1),
                        },
                        {
                          id: 'down',
                          label: 'Move down',
                          icon: 'down' as const,
                          disabled: index === states.length - 1,
                          onSelect: () => move(state.id, 1),
                        },
                        {
                          id: 'delete',
                          label: 'Delete',
                          icon: 'delete' as const,
                          tone: 'danger' as const,
                          onSelect: () => askToRemove(state.id),
                        },
                      ],
                      actionsLabel: (title: string) => `Actions for the state ${title}`,
                    }
                  : {})}
              />
            ))}
          </List>
          {writable ? (
            <Inline>
              <Button
                variant="outline"
                tone="neutral"
                size="sm"
                icon="add"
                label="Add a state"
                onClick={() => {
                  setOpened((count) => count + 1)
                  setAdding(true)
                }}
              />
            </Inline>
          ) : null}
        </Stack>
      )}
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
      {shownState === undefined || sources.length === 0 ? null : (
        <Stack gap={3}>
          <Stack gap={1}>
            <Heading level={4} size="md">{`Data in “${shownState.name}”`}</Heading>
            <Text size="sm" tone="secondary">
              What this screen shows in this state. A value left empty is filled with sample data.
            </Text>
          </Stack>
          {states.length > 1 && writable ? (
            <Switch
              label="Change every state"
              checked={everyState}
              onCheckedChange={setEveryState}
            />
          ) : null}
          {sources.map((source) => {
            const value = sourceValue(screen, source, shownState.id)
            const write = (next: typeof value) =>
              writable &&
              run(
                {
                  ok: true,
                  ops: writeSource(screen, source, next, {
                    states: everyState ? states.map((state) => state.id) : [shownState.id],
                  }),
                },
                `Change “${source.label}” in ${everyState ? 'every state' : `“${shownState.name}”`}`,
                `state-data:${screen.id}:${source.key}:${everyState ? '*' : shownState.id}`,
              )
            return (
              <Stack key={source.key} gap={2}>
                <ValueEditor
                  label={source.label}
                  shape={source.shape}
                  value={value}
                  optional
                  onChange={write}
                />
                {value === undefined && writable ? (
                  <SampleStart source={source} onStart={write} />
                ) : null}
              </Stack>
            )
          })}
        </Stack>
      )}
      <AddStateDialog
        key={`add-${opened}`}
        open={adding}
        onOpenChange={setAdding}
        screen={screen}
        from={shown}
        onAdd={(name, from) => {
          const planned = addState(screen, name, from)
          if (!planned.ok) return planned.reason
          if (run(planned, `Add the state “${name.trim()}”`) && planned.id !== undefined) {
            show(planned.id)
          }
          return undefined
        }}
      />
      <RenameStateDialog
        key={`rename-${opened}`}
        open={renaming !== null}
        onOpenChange={(open) => !open && setRenaming(null)}
        screen={screen}
        id={renaming}
        onRename={(name) => {
          if (renaming === null) return undefined
          const planned = renameState(screen, renaming, name)
          if (!planned.ok) return planned.reason
          run(planned, `Rename the state to “${name.trim()}”`)
          return undefined
        }}
      />
      <DeleteStateDialog
        screen={screen}
        project={project}
        id={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={() => deleting !== null && remove(deleting)}
      />
    </Stack>
  )
}

/** Asks for a new state's name and the data it starts with. */
function AddStateDialog({
  open,
  onOpenChange,
  screen,
  from,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  screen: Screen
  /** The state on show, whose data the new state starts with unless the person chooses none. */
  from: string | undefined
  /** Adds the state: nothing when it is added, else why not. */
  onAdd: (name: string, from: string | undefined) => string | undefined
}) {
  const states = screen.states ?? []
  const [name, setName] = useState(() =>
    freeName(screen, states.length === 0 ? 'Default' : 'New state'),
  )
  const [start, setStart] = useState<string>(from ?? '')
  const [error, setError] = useState<string | undefined>(undefined)
  const close = () => {
    setError(undefined)
    onOpenChange(false)
  }
  const save = () => {
    const refused = onAdd(name, start === '' ? undefined : start)
    if (refused === undefined) close()
    else setError(refused)
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Add a state"
      description="A state is the screen with one set of data, such as empty, loading or full."
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={close} />
          <Button label="Add" onClick={save} />
        </>
      }
    >
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          save()
        }}
      >
        <Stack gap={4}>
          <FormField label="Name" required {...(error === undefined ? {} : { error })}>
            <Input
              value={name}
              autoComplete="off"
              onChange={(value) => {
                setName(value)
                setError(undefined)
              }}
            />
          </FormField>
          {states.length === 0 ? null : (
            <FormField label="Start with the data of">
              <Select
                value={start === '' ? null : start}
                emptyOption="No state: sample data"
                options={states.map((state) => ({ value: state.id, label: state.name }))}
                onChange={(value) => setStart(value ?? '')}
              />
            </FormField>
          )}
        </Stack>
      </form>
    </Dialog>
  )
}

/** Asks for a state's new name, and says before saving why a name cannot be used. */
function RenameStateDialog({
  open,
  onOpenChange,
  screen,
  id,
  onRename,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  screen: Screen
  id: string | null
  onRename: (name: string) => string | undefined
}) {
  const current = (screen.states ?? []).find((state) => state.id === id)
  const [name, setName] = useState(current?.name ?? '')
  const [error, setError] = useState<string | undefined>(undefined)
  const close = () => {
    setError(undefined)
    onOpenChange(false)
  }
  const save = () => {
    const refused = id === null ? undefined : (nameFault(screen, name, id) ?? onRename(name))
    if (refused === undefined) close()
    else setError(refused)
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Rename the state"
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={close} />
          <Button label="Rename" onClick={save} />
        </>
      }
    >
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          save()
        }}
      >
        <FormField label="Name" required {...(error === undefined ? {} : { error })}>
          <Input
            value={name}
            autoComplete="off"
            onChange={(value) => {
              setName(value)
              setError(undefined)
            }}
          />
        </FormField>
      </form>
    </Dialog>
  )
}

/** Asks before deleting a state that elements, frames or comments go with. */
function DeleteStateDialog({
  project,
  screen,
  id,
  onOpenChange,
  onConfirm,
}: {
  project: InspectorSectionProps['project']
  screen: Screen
  id: string | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const state = (screen.states ?? []).find((each) => each.id === id)
  const removal = id === null ? undefined : removalOf(project, screen, id)
  const sentences: string[] = []
  if (removal !== undefined) {
    const { elements, frames, threads } = removal
    if (elements.length > 0) {
      const names = elements.map((element) => element.component).join(', ')
      sentences.push(
        elements.length === 1
          ? `One element shows only in this state and is deleted with it: ${names}.`
          : `${elements.length} elements show only in this state and are deleted with it: ${names}.`,
      )
    }
    if (frames > 0) {
      sentences.push(
        frames === 1
          ? 'A frame on the canvas showing it shows the first state instead.'
          : `${frames} frames on the canvas showing it show the first state instead.`,
      )
    }
    if (threads > 0) {
      sentences.push(
        threads === 1
          ? 'A comment on it stays on the screen.'
          : `${threads} comments on it stay on the screen.`,
      )
    }
  }
  sentences.push('You can undo it.')
  return (
    <ConfirmDialog
      open={id !== null}
      onOpenChange={onOpenChange}
      title={`Delete the state “${state?.name ?? ''}”?`}
      description={sentences.join(' ')}
      confirmLabel="Delete"
      onConfirm={onConfirm}
    />
  )
}

/**
 * What a value the state leaves out shows, and a press that writes that sample into the state, so
 * the sample's rows and fields can be changed and taken out one by one, down to an empty list.
 */
function SampleStart({
  source,
  onStart,
}: {
  source: StateSource
  onStart: (value: Json) => void
}) {
  return (
    <Inline gap={2} align="center">
      <Text size="sm" tone="secondary">
        Not set: the canvas shows sample data.
      </Text>
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        label="Start from a sample"
        aria-label={`Start ${source.label} from a sample`}
        onClick={() => {
          const sample = sampleData(source.shape, { name: source.path.at(-1) ?? '' })
          if (sample !== undefined) onStart(sample)
        }}
      />
    </Inline>
  )
}
