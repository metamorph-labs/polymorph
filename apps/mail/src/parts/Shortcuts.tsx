import { Dialog, Heading, Inline, Kbd, Stack, Text } from '@polymorph/react-ui'

import { SHELL } from '../words'

const words = SHELL.keys

/** Each group's keys. A row with two keys is a chord: the first, then the second. */
const GROUPS: readonly { title: string; rows: readonly (readonly [string, ...string[]])[] }[] = [
  {
    title: words.groups.move,
    rows: [
      [words.next, 'J'],
      [words.previous, 'K'],
      [words.close_, 'Esc'],
      [words.select, 'X'],
      [words.search, '/'],
      [words.palette, '⌘', 'K'],
      [words.help, '?'],
    ],
  },
  {
    title: words.groups.triage,
    rows: [
      [words.archive, 'E'],
      [words.remove, '#'],
      [words.star, 'S'],
      [words.unread, 'U'],
      [words.snooze, 'B'],
      [words.label, 'L'],
      [words.move, 'V'],
      [words.undo, 'Z'],
    ],
  },
  {
    title: words.groups.write,
    rows: [
      [words.compose, 'C'],
      [words.reply, 'R'],
      [words.replyAll, 'A'],
      [words.forward, 'F'],
      [words.send, '⌘', 'Enter'],
    ],
  },
  {
    title: words.groups.go,
    rows: [
      [words.inbox, 'G', 'I'],
      [words.starred, 'G', 'S'],
      [words.drafts, 'G', 'D'],
      [words.sent, 'G', 'T'],
      [words.contacts, 'G', 'C'],
    ],
  },
]

export interface ShortcutsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Every key the product has, by what it is for. */
export function Shortcuts({ open, onOpenChange }: ShortcutsProps) {
  return (
    <Dialog
      title={words.title}
      description={words.description}
      closeLabel={words.close}
      open={open}
      onOpenChange={onOpenChange}
    >
      <Stack gap={5}>
        {GROUPS.map((group) => (
          <Stack key={group.title} gap={2}>
            <Heading level={3}>{group.title}</Heading>
            {group.rows.map(([what, ...keys]) => (
              <Inline key={what} gap={3} align="center" justify="between">
                <Text size="sm">{what}</Text>
                <Inline gap={1} align="center">
                  {keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </Inline>
              </Inline>
            ))}
          </Stack>
        ))}
      </Stack>
    </Dialog>
  )
}
