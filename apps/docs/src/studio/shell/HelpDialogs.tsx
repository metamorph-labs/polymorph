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
      description="Studio works in every current browser. Where your project is kept depends on which one you use."
    >
      <Stack gap={4}>
        <DescriptionList
          items={[
            {
              term: 'Chrome and Edge',
              detail:
                'Your project lives in a folder you pick. Studio saves to it as you work, and notices when something else changes it.',
            },
            {
              term: 'Firefox and Safari',
              detail:
                'Your project is one file (.polymorph). Save downloads it, and Open opens it again.',
            },
            {
              term: 'Every browser',
              detail:
                'Studio keeps a copy in this browser a moment after each change, so a closed tab loses nothing. Save to a folder or a file to keep your work beyond this browser.',
            },
          ]}
        />
        <Text size="sm" tone="secondary">
          A project open in two tabs is changed in one of them. The other shows it read-only, and
          can take over once the first lets it go.
        </Text>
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
      title="Keyboard keys"
      description={
        mac
          ? 'Every key Studio answers to, by where it works. ⌘ is Command, ⌥ is Option and ⇧ is Shift.'
          : 'Every key Studio answers to, by where it works.'
      }
    >
      <Stack gap={5}>
        <SearchInput
          aria-label="Find a key"
          placeholder="Find a key"
          value={query}
          onChange={setQuery}
        />
        {groups.length === 0 ? (
          <Text tone="secondary">{`No key matches “${query.trim()}”.`}</Text>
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
