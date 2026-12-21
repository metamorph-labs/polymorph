import { sampleData, type Json } from '@polymorph/project'
import {
  Button,
  Collapsible,
  Dialog,
  FormField,
  Inline,
  Input,
  Menu,
  NumberInput,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  Textarea,
} from '@polymorph/react-ui'
import type { DataShape } from '@polymorph/spec/validate'
import { useState } from 'react'

import { withoutNull } from './sources'

/**
 * The editors of a screen's sample data, one for each kind of value a type takes, so a designer
 * types a value the screen's code can take: text in a text field, a number in a number field, true
 * or false on a switch, one of a closed set of words in a select, items in a list, rows in a grid
 * and an object's fields one under another. A value whose type Studio cannot read is edited as
 * text in JSON.
 *
 * Each editor reports a whole new value; what holds it writes it into the state or the prop.
 */

export interface ValueEditorProps {
  /** The field's label: a prop's or an input's name. */
  label: string
  description?: string
  shape: DataShape
  value: Json | undefined
  /** The new value; `undefined` leaves it out. */
  onChange: (value: Json | undefined) => void
  /** Whether it may be left out, which allows clearing it. */
  optional?: boolean
}

const isRecord = (value: unknown): value is Record<string, Json> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The literals of a union of literals, or `undefined` when it is not one. */
function literalsOf(shape: DataShape): (string | number | boolean)[] | undefined {
  const bare = withoutNull(shape)
  if (bare.kind === 'literal') return [bare.value as string | number | boolean]
  if (bare.kind !== 'union') return undefined
  const values: (string | number | boolean)[] = []
  for (const part of bare.parts) {
    if (part.kind !== 'literal' || part.value === null) return undefined
    values.push(part.value as string | number | boolean)
  }
  return values
}

/** The kind of plain value a shape takes, choosing by the value it holds in a mixed union. */
function scalarKind(
  shape: DataShape,
  value: Json | undefined,
): 'text' | 'number' | 'boolean' | 'choice' | undefined {
  if (literalsOf(shape) !== undefined) return 'choice'
  const bare = withoutNull(shape)
  switch (bare.kind) {
    case 'string':
    case 'node':
      return 'text'
    case 'number':
      return 'number'
    case 'boolean':
      return 'boolean'
    case 'union': {
      const kinds = bare.parts.map((part) => scalarKind(part, value))
      if (kinds.some((kind) => kind === undefined)) return undefined
      if (typeof value === 'number' && kinds.includes('number')) return 'number'
      if (typeof value === 'boolean' && kinds.includes('boolean')) return 'boolean'
      return kinds.includes('text') ? 'text' : kinds[0]
    }
    case 'unknown':
      if (typeof value === 'number') return 'number'
      if (typeof value === 'boolean') return 'boolean'
      return typeof value === 'string' || value === undefined || value === null ? 'text' : undefined
    default:
      return undefined
  }
}

/** How a value reads in a sentence: `"Open"`, `3`, `3 items`. */
function summary(value: Json | undefined): string {
  if (value === undefined || value === null) return 'Not set'
  if (Array.isArray(value)) return value.length === 1 ? '1 item' : `${value.length} items`
  if (isRecord(value)) {
    const fields = Object.keys(value).length
    return fields === 1 ? '1 field' : `${fields} fields`
  }
  return String(value)
}

/** The control for a plain value, labelled by `name` for a screen reader. */
function ScalarControl({
  name,
  shape,
  value,
  optional,
  onChange,
}: {
  name: string
  shape: DataShape
  value: Json | undefined
  optional: boolean
  onChange: (value: Json | undefined) => void
}) {
  const kind = scalarKind(shape, value)
  const literals = literalsOf(shape)
  if (kind === 'choice' && literals !== undefined) {
    return (
      <Select
        aria-label={name}
        size="sm"
        value={value === undefined || value === null ? null : String(value)}
        options={literals.map((literal) => ({ value: String(literal), label: String(literal) }))}
        {...(optional ? { emptyOption: 'Not set' } : {})}
        onChange={(next) =>
          onChange(
            next === null ? undefined : (literals.find((each) => String(each) === next) ?? next),
          )
        }
      />
    )
  }
  if (kind === 'number') {
    return (
      <NumberInput
        aria-label={name}
        size="sm"
        value={typeof value === 'number' ? value : null}
        onChange={(next) => onChange(next === null ? undefined : next)}
      />
    )
  }
  if (kind === 'boolean') {
    return (
      <Switch
        aria-label={name}
        checked={value === true}
        onCheckedChange={(checked) => onChange(checked)}
      />
    )
  }
  return (
    <Input
      aria-label={name}
      size="sm"
      autoComplete="off"
      value={
        typeof value === 'string'
          ? value
          : value === undefined || value === null
            ? ''
            : String(value)
      }
      onChange={(next) => onChange(next === '' && optional ? undefined : next)}
    />
  )
}

/**
 * The type a list's rows are read as. Of a union of object types, such as a select's options and
 * groups, it is the part every row holds the required fields of, else the part some row does,
 * else the first, so the grid's columns are one type's.
 */
export function rowShape(item: DataShape, rows: readonly Json[]): DataShape {
  const bare = withoutNull(item)
  if (bare.kind !== 'union') return bare
  const objects = bare.parts.filter(
    (part): part is Extract<DataShape, { kind: 'object' }> => part.kind === 'object',
  )
  if (objects.length === 0) return bare
  const fits = (object: Extract<DataShape, { kind: 'object' }>, row: Json) =>
    isRecord(row) && object.fields.every((field) => field.optional || field.name in row)
  return (
    objects.find((object) => rows.length > 0 && rows.every((row) => fits(object, row))) ??
    objects.find((object) => rows.some((row) => fits(object, row))) ??
    (objects[0] as DataShape)
  )
}

/** What a row is, in a sentence: its type's name when it has one. */
function rowWords(row: DataShape): string {
  if (row.kind === 'object' && row.name !== undefined) return `Each row is one ${row.name}.`
  return 'Each row is one item of the list.'
}

/** The columns of a list of objects: its item type's fields, then any key a row holds besides. */
export function columnsOf(item: DataShape, rows: readonly Json[]): string[] {
  const bare = withoutNull(item)
  const columns: string[] = []
  const objects =
    bare.kind === 'object'
      ? [bare]
      : bare.kind === 'union'
        ? bare.parts.filter((part) => part.kind === 'object')
        : []
  for (const object of objects) {
    for (const field of object.fields) {
      if (field.shape.kind === 'function' || columns.includes(field.name)) continue
      // A field that may be left out is a column only when a row holds it, so a type with many
      // such fields draws the few its rows use.
      if (field.optional && !rows.some((row) => isRecord(row) && field.name in row)) continue
      columns.push(field.name)
    }
  }
  for (const row of rows) {
    if (!isRecord(row)) continue
    for (const key of Object.keys(row)) if (!columns.includes(key)) columns.push(key)
  }
  return columns
}

/** The type of a column of a list of objects. */
function columnShape(item: DataShape, column: string): DataShape {
  const bare = withoutNull(item)
  const objects =
    bare.kind === 'object'
      ? [bare]
      : bare.kind === 'union'
        ? bare.parts.filter((part) => part.kind === 'object')
        : []
  for (const object of objects) {
    const field = object.fields.find((each) => each.name === column)
    if (field !== undefined) return field.shape
    if (object.rest !== undefined) return object.rest
  }
  return { kind: 'unknown', text: 'unknown' }
}

const isOptionalColumn = (item: DataShape, column: string): boolean => {
  const bare = withoutNull(item)
  if (bare.kind !== 'object') return true
  const field = bare.fields.find((each) => each.name === column)
  return field === undefined || field.optional
}

/** A new row for a list: a sample of its type, or a copy of the last row with its values cleared. */
function newRow(item: DataShape, rows: readonly Json[], name: string): Json {
  const sample = sampleData(item, { name, index: rows.length, depth: 1 })
  if (sample !== undefined && !(isRecord(sample) && Object.keys(sample).length === 0)) return sample
  const last = rows.at(-1)
  if (isRecord(last)) {
    return Object.fromEntries(
      Object.entries(last).map(([key, field]) => [
        key,
        typeof field === 'number'
          ? 0
          : typeof field === 'boolean'
            ? false
            : typeof field === 'string'
              ? ''
              : field,
      ]),
    )
  }
  return ''
}

/** The menu of a row's actions: move it and remove it. */
function RowMenu({
  label,
  index,
  count,
  move,
  remove,
}: {
  label: string
  index: number
  count: number
  move: (by: -1 | 1) => void
  remove: () => void
}) {
  return (
    <Menu
      align="end"
      trigger={
        <Button variant="ghost" tone="neutral" size="sm" iconOnly icon="overflow" label={label} />
      }
      items={[
        { label: 'Move up', icon: 'up', disabled: index === 0, onSelect: () => move(-1) },
        {
          label: 'Move down',
          icon: 'down',
          disabled: index === count - 1,
          onSelect: () => move(1),
        },
        { kind: 'separator' },
        { label: 'Remove', icon: 'delete', tone: 'danger', onSelect: remove },
      ]}
    />
  )
}

const moved = <T,>(list: readonly T[], index: number, by: -1 | 1): T[] => {
  const copy = [...list]
  const [item] = copy.splice(index, 1)
  copy.splice(index + by, 0, item as T)
  return copy
}

/**
 * A list of objects as a grid: a row per item and a column per field, each cell the control its
 * field's type takes. Rows are added, moved and removed with the row's menu. A field a row may
 * leave out is a column once a row holds it, and "Add a column" shows one no row holds yet, empty
 * in every row, so only the rows whose cell is filled hold it.
 */
export function RowsGrid({
  label,
  item,
  rows,
  onChange,
}: {
  label: string
  item: DataShape
  rows: readonly Json[]
  onChange: (rows: Json[]) => void
}) {
  const rowType = rowShape(item, rows)
  // Columns added from "Add a column" show, empty, until a row holds them; nothing is written
  // until a cell is filled, so a row that never takes the field leaves it out.
  const [added, setAdded] = useState<readonly string[]>([])
  const held = columnsOf(rowType, rows)
  const columns = [...held, ...added.filter((column) => !held.includes(column))]
  // The fields a row may leave out that no column shows yet.
  const absent =
    rowType.kind === 'object'
      ? rowType.fields.filter(
          (field) => field.shape.kind !== 'function' && !columns.includes(field.name),
        )
      : []
  const set = (index: number, column: string, value: Json | undefined) => {
    const row = isRecord(rows[index]) ? { ...(rows[index] as Record<string, Json>) } : {}
    if (value === undefined) delete row[column]
    else row[column] = value
    onChange(rows.map((each, at) => (at === index ? row : each)))
  }
  return (
    <Stack gap={3}>
      {rows.length === 0 ? (
        <Text tone="secondary">There are no rows yet.</Text>
      ) : (
        <Table caption={label}>
          <Table.Head>
            <Table.Row>
              {columns.map((column) => (
                <Table.Header key={column}>{column}</Table.Header>
              ))}
              <Table.Header>Actions</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {rows.map((row, index) => (
              <Table.Row key={index}>
                {columns.map((column) => {
                  const shape = columnShape(rowType, column)
                  const value = isRecord(row) ? row[column] : undefined
                  const kind = scalarKind(shape, value)
                  return (
                    <Table.Cell key={column}>
                      {kind === undefined ? (
                        <Text size="sm" tone="secondary">
                          {summary(value)}
                        </Text>
                      ) : (
                        <ScalarControl
                          name={`${column}, row ${index + 1}`}
                          shape={shape}
                          value={value}
                          optional={isOptionalColumn(rowType, column)}
                          onChange={(next) => set(index, column, next)}
                        />
                      )}
                    </Table.Cell>
                  )
                })}
                <Table.Cell>
                  <RowMenu
                    label={`Actions for row ${index + 1}`}
                    index={index}
                    count={rows.length}
                    move={(by) => onChange(moved(rows, index, by))}
                    remove={() => onChange(rows.filter((_, at) => at !== index))}
                  />
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
      <Inline gap={2}>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="add"
          label="Add a row"
          onClick={() => onChange([...rows, newRow(rowType, rows, label)])}
        />
        {absent.length === 0 || rows.length === 0 ? null : (
          <Menu
            trigger={
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                icon="add"
                label="Add a column"
                aria-label={`Add a column to ${label}`}
              />
            }
            items={absent.map((field) => ({
              label: field.name,
              onSelect: () => setAdded([...added, field.name]),
            }))}
          />
        )}
      </Inline>
    </Stack>
  )
}

/** A list of plain values: a field per item, with buttons to add, move and remove one. */
function ItemsList({
  label,
  item,
  items,
  onChange,
}: {
  label: string
  item: DataShape
  items: readonly Json[]
  onChange: (items: Json[]) => void
}) {
  return (
    <Stack gap={2}>
      {items.map((value, index) => (
        <Inline key={index} gap={2} align="center" wrap={false}>
          <ScalarControl
            name={`${label}, item ${index + 1}`}
            shape={item}
            value={value}
            optional={false}
            onChange={(next) =>
              onChange(items.map((each, at) => (at === index ? (next ?? '') : each)))
            }
          />
          <RowMenu
            label={`Actions for item ${index + 1} of ${label}`}
            index={index}
            count={items.length}
            move={(by) => onChange(moved(items, index, by))}
            remove={() => onChange(items.filter((_, at) => at !== index))}
          />
        </Inline>
      ))}
      <Inline>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="add"
          label={`Add an item to ${label}`}
          onClick={() => {
            const sample = sampleData(item, { name: label, index: items.length, depth: 1 })
            onChange([...items, sample ?? ''])
          }}
        />
      </Inline>
    </Stack>
  )
}

/** A value whose type Studio cannot read, as JSON text, read back when the field loses focus. */
function JsonField({ label, description, value, onChange }: ValueEditorProps) {
  const written = value === undefined ? '' : JSON.stringify(value, null, 2)
  const [text, setText] = useState(written)
  const [error, setError] = useState<string | undefined>(undefined)
  const [shown, setShown] = useState(written)
  if (shown !== written) {
    // The value changed from outside, as an undo does: show it.
    setShown(written)
    setText(written)
  }
  return (
    <FormField
      label={label}
      description={description ?? 'Written as JSON.'}
      {...(error === undefined ? {} : { error })}
    >
      <Textarea
        value={text}
        rows={4}
        autosize
        onChange={(next) => {
          setText(next)
          setError(undefined)
        }}
        onBlur={() => {
          if (text.trim() === '') return onChange(undefined)
          try {
            onChange(JSON.parse(text) as Json)
          } catch {
            setError(
              'Studio cannot read this. Check that each text is in double quotes and each bracket is closed.',
            )
          }
        }}
      />
    </FormField>
  )
}

/**
 * An object's fields, behind a disclosure so a large object stays out of the way until it is
 * opened. The fields it requires and the ones it holds are shown; a field it may leave out is
 * added from the menu, starting from a sample.
 */
function ObjectFields({
  label,
  description,
  shape,
  value,
  onChange,
}: {
  label: string
  description?: string
  shape: Extract<DataShape, { kind: 'object' }>
  value: Record<string, Json>
  onChange: (value: Json | undefined) => void
}) {
  const fields = shape.fields.filter((field) => field.shape.kind !== 'function')
  const shown = fields.filter((field) => !field.optional || field.name in value)
  const absent = fields.filter((field) => field.optional && !(field.name in value))
  const set = (name: string, next: Json | undefined) => {
    const copy = { ...value }
    if (next === undefined) delete copy[name]
    else copy[name] = next
    onChange(copy)
  }
  return (
    <Collapsible label={label}>
      <Stack gap={3}>
        {description === undefined ? null : (
          <Text size="sm" tone="secondary">
            {description}
          </Text>
        )}
        {shown.map((field) => (
          <ValueEditor
            key={field.name}
            label={field.name}
            shape={field.shape}
            value={value[field.name]}
            optional={field.optional}
            onChange={(next) => set(field.name, next)}
          />
        ))}
        {absent.length === 0 ? null : (
          <Inline>
            <Menu
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  icon="add"
                  label="Add a field"
                  aria-label={`Add a field to ${label}`}
                />
              }
              items={absent.map((field) => ({
                label: field.name,
                onSelect: () =>
                  set(
                    field.name,
                    sampleData(field.shape, { name: field.name, depth: 1 }) ??
                      (scalarKind(field.shape, undefined) === 'text' ? '' : null),
                  ),
              }))}
            />
          </Inline>
        )}
      </Stack>
    </Collapsible>
  )
}

/**
 * The editor for one value, chosen by its type. A list of objects opens in a dialog, where its
 * grid has room; the field shows how many rows it holds.
 */
export function ValueEditor(props: ValueEditorProps) {
  const { label, description, shape, value, onChange, optional = false } = props
  const [open, setOpen] = useState(false)
  const bare = withoutNull(shape)
  if (bare.kind === 'function') return null
  const kind = scalarKind(shape, value)
  if (kind !== undefined) {
    return (
      <FormField label={label} {...(description === undefined ? {} : { description })}>
        <ScalarControl
          name={label}
          shape={shape}
          value={value}
          optional={optional}
          onChange={onChange}
        />
      </FormField>
    )
  }
  if (bare.kind === 'list' && (value === undefined || value === null || Array.isArray(value))) {
    const items = Array.isArray(value) ? value : []
    const item = withoutNull(bare.item)
    // Items of a type Studio cannot read, with none yet to show their shape, are written as JSON:
    // the first item says whether the list is words or rows.
    if (item.kind === 'unknown' && items.length === 0) return <JsonField {...props} />
    if (scalarKind(item, items[0]) !== undefined) {
      return (
        <Stack gap={2}>
          <Text size="sm">{label}</Text>
          <ItemsList label={label} item={item} items={items} onChange={onChange} />
        </Stack>
      )
    }
    if (item.kind === 'object' || item.kind === 'union' || item.kind === 'unknown') {
      return (
        <Stack gap={2}>
          <Inline justify="between" align="center" gap={2}>
            <Stack gap={0}>
              <Text size="sm">{label}</Text>
              <Text size="sm" tone="secondary">
                {items.length === 1 ? '1 row' : `${items.length} rows`}
                {description === undefined ? '' : ` · ${description}`}
              </Text>
            </Stack>
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="table"
              label="Edit rows"
              aria-label={`Edit the rows of ${label}`}
              onClick={() => setOpen(true)}
            />
          </Inline>
          <Dialog
            open={open}
            onOpenChange={setOpen}
            size="lg"
            title={`Rows of ${label}`}
            description={`${rowWords(rowShape(item, items))} Changes show on the canvas as you make them.`}
            footer={<Button label="Done" onClick={() => setOpen(false)} />}
          >
            <RowsGrid label={label} item={item} rows={items} onChange={onChange} />
          </Dialog>
        </Stack>
      )
    }
  }
  if (bare.kind === 'object' && (value === undefined || isRecord(value))) {
    return (
      <ObjectFields
        label={label}
        shape={bare}
        value={isRecord(value) ? value : {}}
        onChange={onChange}
        {...(description === undefined ? {} : { description })}
      />
    )
  }
  return <JsonField {...props} />
}

export { summary as valueSummary }
