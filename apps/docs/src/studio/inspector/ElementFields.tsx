import type {
  Operation,
  Place,
  Project,
  ProjectRegistry,
  Screen,
  ScreenElement,
  ScreenValue,
} from '@polymorph/project'
import {
  Button,
  Collapsible,
  Combobox,
  DescriptionList,
  FormField,
  Heading,
  Inline,
  Input,
  Menu,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
} from '@polymorph/react-ui'

import { drawnData } from '../../screen/expand'
import { nodeName, quoted } from '../screen/commands'
import { contentOf, textTarget } from '../screen/layers'
import type { Dispatch } from '../state/context'
import {
  BindButton,
  BoundField,
  EventField,
  useBinder,
  type BindPlace,
  type Binder,
} from './data/binding'
import { pathWords } from './data/words'
import { useDefaults } from './defaults'
import {
  boundTo,
  memberFields,
  memberOf,
  valueWords,
  type FieldGroup,
  type EventField as MemberEvent,
  type PlaceField,
  type PropField,
} from './fields'

/**
 * The inspector's fields for what is selected on a screen: one element's props, or the props
 * several selected elements share. Each change is one step of the history, labelled in a
 * designer's words ("Button: variant Soft"); typing in one field goes on as one step.
 *
 * Simple controls come first, the text and the look. What a member does and what a screen reader
 * says are behind "More". A prop that holds other elements is listed with what it holds, as a
 * place; the layers show them and the elements in them are selected there.
 */

/** A value several selected elements do not share. */
const MIXED = Symbol('mixed')
type Shown = ScreenValue | undefined | typeof MIXED

/** The words the groups are headed with. */
const GROUP_WORDS: Record<FieldGroup, string> = {
  content: 'Labels',
  look: 'Look',
  behaviour: 'Behaviour',
  accessibility: 'Accessibility',
}

export interface ElementFieldsProps {
  project: Project
  screen: Screen
  places: readonly Place[]
  registry: ProjectRegistry
  /** The state on show, whose values a place let go of its data keeps. */
  state: string | undefined
  writable: boolean
  dispatch: Dispatch
}

export function ElementFields({
  project,
  screen,
  places,
  registry,
  state,
  writable,
  dispatch,
}: ElementFieldsProps) {
  const elements = places.flatMap((place) =>
    'component' in place.node ? [place.node as ScreenElement] : [],
  )
  const first = places[0]
  if (first === undefined) return null
  const one = places.length === 1
  const title = one ? nodeName(first.node, project) : `${String(places.length)} elements`

  // A placed block is changed where the block is defined, so it has no props here.
  if (elements.length < places.length) {
    return (
      <Stack gap={3}>
        <Heading level={3} size="md">
          {title}
        </Heading>
        <Text size="sm" tone="secondary">
          {one
            ? 'This is a block. Change it where the block is defined, and every place it is used follows.'
            : 'Some of these are blocks, which share no props with elements.'}
        </Text>
      </Stack>
    )
  }

  return (
    <ElementProps
      project={project}
      screen={screen}
      elements={elements}
      title={title}
      registry={registry}
      state={state}
      writable={writable}
      dispatch={dispatch}
    />
  )
}

/** The fields every selected element's member has, with the same type. */
function sharedFields(registry: ProjectRegistry, elements: readonly ScreenElement[]) {
  const read = elements.map((element) => {
    const member = memberOf(registry, element.component)
    return member === undefined ? { fields: [], places: [], events: [] } : memberFields(member)
  })
  const [head, ...rest] = read
  if (head === undefined) return { fields: [], places: [], events: [] }
  const same = (field: PropField) =>
    rest.every((other) =>
      other.fields.some(
        (each) =>
          each.name === field.name &&
          JSON.stringify(each.control) === JSON.stringify(field.control),
      ),
    )
  const one = elements.length === 1
  return {
    fields: head.fields.filter(same),
    places: one ? head.places : [],
    events: one ? head.events : [],
  }
}

function ElementProps({
  project,
  screen,
  elements,
  title,
  registry,
  state,
  writable,
  dispatch,
}: {
  project: Project
  screen: Screen
  elements: readonly ScreenElement[]
  title: string
  registry: ProjectRegistry
  state: string | undefined
  writable: boolean
  dispatch: Dispatch
}) {
  const first = elements[0] as ScreenElement
  const one = elements.length === 1
  const sameMember = elements.every((element) => element.component === first.component)
  const member = memberOf(registry, first.component)
  const defaults = useDefaults(sameMember ? member?.spec : null)
  const { fields, places, events } = sharedFields(registry, elements)
  const binder = useBinder({ project, screen, element: first, state, registry, dispatch })
  const tag = `inspector:${screen.id}:${elements.map((element) => element.id).join(',')}`

  /** The value the selected elements hold for a prop, or `MIXED`. */
  const shown = (name: string): Shown => {
    const values = elements.map((element) => element.props?.[name])
    const [head] = values
    return values.every((value) => JSON.stringify(value) === JSON.stringify(head)) ? head : MIXED
  }

  /**
   * Sets a prop on every selected element, or takes it off, as one step. Typing in a field goes
   * on as one step until another edit; each choice is a step of its own.
   */
  const set = (field: PropField, value: ScreenValue | undefined, words: string) => {
    const typed = field.control.kind === 'text' || field.control.kind === 'number'
    const ops: Operation[] = elements.map((element) => ({
      type: 'element.setProp',
      screen: screen.id,
      id: element.id,
      name: field.name,
      ...(value === undefined ? {} : { value }),
    }))
    dispatch(ops, {
      label: `${title}: ${field.words.toLowerCase()} ${words}`,
      ...(typed ? { tag: `${tag}:${field.name}` } : {}),
    })
  }

  const text = one ? textTarget(first) : null
  // An element that draws words it holds and holds nothing yet takes its first words here, beside
  // a prop it draws as text, such as an Alert's title, which has a field of its own.
  const wordless = one && takesWords(member) && (first.children ?? []).length === 0
  const content = one
    ? contentOf(first, drawnData(screen as unknown as Record<string, unknown>, state))
    : null
  const groups = (['content', 'look', 'behaviour', 'accessibility'] as const).map((group) => ({
    group,
    fields: fields.filter((field) => field.group === group),
  }))
  // The words and data an element holds beside its props. Each of its own words can show data.
  const words: BindPlace = {
    prop: null,
    index: text?.kind === 'child' ? text.index : 0,
    words: 'Text',
    type: member?.props.find((prop) => prop.name === 'children')?.type ?? 'string',
    required: false,
  }
  const boundWords = one
    ? (first.children ?? []).flatMap((child, index) => {
        const path = boundTo(child as ScreenValue)
        return path === null ? [] : [{ index, path }]
      })
    : []
  // What a press runs is asked first; what else an element reports is behind "More".
  const mainEvents = events.filter(
    (event) =>
      event.required || MAIN_EVENTS.has(event.name) || first.props?.[event.name] !== undefined,
  )
  const moreEvents = events.filter((event) => !mainEvents.includes(event))
  const simple = groups.filter((each) => each.group === 'content' || each.group === 'look')
  const more = groups.filter((each) => each.group === 'behaviour' || each.group === 'accessibility')
  const setInMore = more
    .flatMap((each) => each.fields)
    .filter((field) => shown(field.name) !== undefined).length
  // The needed props the element does not set yet.
  const missing = fields.filter(
    (field) => field.required && first.props?.[field.name] === undefined,
  )

  const drawEvent = (event: MemberEvent) => (
    <EventField
      key={event.name}
      place={placeFor(event)}
      value={first.props?.[event.name]}
      binder={binder}
      disabled={!writable}
    />
  )

  const draw = (field: PropField) => (
    <PropControl
      key={field.name}
      field={field}
      value={shown(field.name)}
      fallback={defaults.get(field.name)}
      project={project}
      binder={one ? binder : null}
      disabled={!writable}
      onSet={set}
    />
  )

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          {title}
        </Heading>
        {content === null ? null : (
          <Text size="sm" tone="secondary">
            {content}
          </Text>
        )}
        {missing.length > 0 && one ? (
          <Text size="sm" tone="secondary">
            {`Needs ${missing.map((field) => field.words.toLowerCase()).join(', ')}.`}
          </Text>
        ) : null}
      </Stack>
      {one ? binder.refused : null}
      {boundWords.map(({ index, path }) => (
        <BoundField
          key={index}
          place={{ ...words, index }}
          path={path}
          binder={binder}
          disabled={!writable}
        />
      ))}
      {text?.kind === 'child' || wordless ? (
        <FormField
          label="Text"
          labelEnd={writable ? <BindButton place={words} binder={binder} /> : null}
          description={
            wordless
              ? 'The words it shows inside.'
              : 'Double-click it on the screen to edit it there too.'
          }
        >
          <Textarea
            rows={2}
            autosize
            value={text?.kind === 'child' ? text.text : ''}
            disabled={!writable}
            onChange={(next) => {
              // Its first words are a new text child; later ones change that child.
              if (text?.kind !== 'child' && next === '') return
              dispatch(
                [
                  text?.kind === 'child'
                    ? {
                        type: 'element.setText',
                        screen: screen.id,
                        id: first.id,
                        index: text.index,
                        text: next === '' ? null : next,
                      }
                    : {
                        type: 'element.setText',
                        screen: screen.id,
                        id: first.id,
                        index: 0,
                        text: next,
                        insert: true,
                      },
                ],
                { label: `${title}: text ${quoted(next)}`, tag: `${tag}:text` },
              )
            }}
          />
        </FormField>
      ) : null}
      {simple.map(({ group, fields: listed }) =>
        listed.length === 0 ? null : (
          <Stack key={group} gap={3}>
            <Heading level={4} size="md">
              {GROUP_WORDS[group]}
            </Heading>
            {listed.map(draw)}
          </Stack>
        ),
      )}
      {mainEvents.length > 0 ? (
        <Stack gap={3}>
          <Heading level={4} size="md">
            Actions
          </Heading>
          {mainEvents.map(drawEvent)}
        </Stack>
      ) : null}
      {more.some((each) => each.fields.length > 0) || moreEvents.length > 0 ? (
        <Collapsible label={setInMore > 0 ? `More (${String(setInMore)} set)` : 'More'}>
          <Stack gap={5}>
            {more.map(({ group, fields: listed }) =>
              listed.length === 0 ? null : (
                <Stack key={group} gap={3}>
                  <Heading level={4} size="md">
                    {GROUP_WORDS[group]}
                  </Heading>
                  {listed.map(draw)}
                </Stack>
              ),
            )}
            {moreEvents.length > 0 ? (
              <Stack gap={3}>
                <Heading level={4} size="md">
                  More actions
                </Heading>
                {moreEvents.map(drawEvent)}
              </Stack>
            ) : null}
          </Stack>
        </Collapsible>
      ) : null}
      {one && places.length + (takesChildren(member) ? 1 : 0) > 0 ? (
        <Places
          element={first}
          places={places}
          inside={takesChildren(member)}
          project={project}
          binder={binder}
          writable={writable}
          onWords={(place, next) =>
            dispatch(
              [
                {
                  type: 'element.setProp',
                  screen: screen.id,
                  id: first.id,
                  name: place.name,
                  ...(next === null ? {} : { value: next }),
                },
              ],
              {
                label: `${title}: ${place.words.toLowerCase()} ${next === null ? 'not set' : quoted(next)}`,
                tag: `${tag}:${place.name}`,
              },
            )
          }
        />
      ) : null}
      {fields.length === 0 && places.length === 0 && !one ? (
        <Text size="sm" tone="secondary">
          These elements share no props you can set together.
        </Text>
      ) : null}
      {one ? binder.dialog : null}
    </Stack>
  )
}

/** The events a designer sets first: a press, a choice, a change, a form sent. */
const MAIN_EVENTS = new Set([
  'onClick',
  'onPress',
  'onSelect',
  'onChange',
  'onCheckedChange',
  'onSubmit',
  'onSend',
  'onConfirm',
  'onRowClick',
])

/** A prop as a place the screen's data or actions can fill. */
const placeFor = (prop: {
  name: string
  words: string
  type: string
  required: boolean
}): BindPlace => ({
  prop: prop.name,
  words: prop.words,
  type: prop.type,
  required: prop.required,
})

/** Whether a member draws words it is given as children: its `children` prop takes text. */
function takesWords(member: ReturnType<typeof memberOf>): boolean {
  const prop = member?.props.find((each) => each.name === 'children')
  return prop !== undefined && /\bstring\b|ReactNode/.test(prop.type)
}

/** Whether a member draws children it is given: its `children` prop takes nodes. */
function takesChildren(member: ReturnType<typeof memberOf>): boolean {
  const prop = member?.props.find((each) => each.name === 'children')
  return prop !== undefined && /ReactNode|ReactElement|JSX\.Element/.test(prop.type)
}

/**
 * The places an element has for other elements, and what each holds now. A place can hold words or
 * show data instead, and then it has a field of its own under the list.
 */
function Places({
  element,
  places,
  inside,
  project,
  binder,
  writable,
  onWords,
}: {
  element: ScreenElement
  places: readonly PlaceField[]
  inside: boolean
  project: Project
  binder: Binder
  writable: boolean
  /** Writes a place's words, or empties it. */
  onWords: (place: PlaceField, words: string | null) => void
}) {
  const nodesOf = (value: unknown): ScreenElement[] =>
    (Array.isArray(value) ? value : value === undefined ? [] : [value]).filter(
      (item): item is ScreenElement =>
        typeof item === 'object' && item !== null && ('component' in item || '$block' in item),
    )
  const holds = (value: unknown): string => {
    const nodes = nodesOf(value)
    if (nodes.length === 0) {
      return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? 'Drawn from the screen’s data'
        : 'Nothing yet'
    }
    if (nodes.length === 1) return nodeName(nodes[0] as ScreenElement, project)
    return `${String(nodes.length)} elements`
  }
  const asWords = (place: PlaceField) => typeof element.props?.[place.name] === 'string'
  const bound = (place: PlaceField) => boundTo(element.props?.[place.name])
  const listed = places.filter((place) => !asWords(place) && bound(place) === null)
  const empty = listed.filter((place) => element.props?.[place.name] === undefined)
  const items = [
    ...(inside ? [{ term: 'Inside', detail: holds(element.children ?? []) }] : []),
    ...listed.map((place) => ({
      term: place.required ? `${place.words} (needed)` : place.words,
      detail: holds(element.props?.[place.name]),
    })),
  ]
  return (
    <Stack gap={3}>
      <Heading level={4} size="md">
        Places for other elements
      </Heading>
      {items.length === 0 ? null : <DescriptionList items={items} />}
      {places.map((place) => {
        const path = bound(place)
        if (path !== null) {
          return (
            <BoundField
              key={place.name}
              place={placeFor(place)}
              path={path}
              binder={binder}
              disabled={!writable}
            />
          )
        }
        if (!asWords(place)) return null
        return (
          <FormField
            key={place.name}
            label={place.words}
            required={place.required}
            labelEnd={writable ? <BindButton place={placeFor(place)} binder={binder} /> : null}
          >
            <Input
              size="sm"
              value={element.props?.[place.name] as string}
              disabled={!writable}
              onChange={(next) => onWords(place, next === '' && !place.required ? null : next)}
            />
          </FormField>
        )
      })}
      {writable && empty.length > 0 ? (
        <Inline>
          <Menu
            trigger={
              <Button
                variant="outline"
                tone="neutral"
                size="sm"
                icon="add"
                label="Put words or data in a place"
              />
            }
            items={empty.map((place) => ({
              kind: 'submenu' as const,
              label: place.words,
              items: [
                { label: 'Words', onSelect: () => onWords(place, place.words) },
                ...binder.paths(placeFor(place)).map((path) => ({
                  label: pathWords(path.path),
                  onSelect: () => binder.bind(placeFor(place), path.path),
                })),
                {
                  label: 'New data…',
                  icon: 'add' as const,
                  onSelect: () => binder.ask(placeFor(place)),
                },
              ],
            }))}
          />
        </Inline>
      ) : null}
    </Stack>
  )
}

/** The words a default is shown with, for the field's description. */
function defaultWords(field: PropField, fallback: string | undefined): string | undefined {
  // A spec's table writes "required" where a prop has no default; the field's mark says that.
  if (fallback === undefined || field.required || /^required$/i.test(fallback)) return undefined
  if (field.control.kind === 'switch')
    return `Off unless set${fallback === 'true' ? ', on by default' : ''}`
  return `Default: ${valueWords(field.control.kind === 'choice' && /^-?\d+$/.test(fallback) ? Number(fallback) : fallback)}`
}

/** One prop's control. */
function PropControl({
  field,
  value,
  fallback,
  project,
  binder,
  disabled,
  onSet,
}: {
  field: PropField
  value: Shown
  fallback: string | undefined
  project: Project
  /** Shows data in the prop, or `null` while several elements are selected. */
  binder: Binder | null
  disabled: boolean
  onSet: (field: PropField, value: ScreenValue | undefined, words: string) => void
}) {
  const bound = value === MIXED ? null : boundTo(value)
  const asset =
    value !== MIXED && typeof value === 'object' && value !== null && '$asset' in value
      ? (project.assets[String(value.$asset)]?.name ?? 'An asset')
      : null

  if (bound !== null && binder !== null) {
    return <BoundField place={placeFor(field)} path={bound} binder={binder} disabled={disabled} />
  }
  // A value several elements bind, or an asset, is shown and not edited here.
  if (bound !== null || asset !== null) {
    return (
      <FormField
        label={field.words}
        required={field.required}
        description={bound !== null ? 'Shows the screen’s data.' : 'One of your brand files.'}
      >
        <Input size="sm" readOnly value={bound !== null ? `{${bound}}` : (asset ?? '')} />
      </FormField>
    )
  }

  const control = field.control
  const explicit = value === MIXED ? undefined : value
  const note = defaultWords(field, fallback)
  // A choice of look seldom follows data, so it offers the link only where some data fits.
  const linked =
    binder !== null &&
    !disabled &&
    (field.group !== 'look' || binder.paths(placeFor(field)).length > 0)
  const link = linked ? <BindButton place={placeFor(field)} binder={binder} /> : null

  switch (control.kind) {
    case 'switch': {
      const on = explicit === undefined ? fallback === 'true' : explicit === true
      const toggle = (
        <Switch
          label={value === MIXED ? `${field.words} (mixed)` : field.words}
          checked={on}
          disabled={disabled}
          onCheckedChange={(next) =>
            onSet(
              field,
              next === (fallback === 'true') && !field.required ? undefined : next,
              valueWords(next),
            )
          }
        />
      )
      return link === null ? (
        toggle
      ) : (
        <Inline justify="between" align="center">
          {toggle}
          {link}
        </Inline>
      )
    }
    case 'text':
      return (
        <FormField label={field.words} required={field.required} description={note} labelEnd={link}>
          <Input
            size="sm"
            value={typeof explicit === 'string' ? explicit : ''}
            placeholder={
              value === MIXED ? 'Mixed' : fallback === undefined ? '' : valueWords(fallback)
            }
            disabled={disabled}
            onChange={(next) =>
              onSet(field, next === '' && !field.required ? undefined : next, quoted(next))
            }
          />
        </FormField>
      )
    case 'number':
      return (
        <FormField label={field.words} required={field.required} description={note} labelEnd={link}>
          <NumberInput
            size="sm"
            value={typeof explicit === 'number' ? explicit : null}
            placeholder={value === MIXED ? 'Mixed' : (fallback ?? '')}
            disabled={disabled}
            onChange={(next) =>
              onSet(
                field,
                next === null ? undefined : next,
                next === null ? 'not set' : String(next),
              )
            }
          />
        </FormField>
      )
    case 'search': {
      const options = control.options.map((option) => ({
        value: option,
        label: valueWords(option),
      }))
      return (
        <FormField label={field.words} required={field.required} description={note} labelEnd={link}>
          <Combobox
            size="sm"
            options={options}
            value={typeof explicit === 'string' ? explicit : null}
            placeholder={value === MIXED ? 'Mixed' : 'None'}
            clearable={!field.required}
            disabled={disabled}
            onChange={(next) =>
              onSet(field, next ?? undefined, next === null ? 'none' : valueWords(next))
            }
          />
        </FormField>
      )
    }
    case 'choice': {
      const literal = (raw: string) => control.options.find((option) => String(option) === raw)
      const fallen = fallback === undefined ? undefined : literal(fallback)
      const choose = (raw: string | null) => {
        const next = raw === null ? undefined : literal(raw)
        // Choosing the default takes the prop off, so the element follows the member's default.
        const kept = next === fallen && !field.required ? undefined : next
        onSet(field, kept, next === undefined ? 'not set' : valueWords(next))
      }
      const current = explicit ?? fallen
      const options = control.options.map((option) => ({
        value: String(option),
        label: valueWords(option),
      }))
      if (control.options.length <= 3 && current !== undefined && value !== MIXED) {
        return (
          <FormField
            label={field.words}
            required={field.required}
            description={note}
            labelEnd={link}
          >
            <SegmentedControl
              size="sm"
              label={field.words}
              value={String(current)}
              disabled={disabled}
              onChange={choose}
              options={options}
            />
          </FormField>
        )
      }
      // The list's empty choice names the default, so the field needs no line saying it.
      return (
        <FormField label={field.words} required={field.required} labelEnd={link}>
          <Select
            size="sm"
            options={options}
            value={explicit === undefined ? null : String(explicit)}
            {...(value === MIXED
              ? { placeholder: 'Mixed' }
              : field.required
                ? { placeholder: 'Choose one' }
                : {
                    emptyOption:
                      fallen === undefined ? 'Not set' : `Default (${valueWords(fallen)})`,
                  })}
            disabled={disabled}
            onChange={choose}
          />
        </FormField>
      )
    }
  }
}
