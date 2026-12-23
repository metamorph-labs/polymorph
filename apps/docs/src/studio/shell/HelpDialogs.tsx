import {
  DescriptionList,
  Dialog,
  Heading,
  Kbd,
  SearchInput,
  Stack,
  Table,
  Text,
} from '@polymorph/react-ui'
import { Fragment, useState } from 'react'

import { keysFor } from '../commands/catalogue'
import { chordText, keycaps, onMac, type Chord, type KeyUse } from './keys'

/** What each browser does with a project, as the Help menu's "Browser support" says it. */
export function BrowserSupportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Browser support"
      description="Studio works in every current browser. Only saving differs."
    >
      <Stack gap={4}>
        <DescriptionList
          items={[
            {
              term: 'Chrome and Edge',
              detail: 'Saves to a folder you choose, as you work.',
            },
            {
              term: 'Safari and Firefox',
              detail: 'Saves as a file you download and open again.',
            },
            {
              term: 'Every browser',
              detail:
                'Your last changes are also kept in the browser, so closing the tab loses nothing.',
            },
          ]}
        />
      </Stack>
    </Dialog>
  )
}

/** The keys that stand for a set of arrow keys, each arrow drawn on a cap of its own. */
const ARROW_SETS = new Set(['arrows', 'up-down', 'left-right'])

/** One key, drawn as keycaps: ⇧ ⌘ E on a Mac, Ctrl + Shift + E elsewhere. */
function Keycaps({ chord, mac }: { chord: Chord; mac: boolean }) {
  const caps = keycaps(chord, mac)
  return caps.map((cap, index) => (
    <Fragment key={`${String(index)}${cap}`}>
      {index > 0 && !mac ? ' + ' : index > 0 ? ' ' : ''}
      {index === caps.length - 1 && ARROW_SETS.has(chord.key) ? (
        [...cap].map((arrow, at) => (
          <Fragment key={arrow}>
            {at > 0 ? ' ' : ''}
            <Kbd>{arrow}</Kbd>
          </Fragment>
        ))
      ) : (
        <Kbd>{cap}</Kbd>
      )}
    </Fragment>
  ))
}

/** Every key of a use, with "or" between them. */
function UseKeys({ use, mac }: { use: KeyUse; mac: boolean }) {
  return (
    <Text size="sm">
      {use.keys.map((chord, index) => (
        <Fragment key={chordText(chord, mac)}>
          {index > 0 ? ' or ' : ''}
          <Keycaps chord={chord} mac={mac} />
        </Fragment>
      ))}
    </Text>
  )
}

/**
 * The keys Studio answers to, as the Help menu's "Keyboard keys" and `?` show them: every key of
 * the catalogue (`commands/catalogue.ts`), under where it works, with a search that narrows them
 * by what they do, where, or the keys themselves.
 */
export function KeysDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [query, setQuery] = useState('')
  const mac = onMac()
  const groups = keysFor(query)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('')
        onOpenChange(next)
      }}
      size="lg"
      title="Keyboard shortcuts"
    >
      <Stack gap={5}>
        <SearchInput
          aria-label="Search shortcuts"
          placeholder="Search shortcuts"
          value={query}
          onChange={setQuery}
        />
        {groups.length === 0 ? (
          <Text tone="secondary">{`No shortcuts match “${query.trim()}”.`}</Text>
        ) : (
          groups.map((group) => (
            <Stack key={group.place} gap={2}>
              <Heading level={3} size="md">
                {group.title}
              </Heading>
              <Table caption={group.title}>
                <Table.Head>
                  <Table.Row>
                    <Table.Header>What it does</Table.Header>
                    <Table.Header>Keys</Table.Header>
                  </Table.Row>
                </Table.Head>
                <Table.Body>
                  {group.uses.map((use) => (
                    <Table.Row key={use.id}>
                      <Table.Cell>{use.label}</Table.Cell>
                      <Table.Cell>
                        <UseKeys use={use} mac={mac} />
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </Stack>
          ))
        )}
      </Stack>
    </Dialog>
  )
}
