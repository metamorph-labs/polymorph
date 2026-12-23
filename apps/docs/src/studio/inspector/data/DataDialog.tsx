import {
  readDataKind,
  writeDataKind,
  type DataKind,
  type DataPart,
  type PlainData,
  type PlainKind,
  type ProjectRegistry,
  type Screen,
} from '@polymorph/project'
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  FormField,
  Heading,
  Inline,
  Input,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'
import { isActionType } from '@polymorph/spec/action-type'
import { useState, type FormEvent } from 'react'

import { screenTitle } from '../../screen/names'
import {
  actionName,
  dataName,
  dataNameFault,
  inputWords,
  memberTypeWords,
  PLAIN_WORDS,
  typeWords,
} from './words'

/**
 * The dialog that names a piece of the screen's data, or an action, and says what kind it is. It
 * opens to add one, to change one, or to make one for a place that has asked for it, whose kind is
 * the place's own and is not asked.
 */

/** What the dialog is open for. */
export type Asking =
  | { for: 'data' }
  | { for: 'action'; tells?: DataPart[] }
  | { for: 'change'; name: string }
  /** Data or an action of a type a prop takes, with a first name for it. */
  | { for: 'prop'; type: string; name: string }
  /** The list made from the words an element shows. */
  | { for: 'words'; name: string }

/** What a person answered: the code name, the type, and the fields given another name. */
export interface Answer {
  name: string
  type: string
  fields: Record<string, string>
}

/** A field as it is edited: its name in words, and the name it had, when it had one. */
interface Row {
  key: number
  was: string | null
  words: string
  data: PlainData
  /** The choices as typed, with commas between them. */
  options: string
  optional: boolean
}

let rows = 0
const rowOf = (part: DataPart | null): Row => ({
  key: (rows += 1),
  was: part?.name ?? null,
  words: part === null ? '' : screenTitle(part.name),
  data: part ?? { kind: 'words' },
  options: (part?.options ?? []).join(', '),
  optional: part?.optional === true,
})

const choices = (typed: string): string[] => [
  ...new Set(
    typed
      .split(',')
      .map((each) => each.trim())
      .filter((each) => each !== ''),
  ),
]

const plainOf = (data: PlainData, options: string): PlainData => ({
  kind: data.kind,
  ...(data.kind === 'one-of' ? { options: choices(options) } : {}),
  ...(data.empty === true ? { empty: true } : {}),
})

const partOf = (row: Row): DataPart => ({
  name: dataName(row.words),
  ...plainOf(row.data, row.options),
  ...(row.optional ? { optional: true } : {}),
})

/** Props set for a product in code: a member's own fixed words, and its exceptions to the system. */
const SET_IN_CODE = new Set(['messages', 'roleDescriptions', 'patch'])

/**
 * The vocabulary's data types some member's prop takes whole, alone or as a list, with the one the
 * data has already.
 */
export function memberTypes(
  registry: ProjectRegistry,
  held: DataKind | null = null,
): { type: string; list: boolean }[] {
  const plain = new Set(
    (registry.dataTypes ?? [])
      .filter((type) => (type.params ?? []).length === 0 && (type.union ?? []).length === 0)
      .map((type) => type.name),
  )
  // A chart takes its points written out, so the vocabulary's props never name their type.
  const found = new Map<string, { type: string; list: boolean }>([
    ['ChartDatum[]', { type: 'ChartDatum', list: true }],
  ])
  if (held?.kind === 'member') found.set(`${held.type}${held.list ? '[]' : ''}`, held)
  for (const member of registry.components) {
    for (const prop of member.props) {
      if (SET_IN_CODE.has(prop.name)) continue
      const read = /^(?:readonly )?([A-Z]\w*)(\[\])?(?: \| undefined)?$/.exec(prop.type)
      if (read === null || !plain.has(read[1] as string)) continue
      const each = { type: read[1] as string, list: read[2] !== undefined }
      found.set(`${each.type}${each.list ? '[]' : ''}`, each)
    }
  }
  return [...found.values()].sort((a, b) =>
    memberTypeWords(a.type, a.list).localeCompare(memberTypeWords(b.type, b.list), 'en'),
  )
}

const KIND_OPTIONS = (Object.keys(PLAIN_WORDS) as PlainKind[]).map((kind) => ({
  value: kind as string,
  label: PLAIN_WORDS[kind],
}))

/** The kind chosen, as the select holds it: a member's type as `member:TimelineEvent[]`. */
const chosenOf = (kind: DataKind | null): string =>
  kind === null
    ? 'kept'
    : kind.kind === 'member'
      ? `member:${kind.type}${kind.list ? '[]' : ''}`
      : kind.kind

export function DataDialog({
  asking,
  screen,
  registry,
  onSave,
  onClose,
}: {
  asking: Asking
  screen: Screen
  registry: ProjectRegistry
  /** Makes the change: nothing when it is made, else why it cannot be. */
  onSave: (answer: Answer) => string | undefined
  onClose: () => void
}) {
  const changed =
    asking.for === 'change' ? screen.inputs.find((input) => input.name === asking.name) : undefined
  const fixed = asking.for === 'prop' ? asking.type : undefined
  const isAction = asking.for === 'action' || isActionType(changed?.type ?? fixed ?? 'string')
  const start: DataKind | null =
    changed !== undefined
      ? readDataKind(changed.type, registry.dataTypes ?? [])
      : isAction
        ? { kind: 'action', tells: asking.for === 'action' ? (asking.tells ?? []) : [] }
        : { kind: 'words' }

  const [name, setName] = useState(() =>
    changed !== undefined
      ? inputWords(changed)
      : asking.for === 'prop' || asking.for === 'words'
        ? isAction
          ? inputWords({ name: asking.name, type: '() => void' })
          : screenTitle(asking.name)
        : '',
  )
  const [chosen, setChosen] = useState(chosenOf(start))
  const [plain, setPlain] = useState<Row>(() =>
    rowOf(
      start !== null && start.kind in PLAIN_WORDS
        ? ({ name: '', ...(start as PlainData) } as DataPart)
        : null,
    ),
  )
  const [parts, setParts] = useState<Row[]>(() => {
    if (start?.kind === 'list' || start?.kind === 'group') return start.fields.map(rowOf)
    if (start?.kind === 'action') return start.tells.map(rowOf)
    return [rowOf({ name: 'title', kind: 'words' })]
  })
  const [error, setError] = useState<{ at: 'name' | 'kind'; words: string } | null>(null)
  const types = memberTypes(registry, start)

  // A list and an action told something name their fields; other kinds have none.
  const hasParts = chosen === 'list' || chosen === 'group' || chosen === 'action'
  const asksKind = fixed === undefined && asking.for !== 'words'

  const kindNow = (): DataKind => {
    if (chosen === 'list' || chosen === 'group') return { kind: chosen, fields: parts.map(partOf) }
    if (chosen === 'action') return { kind: 'action', tells: parts.map(partOf) }
    if (chosen.startsWith('member:')) {
      const type = chosen.slice('member:'.length)
      return { kind: 'member', type: type.replace(/\[\]$/, ''), list: type.endsWith('[]') }
    }
    return plainOf({ ...plain.data, kind: chosen as PlainKind }, plain.options)
  }

  /** Why the kind is not finished, or `null`. */
  const kindFault = (): string | null => {
    if (!asksKind || chosen === 'kept') return null
    if (chosen === 'one-of' && choices(plain.options).length < 2) {
      return 'Add at least two choices, separated by commas.'
    }
    if (!hasParts) return null
    if (parts.length === 0) return chosen === 'action' ? null : 'Add at least one field.'
    const names = parts.map((row) => dataName(row.words))
    if (names.some((each) => !/^[a-z]/.test(each))) {
      return 'Field names must start with a letter.'
    }
    if (new Set(names).size < names.length) return 'Two fields have the same name.'
    if (parts.some((row) => row.data.kind === 'one-of' && choices(row.options).length < 2)) {
      return 'Add at least two choices, separated by commas.'
    }
    return null
  }

  const save = () => {
    const code = isAction ? actionName(name) : dataName(name)
    // A name left as it was keeps its code name, whatever words it reads as.
    const kept = changed !== undefined && name === inputWords(changed) ? changed.name : code
    const named = dataNameFault(kept, screen.inputs, changed?.name)
    if (named !== null) return setError({ at: 'name', words: named })
    const kinds = kindFault()
    if (kinds !== null) return setError({ at: 'kind', words: kinds })
    const type =
      fixed ?? (chosen === 'kept' ? (changed?.type ?? 'string') : writeDataKind(kindNow()))
    const fields = hasParts
      ? Object.fromEntries(
          parts.flatMap((row) => (row.was === null ? [] : [[row.was, dataName(row.words)]])),
        )
      : {}
    const refused = onSave({ name: kept, type, fields })
    if (refused === undefined) onClose()
    else setError({ at: 'kind', words: refused })
  }

  const title =
    changed !== undefined
      ? `Edit “${inputWords(changed)}”`
      : asking.for === 'words'
        ? 'Repeat as a list'
        : isAction
          ? 'Add action'
          : 'Add data'
  const description =
    asking.for === 'words'
      ? 'We’ll start your list with this item and add two more to edit.'
      : isAction
        ? 'Something people can do, such as open a ticket.'
        : fixed !== undefined
          ? 'Each state can then show a different value.'
          : 'Content that changes, such as a name or a list.'

  const setPart = (key: number, change: Partial<Row>) => {
    setError(null)
    setParts((held) => held.map((row) => (row.key === key ? { ...row, ...change } : row)))
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={title}
      description={description}
      size={hasParts && asksKind ? 'lg' : 'md'}
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={onClose} />
          <Button label={changed === undefined ? 'Add' : 'Save'} onClick={save} />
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
          <FormField
            label="Name"
            required
            {...(error?.at === 'name' ? { error: error.words } : {})}
          >
            <Input
              value={name}
              autoComplete="off"
              placeholder={isAction ? 'Open ticket' : 'Billing email'}
              onChange={(next) => {
                setName(next)
                setError(null)
              }}
            />
          </FormField>
          {fixed !== undefined && !isAction ? (
            <Text size="sm" tone="secondary">{`Type: ${typeWords(fixed, registry)}`}</Text>
          ) : null}
          {asksKind && !isAction ? (
            <FormField
              label="Type"
              {...(error?.at === 'kind' && !hasParts ? { error: error.words } : {})}
            >
              <Select
                value={chosen}
                options={[
                  ...(start === null
                    ? [{ value: 'kept', label: typeWords(changed?.type ?? 'string', registry) }]
                    : []),
                  ...KIND_OPTIONS,
                  { value: 'list', label: 'List of items' },
                  { value: 'group', label: 'Group' },
                  {
                    label: 'For components',
                    options: types.map((each) => ({
                      value: `member:${each.type}${each.list ? '[]' : ''}`,
                      label: memberTypeWords(each.type, each.list),
                    })),
                  },
                ]}
                onChange={(next) => {
                  if (next !== null) setChosen(next)
                  setError(null)
                }}
              />
            </FormField>
          ) : null}
          {asksKind && chosen === 'one-of' ? (
            <FormField label="Options" description="Separate with commas.">
              <Input
                value={plain.options}
                autoComplete="off"
                placeholder="open, waiting, solved"
                onChange={(options) => {
                  setPlain((held) => ({ ...held, options }))
                  setError(null)
                }}
              />
            </FormField>
          ) : null}
          {asksKind && !isAction && chosen in PLAIN_WORDS ? (
            <Checkbox
              label="Can be empty"
              checked={plain.data.empty === true}
              onCheckedChange={(empty) =>
                setPlain((held) => ({ ...held, data: { ...held.data, empty: empty === true } }))
              }
            />
          ) : null}
          {asksKind && hasParts ? (
            <Stack gap={3}>
              <Stack gap={1}>
                <Heading level={3} size="md">
                  {chosen === 'action' ? 'Details passed along' : 'Fields'}
                </Heading>
                <Text size="sm" tone="secondary">
                  {chosen === 'action'
                    ? 'Optional. For example, which item was clicked.'
                    : chosen === 'list'
                      ? 'What each item has.'
                      : 'What it includes.'}
                </Text>
              </Stack>
              {parts.map((row, index) => (
                <PartRow
                  key={row.key}
                  row={row}
                  index={index}
                  onChange={(change) => setPart(row.key, change)}
                  onRemove={() => {
                    setParts((held) => held.filter((each) => each.key !== row.key))
                    setError(null)
                  }}
                />
              ))}
              {error?.at === 'kind' ? <Alert tone="danger">{error.words}</Alert> : null}
              <Inline>
                <Button
                  variant="outline"
                  tone="neutral"
                  size="sm"
                  icon="add"
                  label="Add field"
                  onClick={() => {
                    setParts((held) => [...held, rowOf(null)])
                    setError(null)
                  }}
                />
              </Inline>
            </Stack>
          ) : null}
          {error?.at === 'kind' && !asksKind ? <Alert tone="danger">{error.words}</Alert> : null}
        </Stack>
      </form>
    </Dialog>
  )
}

/** One field: its name, its kind, and the choices of one that is one of a set. */
function PartRow({
  row,
  index,
  onChange,
  onRemove,
}: {
  row: Row
  index: number
  onChange: (change: Partial<Row>) => void
  onRemove: () => void
}) {
  const at = `field ${String(index + 1)}`
  return (
    <Stack gap={2}>
      <Inline gap={2} align="center">
        <Input
          aria-label={`Name of ${at}`}
          size="sm"
          autoComplete="off"
          placeholder="Name"
          value={row.words}
          onChange={(words) => onChange({ words })}
        />
        <Select
          aria-label={`Type of ${at}`}
          size="sm"
          value={row.data.kind}
          options={KIND_OPTIONS}
          onChange={(kind) => {
            if (kind !== null) onChange({ data: { ...row.data, kind: kind as PlainKind } })
          }}
        />
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="remove"
          label={`Remove ${at}`}
          onClick={onRemove}
        />
      </Inline>
      {row.data.kind === 'one-of' ? (
        <Input
          aria-label={`Options of ${at}, separated by commas`}
          size="sm"
          autoComplete="off"
          placeholder="open, waiting, solved"
          value={row.options}
          onChange={(options) => onChange({ options })}
        />
      ) : null}
    </Stack>
  )
}
