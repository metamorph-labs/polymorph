import type { TokenRow } from '@polymorph/project'
import {
  Accordion,
  Badge,
  Code,
  FormField,
  InlineEdit,
  RadioGroup,
  SearchInput,
  Stack,
  Table,
  Text,
} from '@polymorph/react-ui'
import type { Mode } from '@polymorph/theme'
import { useState } from 'react'

import { useDesign } from './context'
import { byFamily, matching, SOURCE_WORDS, tokenEditor, tokenFollows } from './tokens'

/**
 * Every token the pairing resolves to, in one mode: its value and where the value comes from,
 * searchable and grouped by family. A value an override, an assignment or a pin can set is
 * edited in place, and the edit becomes that override; any other value says what it follows.
 */

const SOURCE_TONE = { derived: 'neutral', override: 'accent', pin: 'info' } as const

export function TokenTable() {
  const { table } = useDesign()
  const [mode, setMode] = useState<Mode>('light')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string[]>([])
  if (table === null) {
    return <Text>The tokens show again once the system and the palette resolve.</Text>
  }
  const rows = matching(table[mode], search)
  const groups = byFamily(rows)
  // While a search is typed, every family with a match is open, so the matches are in sight.
  const searching = search.trim() !== ''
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
        placeholder="Search by name or value"
        value={search}
        onChange={setSearch}
      />
      <Text size="sm" tone="secondary">
        {searching
          ? `${String(rows.length)} of ${String(table[mode].length)} tokens match.`
          : `${String(table[mode].length)} tokens in ${String(groups.length)} families.`}
      </Text>
      {groups.length === 0 ? null : (
        <Accordion
          type="multiple"
          headingLevel={3}
          value={searching ? groups.map(([family]) => family) : open}
          onValueChange={(value) => {
            if (!searching) setOpen(value as string[])
          }}
          items={groups.map(([family, members]) => ({
            value: family,
            label: `${family} (${String(members.length)})`,
            content: <FamilyTable family={family} rows={members} mode={mode} />,
          }))}
        />
      )}
    </Stack>
  )
}

function FamilyTable({ family, rows, mode }: { family: string; rows: TokenRow[]; mode: Mode }) {
  return (
    <Table caption={`The ${family} tokens in ${mode} mode`}>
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
