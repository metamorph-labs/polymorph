import type { TokenRow } from '@polymorph/project'
import {
  Badge,
  Button,
  Code,
  FormField,
  Heading,
  Inline,
  InlineEdit,
  List,
  RadioGroup,
  SearchInput,
  Stack,
  Table,
  Text,
} from '@polymorph/react-ui'
import type { Mode } from '@polymorph/theme'
import { useEffect, useRef, useState } from 'react'

import { useDesign } from './context'
import {
  byFamily,
  familyPattern,
  matching,
  SOURCE_WORDS,
  tokenEditor,
  tokenFollows,
} from './tokens'
import { familyName } from './words'

/**
 * Every token the pairing resolves to, in one mode: its value and where the value comes from,
 * searchable and grouped by family. A value an override, an assignment or a pin can set is
 * edited in place, and the edit becomes that override; any other value says what it follows.
 *
 * The families are a list, each named in words with the custom properties it holds under it
 * (`--pm-bg-*`). A family opens in the list's place, with a way back. While a search is typed,
 * every family with a match is shown open, so the matches are in sight. A search matches a
 * token's name, its value and its family in words or by its key.
 */

const SOURCE_TONE = { derived: 'neutral', override: 'accent', pin: 'info' } as const

/** The list of families, which names it. */
const FAMILIES = 'Token families'
const BACK = 'All token families'

export function TokenTable() {
  const { table } = useDesign()
  const [mode, setMode] = useState<Mode>('light')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  // Opening a family takes away the item that was pressed, so focus goes to the way back; going
  // back puts it on the family's item again.
  const shown = useRef<string | null>(null)
  useEffect(() => {
    const was = shown.current
    shown.current = open
    if (was === open) return
    const named = (within: ParentNode | null | undefined, words: string) =>
      [...(within?.querySelectorAll<HTMLElement>('button') ?? [])].find(
        (button) => button.textContent === words,
      )
    if (open !== null) named(document, BACK)?.focus()
    else if (was !== null) {
      named(document.querySelector(`[aria-label="${FAMILIES}"]`), familyName(was))?.focus()
    }
  }, [open])

  if (table === null) {
    return <Text>The tokens show again once the system and the palette resolve.</Text>
  }
  const rows = matching(table[mode], search)
  const groups = byFamily(rows)
  const searching = search.trim() !== ''
  const opened = open === null ? undefined : byFamily(table[mode]).find(([key]) => key === open)
  return (
    <Stack gap={4}>
      <FormField label="Mode">
        <RadioGroup
          orientation="horizontal"
          value={mode}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          onChange={(value) => setMode(value as Mode)}
        />
      </FormField>
      <SearchInput
        aria-label="Search the tokens"
        placeholder="Search by name, value or family"
        value={search}
        onChange={setSearch}
      />
      <Text size="sm" tone="secondary">
        {searching
          ? `${String(rows.length)} of ${String(table[mode].length)} tokens match.`
          : `${String(table[mode].length)} tokens in ${String(groups.length)} families.`}
      </Text>
      {searching ? (
        groups.map(([family, members]) => (
          <Family key={family} family={family} rows={members} mode={mode} />
        ))
      ) : opened !== undefined ? (
        <Stack gap={3}>
          <Inline>
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              icon="back"
              label={BACK}
              onClick={() => setOpen(null)}
            />
          </Inline>
          <Family family={opened[0]} rows={opened[1]} mode={mode} />
        </Stack>
      ) : (
        <List label={FAMILIES}>
          {groups.map(([family, members]) => (
            <List.Item
              key={family}
              title={familyName(family)}
              description={familyPattern(members.map((row) => row.name))}
              meta={String(members.length)}
              onSelect={() => setOpen(family)}
            />
          ))}
        </List>
      )}
    </Stack>
  )
}

/** One family: its name in words, the custom properties it holds, and its table. */
function Family({ family, rows, mode }: { family: string; rows: TokenRow[]; mode: Mode }) {
  return (
    <Stack gap={2}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          {familyName(family)}
        </Heading>
        <Text size="sm" tone="secondary">
          {familyPattern(rows.map((row) => row.name))}
        </Text>
      </Stack>
      <FamilyTable family={family} rows={rows} mode={mode} />
    </Stack>
  )
}

function FamilyTable({ family, rows, mode }: { family: string; rows: TokenRow[]; mode: Mode }) {
  return (
    <Table caption={`The ${familyName(family).toLowerCase()} tokens in ${mode} mode`}>
      <Table.Head>
        <Table.Row>
          <Table.Header>Token</Table.Header>
          <Table.Header>Value</Table.Header>
        </Table.Row>
      </Table.Head>
      <Table.Body>
        {rows.map((row) => (
          <Table.Row key={row.name}>
            <Table.Cell>
              <Stack gap={1} align="start">
                <Code>{row.name}</Code>
                <Badge tone={SOURCE_TONE[row.source]} variant="soft">
                  {SOURCE_WORDS[row.source]}
                </Badge>
              </Stack>
            </Table.Cell>
            <Table.Cell>
              <TokenValue row={row} mode={mode} />
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  )
}

/** A token's value: edited in place when an override can set it, and otherwise what it follows. */
function TokenValue({ row, mode }: { row: TokenRow; mode: Mode }) {
  const { project, pairing, table, change } = useDesign()
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const editor = tokenEditor(row.name)
  if (editor === undefined || table === null) {
    return (
      <Stack gap={1}>
        {/* Plain text, like an editable value, so a long value wraps in a narrow panel. */}
        <Text size="sm">{row.value}</Text>
        <Text size="sm" tone="secondary">
          {tokenFollows(row.name)}
        </Text>
      </Stack>
    )
  }
  const spot = `token:${row.name}`
  return (
    <InlineEdit
      label={`Value of ${row.name}`}
      value={row.value}
      editing={editing}
      onEditingChange={(next) => {
        setEditing(next)
        if (!next) setError(undefined)
      }}
      {...(error === undefined ? {} : { error })}
      onCommit={(text) => {
        const edited = editor.edit(project, pairing, mode, text, table)
        if (!edited.ok) {
          setError(edited.reason)
          return
        }
        const refused = change(spot, edited.ops, edited.label)
        if (refused.length === 0) {
          setEditing(false)
          setError(undefined)
        } else {
          setError(refused.join(' '))
        }
      }}
    />
  )
}
