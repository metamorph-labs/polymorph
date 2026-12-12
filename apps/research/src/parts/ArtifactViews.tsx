import { useMemo, useState } from 'react'

import {
  Alert,
  BarChart,
  Button,
  Card,
  CodeBlock,
  Diff,
  EmptyState,
  FormField,
  Inline,
  JsonTree,
  LineChart,
  Markdown,
  RichTextContent,
  RichTextInput,
  Select,
  Stack,
  Table,
  Text,
  toast,
} from '@polymorph/react-ui'
import {
  Alert as ScreenAlert,
  Badge as ScreenBadge,
  Button as ScreenButton,
  Card as ScreenCard,
  Checkbox as ScreenCheckbox,
  CheckboxGroup as ScreenCheckboxGroup,
  FormField as ScreenFormField,
  Grid as ScreenGrid,
  Heading as ScreenHeading,
  Inline as ScreenInline,
  Input as ScreenInput,
  NumberInput as ScreenNumberInput,
  RadioGroup as ScreenRadioGroup,
  Rating as ScreenRating,
  SegmentedControl as ScreenSegmentedControl,
  Select as ScreenSelect,
  Separator as ScreenSeparator,
  Slider as ScreenSlider,
  Stack as ScreenStack,
  Switch as ScreenSwitch,
  Text as ScreenText,
  Textarea as ScreenTextarea,
} from '@polymorph/react-ui/screen'
import {
  createScreenMembers,
  SelectiveScreenView,
  type ScreenAction,
} from '@polymorph/react/screen'

import type { Artifact, Version } from '../data/types'
import { comparable } from '../logic/export'
import { readSheet, toDocument, toMarkdown, type Sheet } from '../logic/text'
import { useApp } from '../state/store'
import { ARTIFACT } from '../words'

/**
 * How each kind of artifact is drawn: a document, code, a table, a chart and a screen, each from
 * the text its version holds, and the comparison of two versions. The pane beside a conversation
 * and the artifact's own page draw the same views.
 */

/** The members a screen spec may use here. The scripted assistant writes with these. */
const SCREEN_MEMBERS = createScreenMembers({
  Stack: ScreenStack,
  Inline: ScreenInline,
  Grid: ScreenGrid,
  Card: ScreenCard,
  Heading: ScreenHeading,
  Text: ScreenText,
  Badge: ScreenBadge,
  Alert: ScreenAlert,
  Separator: ScreenSeparator,
  Button: ScreenButton,
  FormField: ScreenFormField,
  Input: ScreenInput,
  Textarea: ScreenTextarea,
  NumberInput: ScreenNumberInput,
  Select: ScreenSelect,
  RadioGroup: ScreenRadioGroup,
  Checkbox: ScreenCheckbox,
  CheckboxGroup: ScreenCheckboxGroup,
  Switch: ScreenSwitch,
  SegmentedControl: ScreenSegmentedControl,
  Rating: ScreenRating,
  Slider: ScreenSlider,
})

export interface ViewProps {
  artifact: Artifact
  version: Version
}

export function DocumentView({ version }: ViewProps) {
  const document = useMemo(() => toDocument(version.text), [version.text])
  // While it is written, the text is markdown that may end mid-construct, which Markdown draws.
  if (version.streaming === true) return <Markdown streaming>{version.text}</Markdown>
  return <RichTextContent value={document} />
}

export interface DocumentEditProps extends ViewProps {
  onSaved: (number: number) => void
}

export function DocumentEdit({ artifact, version, onSaved }: DocumentEditProps) {
  const { dispatch, now } = useApp()
  const next = (artifact.versions[artifact.versions.length - 1]?.number ?? 0) + 1
  return (
    <Stack gap={3}>
      <Text size="sm" tone="secondary">
        {ARTIFACT.edit.help}
      </Text>
      <RichTextInput
        // A different version is a different document to start from.
        key={version.number}
        aria-label={ARTIFACT.edit.label}
        defaultValue={toDocument(version.text)}
        formats={[
          'bold',
          'italic',
          'strike',
          'code',
          'link',
          'heading',
          'bulletList',
          'orderedList',
          'blockquote',
          'codeBlock',
        ]}
        minRows={12}
        maxRows="none"
        submitLabel={ARTIFACT.edit.save(next)}
        onSubmit={(value) => {
          const text = toMarkdown(value)
          if (text === version.text) return
          dispatch({
            type: 'saveVersion',
            artifactId: artifact.id,
            text,
            note: ARTIFACT.edit.note,
            at: now(),
          })
          toast.success(ARTIFACT.edit.saved(next), { durationMs: 4000 })
          onSaved(next)
        }}
      />
    </Stack>
  )
}

export function CodeView({ version }: ViewProps) {
  return (
    <CodeBlock
      label={version.meta.language}
      copyable={version.streaming !== true}
      copyLabel={ARTIFACT.actions.copy}
      copiedLabel={ARTIFACT.actions.copied}
    >
      {version.text}
    </CodeBlock>
  )
}

interface SheetTableProps {
  sheet: Sheet
  caption: string
}

/** A sheet as a table a reader sorts by any column. The sort is the reader's and changes no version. */
export function SheetTable({ sheet, caption }: SheetTableProps) {
  const [sort, setSort] = useState<{ column: number; direction: 'asc' | 'desc' } | null>(null)
  const rows = useMemo(() => {
    if (sort === null) return sheet.rows
    const numeric = sheet.numeric[sort.column] === true
    const sign = sort.direction === 'asc' ? 1 : -1
    return [...sheet.rows].sort((first, second) => {
      const a = first[sort.column] ?? ''
      const b = second[sort.column] ?? ''
      return sign * (numeric ? Number(a) - Number(b) : a.localeCompare(b))
    })
  }, [sheet, sort])

  if (sheet.columns.length === 0) {
    return (
      <Text size="sm" tone="secondary">
        {ARTIFACT.table.empty}
      </Text>
    )
  }
  return (
    <Table caption={caption}>
      <Table.Head>
        <Table.Row>
          {sheet.columns.map((column, index) => (
            <Table.Header
              key={column}
              numeric={sheet.numeric[index] === true}
              sortable
              sortDirection={sort?.column === index ? sort.direction : undefined}
              onSort={() =>
                setSort((held) =>
                  held?.column !== index
                    ? { column: index, direction: sheet.numeric[index] === true ? 'desc' : 'asc' }
                    : held.direction === 'desc'
                      ? { column: index, direction: 'asc' }
                      : sheet.numeric[index] === true
                        ? null
                        : { column: index, direction: 'desc' },
                )
              }
            >
              {column}
            </Table.Header>
          ))}
        </Table.Row>
      </Table.Head>
      <Table.Body>
        {rows.map((row) => (
          <Table.Row key={row.join('|')}>
            {row.map((cell, index) => (
              <Table.Cell key={sheet.columns[index]} numeric={sheet.numeric[index] === true}>
                {sheet.numeric[index] === true ? Number(cell).toLocaleString('en-GB') : cell}
              </Table.Cell>
            ))}
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  )
}

export function TableView({ artifact, version }: ViewProps) {
  const sheet = useMemo(
    () => readSheet(version.text, version.streaming === true),
    [version.text, version.streaming],
  )
  return <SheetTable sheet={sheet} caption={ARTIFACT.table.caption(artifact.title)} />
}

export function ChartView({ artifact, version }: ViewProps) {
  const sheet = useMemo(
    () => readSheet(version.text, version.streaming === true),
    [version.text, version.streaming],
  )
  const keys = sheet.columns
    .map((column, index) => ({ column, index }))
    .filter(({ index }) => index > 0 && sheet.numeric[index] === true)
  const data = useMemo(
    () =>
      sheet.rows.map((row) => {
        const datum: Record<string, string | number> = { x: row[0] ?? '' }
        sheet.columns.forEach((column, index) => {
          if (index > 0 && sheet.numeric[index] === true) datum[column] = Number(row[index])
        })
        return datum
      }),
    [sheet],
  )
  const series = keys.map(({ column }) => ({ key: column, label: column }))
  const waiting = data.length === 0 || series.length === 0
  const shared = {
    label: artifact.title,
    data,
    series: waiting ? [{ key: 'none', label: ARTIFACT.chart.waiting }] : series,
    x: { key: 'x', label: sheet.columns[0] ?? '' },
    y: { label: version.meta.unit ?? '' },
    loading: waiting,
  }
  return version.meta.form === 'line' ? <LineChart {...shared} markers /> : <BarChart {...shared} />
}

export function DataView({ artifact, version }: ViewProps) {
  const sheet = useMemo(() => readSheet(version.text, version.streaming === true), [version])
  const rows = sheet.rows.map((row) =>
    Object.fromEntries(
      sheet.columns.map((column, index) => [
        column,
        sheet.numeric[index] === true ? Number(row[index]) : (row[index] ?? ''),
      ]),
    ),
  )
  return <JsonTree data={rows} label={ARTIFACT.data.label(artifact.title)} defaultDepth={2} />
}

export interface ScreenViewProps extends ViewProps {
  /** Sends the screen's values to the assistant as the person's next message. */
  onAnswers?: (text: string) => void
}

/** A screen drawn live from its spec. A press on its button shows what the page was told. */
export function LiveScreen({ artifact, version, onAnswers }: ScreenViewProps) {
  const [sent, setSent] = useState<ScreenAction | null>(null)
  const [faults, setFaults] = useState<string[]>([])
  return (
    <Stack gap={4}>
      <Text size="sm" tone="secondary">
        {ARTIFACT.screen.live}
      </Text>
      <SelectiveScreenView
        // A version is a document of its own. A new one starts with empty fields.
        key={version.number}
        text={version.text}
        streaming={version.streaming === true}
        members={SCREEN_MEMBERS}
        addresses="refused"
        onAction={(action) => {
          setSent(action)
          // The card with the values is drawn under the screen, which may be past the pane's edge.
          toast.info(ARTIFACT.screen.told, {
            description: ARTIFACT.screen.toldBody,
            durationMs: 5000,
          })
        }}
        onFault={(fault) => {
          const line = `${fault.path}: ${fault.message}`
          setFaults((held) => (held.includes(line) ? held : [...held, line]))
        }}
      />
      {faults.length > 0 && version.streaming !== true ? (
        <Alert tone="warning" title={ARTIFACT.screen.faults(faults.length)}>
          <Stack gap={1}>
            {faults.map((line) => (
              <Text key={line} size="sm">
                {line}
              </Text>
            ))}
          </Stack>
        </Alert>
      ) : null}
      {sent === null ? null : (
        <Card title={ARTIFACT.screen.sent} headingLevel={3}>
          <Stack gap={3}>
            <Text size="sm" tone="secondary">
              {ARTIFACT.screen.sentHelp}
            </Text>
            <JsonTree data={sent.values} label={ARTIFACT.screen.values} defaultDepth={1} />
            <Inline gap={2}>
              {onAnswers === undefined ? null : (
                <Button
                  size="sm"
                  icon="send"
                  label={ARTIFACT.screen.send}
                  onClick={() => {
                    onAnswers(
                      `${ARTIFACT.screen.answers(artifact.title)}: ${JSON.stringify({ values: sent.values, changed: sent.changed })}`,
                    )
                    setSent(null)
                  }}
                />
              )}
              <Button
                size="sm"
                variant="ghost"
                tone="neutral"
                label={ARTIFACT.screen.discard}
                onClick={() => setSent(null)}
              />
            </Inline>
          </Stack>
        </Card>
      )}
    </Stack>
  )
}

export function SpecView({ version }: ViewProps) {
  return (
    <CodeBlock
      label="json"
      copyable={version.streaming !== true}
      copyLabel={ARTIFACT.actions.copy}
      copiedLabel={ARTIFACT.actions.copied}
    >
      {version.text}
    </CodeBlock>
  )
}

export interface CompareProps {
  artifact: Artifact
  /** The version being read, which the comparison ends at by default. */
  current: number
}

/** Two versions of an artifact, compared line by line. */
export function CompareView({ artifact, current }: CompareProps) {
  const numbers = artifact.versions.map(({ number }) => number)
  const index = Math.max(0, numbers.indexOf(current))
  const [picked, setPicked] = useState<{ from: number | null; to: number | null }>({
    from: null,
    to: null,
  })
  const to = picked.to !== null && numbers.includes(picked.to) ? picked.to : (numbers[index] ?? 1)
  const before = numbers[numbers.indexOf(to) - 1] ?? numbers[numbers.indexOf(to) + 1] ?? to
  const from = picked.from !== null && numbers.includes(picked.from) ? picked.from : before

  if (artifact.versions.length < 2) {
    return (
      <EmptyState
        icon="diff"
        title={ARTIFACT.compare.one.title}
        description={ARTIFACT.compare.one.description}
      />
    )
  }
  const options = artifact.versions.map((version) => ({
    value: String(version.number),
    label: ARTIFACT.compare.version(version.number, ARTIFACT.by[version.by], version.note),
  }))
  const versionOf = (number: number) =>
    artifact.versions.find((version) => version.number === number)
  const older = versionOf(from)
  const newer = versionOf(to)
  const beforeText = older === undefined ? '' : comparable(artifact, older)
  const afterText = newer === undefined ? '' : comparable(artifact, newer)
  return (
    <Stack gap={4}>
      <Inline gap={3} wrap align="end">
        <FormField label={ARTIFACT.compare.from}>
          <Select
            size="sm"
            options={options}
            value={String(from)}
            onChange={(value) => {
              if (value !== null) setPicked((held) => ({ ...held, from: Number(value) }))
            }}
          />
        </FormField>
        <FormField label={ARTIFACT.compare.to}>
          <Select
            size="sm"
            options={options}
            value={String(to)}
            onChange={(value) => {
              if (value !== null) setPicked((held) => ({ ...held, to: Number(value) }))
            }}
          />
        </FormField>
      </Inline>
      {beforeText === afterText ? (
        <Alert tone="info">{ARTIFACT.compare.same}</Alert>
      ) : (
        <Diff
          display="lines"
          label={ARTIFACT.compare.label(artifact.title)}
          before={beforeText}
          after={afterText}
          context={2}
        />
      )}
    </Stack>
  )
}
