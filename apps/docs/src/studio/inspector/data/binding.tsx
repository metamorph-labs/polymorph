import {
  actionsForProp,
  addData,
  dataForProp,
  freeDataName,
  sampleData,
  typeForProp,
  valueOfPath,
  type ActionChoice,
  type DataPath,
  type Json,
  type Operation,
  type Project,
  type ProjectRegistry,
  type Screen,
  type ScreenElement,
  type ScreenValue,
} from '@polymorph/project'
import { Alert, Button, FormField, Menu, Select, Stack } from '@polymorph/react-ui'
import { isActionType } from '@polymorph/spec/action-type'
import { readDataType } from '@polymorph/spec/validate'
import { useState, type ReactNode } from 'react'

import type { Dispatch } from '../../state/context'
import { boundTo } from '../fields'
import { DataDialog, type Answer, type Asking } from './DataDialog'
import { fromWritten, toWritten } from './sources'
import { actionName, actionWords, dataName, eventWords, pathWords } from './words'

/**
 * Showing the screen's data in one selected element, and running the screen's actions from it.
 *
 * A place of the element, a prop or its words, shows a value typed in it or a piece of data. A
 * place that holds a typed value has a button that offers the data it takes, and one that shows
 * data has a choice of it in the value's stead. Either can make a new piece of data there, which
 * starts with what the place showed. A place let go of its data keeps what the data held in the
 * state on show, so nothing on the canvas changes.
 */

/** A place of an element that can show data. */
export interface BindPlace {
  /** The prop, or `null` for the words the element holds, at `index` of its children. */
  prop: string | null
  index?: number
  /** The place in words: "Label". */
  words: string
  type: string
  required: boolean
}

/** What the inspector's fields call to show data in a place. */
export interface Binder {
  /** The data a place takes, where the element is. */
  paths: (place: BindPlace) => DataPath[]
  bind: (place: BindPlace, path: string) => void
  /** Leaves the place holding what the data held. */
  release: (place: BindPlace, path: string) => void
  /** Takes the place's value off, whatever it holds. */
  clear: (place: BindPlace) => void
  /** Opens the dialog that makes data for the place. */
  ask: (place: BindPlace) => void
  actions: (place: BindPlace) => ActionChoice[]
  run: (place: BindPlace, action: string | null, tell: string | null) => void
  /** Why the last change was refused, or `null`. */
  refused: ReactNode
  /** The dialog, while it is open. */
  dialog: ReactNode
}

export interface BinderSlot {
  project: Project
  screen: Screen
  element: ScreenElement
  /** The state on show. */
  state: string | undefined
  registry: ProjectRegistry
  dispatch: Dispatch
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

/** Props whose data is named after the element alone: a field's value, a heading's words. */
const PLAIN_PLACES = new Set(['value', 'checked', 'label', 'title', 'data', 'items', 'text'])

/** A first name for data made for a place: from the element's own label where it has one. */
function firstName(screen: Screen, element: ScreenElement, place: BindPlace): string {
  const label = element.props?.['label'] ?? element.props?.['title']
  const member = element.component.replace(/\./g, '')
  const own =
    typeof label === 'string' && label.length <= 24 && dataName(label) !== ''
      ? dataName(label)
      : member.charAt(0).toLowerCase() + member.slice(1)
  if (isActionType(place.type)) {
    const act = typeof label === 'string' && label.length <= 24 ? actionName(label) : ''
    return freeDataName(screen, act === '' ? (place.prop ?? 'onPress') : act)
  }
  const plain = place.prop === null || PLAIN_PLACES.has(place.prop)
  return freeDataName(screen, plain ? own : `${own}${capital(place.prop as string)}`)
}

export function useBinder({ screen, element, state, registry, dispatch }: BinderSlot): Binder {
  const [asking, setAsking] = useState<{ place: BindPlace; asking: Asking } | null>(null)
  const [error, setError] = useState<string | undefined>(undefined)

  /** The operation that writes a place: its prop, or the words at its index. */
  const write = (place: BindPlace, value: ScreenValue | undefined): Operation => {
    if (place.prop !== null) {
      return {
        type: 'element.setProp',
        screen: screen.id,
        id: element.id,
        name: place.prop,
        ...(value === undefined ? {} : { value }),
      }
    }
    const children = [...(element.children ?? [])]
    children.splice(place.index ?? 0, 1, ...(value === undefined ? [] : [value]))
    return { type: 'element.setChildren', screen: screen.id, id: element.id, children }
  }
  const run = (ops: Operation[], label: string): string | undefined => {
    const result = dispatch(ops, { label })
    const why = result.ok
      ? undefined
      : (result.faults[0]?.message ?? 'Studio could not make this change.')
    setError(why)
    return why
  }
  const heldIn = (place: BindPlace): ScreenValue | undefined =>
    place.prop === null ? element.children?.[place.index ?? 0] : element.props?.[place.prop]
  const called = (place: BindPlace) => `${element.component}: ${place.words.toLowerCase()}`

  const save = (place: BindPlace, answer: Answer): string | undefined => {
    const { name, type } = answer
    if (isActionType(type)) {
      const id = tellFirst(screen, element, type, registry)
      return run(
        [
          ...addData(screen, { name, type }, registry),
          write(place, { $: name, ...(id === null ? {} : { with: [id] }) } as ScreenValue),
        ],
        `${called(place)} runs a new action, “${actionWords(name)}”`,
      )
    }
    // The data starts with what the place showed, so the canvas stays as it was.
    const bound = boundTo(heldIn(place))
    const shown =
      bound === null
        ? fromWritten(heldIn(place))
        : valueOfPath(screen, element.id, bound, state, registry)
    const shape = readDataType(type, registry.dataTypes ?? [])
    const value: Json | undefined = shown ?? sampleData(shape, { name: place.prop ?? 'text' })
    return run(
      [
        ...addData(screen, { name, type, ...(value === undefined ? {} : { value }) }, registry),
        write(place, { $: name } as ScreenValue),
      ],
      `${called(place)} shows new data, “${pathWords(name)}”`,
    )
  }

  return {
    paths: (place) => dataForProp(screen, element, place, registry),
    bind: (place, path) => {
      run([write(place, { $: path } as ScreenValue)], `${called(place)} shows “${pathWords(path)}”`)
    },
    release: (place, path) => {
      const value = valueOfPath(screen, element.id, path, state, registry)
      const words = place.prop === null && typeof value === 'number' ? String(value) : value
      run(
        [write(place, words === undefined || words === null ? undefined : toWritten(words))],
        `${called(place)} shows a value of its own`,
      )
    },
    clear: (place) => {
      run([write(place, undefined)], `${called(place)} not set`)
    },
    ask: (place) => {
      setError(undefined)
      setAsking({
        place,
        asking: {
          for: 'prop',
          type: isActionType(place.type)
            ? typeOfAction(screen, element, place, registry)
            : typeForProp(screen, element, place, registry),
          name: firstName(screen, element, place),
        },
      })
    },
    actions: (place) => actionsForProp(screen, element.id, place, registry),
    run: (place, action, tell) => {
      run(
        [
          write(
            place,
            action === null
              ? undefined
              : ({ $: action, ...(tell === null ? {} : { with: [tell] }) } as ScreenValue),
          ),
        ],
        action === null
          ? `${called(place)} runs nothing`
          : `${called(place)} runs “${actionWords(action)}”`,
      )
    },
    refused: error === undefined ? null : <Alert tone="danger">{error}</Alert>,
    dialog:
      asking === null ? null : (
        <DataDialog
          asking={asking.asking}
          screen={screen}
          registry={registry}
          onClose={() => setAsking(null)}
          onSave={(answer) => save(asking.place, answer)}
        />
      ),
  }
}

/** The item's own id where an element is drawn for a list, when an action of this type takes it. */
function tellFirst(
  screen: Screen,
  element: ScreenElement,
  type: string,
  registry: ProjectRegistry,
): string | null {
  const made = { ...screen, inputs: [...screen.inputs, { name: 'onNew', type }] }
  const choice = actionsForProp(made, element.id, { type: '() => void' }, registry).find(
    (each) => each.name === 'onNew',
  )
  return choice?.tells[0] ?? null
}

/**
 * The type a new action for an event is given. Inside a list it is told the item's `id`, so the
 * code knows which was pressed; elsewhere it is told what the event hands it, or nothing where the
 * event hands it only the browser's own event.
 */
function typeOfAction(
  screen: Screen,
  element: ScreenElement,
  place: BindPlace,
  registry: ProjectRegistry,
): string {
  const id = tellFirst(screen, element, '(id: string) => void', registry)
  if (id !== null && /(^|\.)id$/.test(id)) return '(id: string) => void'
  const own = typeForProp(screen, element, place, registry)
  return /Event\b|EventHandler/.test(own) ? '() => void' : own
}

/** The value a choice holds for "make a new one", which no path can be. */
const NEW = '+new'

/** The data a place takes, in groups: each list's item by its name, then the screen's own. */
function groupsOf(paths: readonly DataPath[]) {
  const option = (path: DataPath) => ({ value: path.path, label: pathWords(path.path) })
  const items = paths.filter((path) => path.from === 'item')
  const own = paths.filter((path) => path.from === 'screen')
  return [
    ...(items.length > 0 ? [{ label: 'Of each item', options: items.map(option) }] : []),
    ...(own.length > 0 ? [{ label: 'Of the screen', options: own.map(option) }] : []),
  ]
}

/** The button beside a field that shows data in it. */
export function BindButton({ place, binder }: { place: BindPlace; binder: Binder }) {
  const paths = binder.paths(place)
  const choose = (path: DataPath) => ({
    label: pathWords(path.path),
    onSelect: () => binder.bind(place, path.path),
  })
  return (
    <Menu
      align="end"
      trigger={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="link"
          label={`Show data in ${place.words}`}
        />
      }
      items={[
        ...paths.map(choose),
        ...(paths.length > 0 ? [{ kind: 'separator' as const }] : []),
        { label: 'New data…', icon: 'add', onSelect: () => binder.ask(place) },
      ]}
    />
  )
}

/** A place that shows data: which, with a way to change it, make a new one or let go of it. */
export function BoundField({
  place,
  path,
  binder,
  disabled,
}: {
  place: BindPlace
  path: string
  binder: Binder
  disabled: boolean
}) {
  const paths = binder.paths(place)
  const groups = groupsOf(paths)
  // Data an older version or an agent bound, whose type cannot be read, is still named.
  const listed = paths.some((each) => each.path === path)
  return (
    <FormField label={place.words} required={place.required} description="Shows the screen’s data.">
      <Select
        size="sm"
        value={path}
        disabled={disabled}
        emptyOption="A value of its own"
        options={[
          ...(listed ? [] : [{ value: path, label: pathWords(path) }]),
          ...groups,
          { value: NEW, label: 'New data…' },
        ]}
        onChange={(next) => {
          if (next === NEW) binder.ask(place)
          else if (next === null) binder.release(place, path)
          else if (next !== path) binder.bind(place, next)
        }}
      />
    </FormField>
  )
}

/** The value a data prop's choice holds for data the element keeps itself. */
const OWN = '+own'

/**
 * Where a prop that takes a list or a group of fields gets it: from the element, which then holds
 * the same data in every state, or from the screen's data.
 */
export function SourceField({
  place,
  value,
  binder,
  disabled,
  onOwn,
}: {
  place: BindPlace
  value: ScreenValue | undefined
  binder: Binder
  disabled: boolean
  /** Gives the element data of its own where it has none, starting from a sample. */
  onOwn: () => void
}) {
  const paths = binder.paths(place)
  const path = boundTo(value)
  const listed = path === null || paths.some((each) => each.path === path)
  return (
    <FormField label={`${place.words} from`} required={place.required}>
      <Select
        size="sm"
        value={path ?? (value === undefined ? null : OWN)}
        disabled={disabled}
        {...(place.required ? { placeholder: 'Choose where from' } : { emptyOption: 'Not set' })}
        options={[
          { value: OWN, label: 'This element’s own' },
          ...(listed ? [] : [{ value: path, label: pathWords(path) }]),
          ...groupsOf(paths),
          { value: NEW, label: 'New data…' },
        ]}
        onChange={(next) => {
          if (next === NEW) binder.ask(place)
          else if (next === null) binder.clear(place)
          else if (next !== OWN) binder.bind(place, next)
          else if (path !== null) binder.release(place, path)
          else if (value === undefined) onOwn()
        }}
      />
    </FormField>
  )
}

/** An event of the element: the action it runs, and what of the list's item it tells it. */
export function EventField({
  place,
  value,
  binder,
  disabled,
}: {
  place: BindPlace
  value: ScreenValue | undefined
  binder: Binder
  disabled: boolean
}) {
  const choices = binder.actions(place)
  const action = boundAction(value)
  const chosen = choices.find((each) => each.name === action?.name)
  const words = eventWords(place.prop ?? '')
  return (
    <Stack gap={2}>
      <FormField label={words} required={place.required}>
        <Select
          size="sm"
          value={action?.name ?? null}
          disabled={disabled}
          {...(place.required ? { placeholder: 'Choose an action' } : { emptyOption: 'Nothing' })}
          options={[
            ...(action === null || chosen !== undefined
              ? []
              : [{ value: action.name, label: actionWords(action.name) }]),
            ...choices.map((each) => ({ value: each.name, label: actionWords(each.name) })),
            { value: NEW, label: 'New action…' },
          ]}
          onChange={(next) => {
            if (next === NEW) binder.ask(place)
            else if (next === null) binder.run(place, null, null)
            else {
              const tells = choices.find((each) => each.name === next)?.tells ?? []
              binder.run(place, next, tells[0] ?? null)
            }
          }}
        />
      </FormField>
      {chosen !== undefined && chosen.tells.length > 0 ? (
        <FormField label={`${words}, tell it`}>
          <Select
            size="sm"
            value={action?.tell ?? null}
            disabled={disabled}
            emptyOption="Nothing about the item"
            options={chosen.tells.map((path) => ({ value: path, label: pathWords(path) }))}
            onChange={(tell) => binder.run(place, chosen.name, tell)}
          />
        </FormField>
      ) : null}
    </Stack>
  )
}

/** The action an event is bound to, and what it is told first. */
function boundAction(value: ScreenValue | undefined): { name: string; tell: string | null } | null {
  const name = boundTo(value)
  if (name === null) return null
  const told = (value as { with?: unknown }).with
  return { name, tell: Array.isArray(told) && typeof told[0] === 'string' ? told[0] : null }
}
