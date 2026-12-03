import { Fragment } from 'react'

import { Dialog, Heading, Inline, Kbd, Stack, Text } from '@polymorph/react-ui'

import { WORDS } from '../words'

export interface ShortcutsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The pages the signed-in role can go to, with the key that follows `G`. */
  destinations: readonly { label: string; key: string }[]
  /** Whether the role books visits. */
  books: boolean
}

interface Line {
  keys: readonly string[]
  /** Whether the keys are pressed one after the other, or are alternatives. */
  sequence?: boolean
  does: string
}

/** Every key Linden Desk answers to, in one list. */
export function Shortcuts({ open, onOpenChange, destinations, books }: ShortcutsProps) {
  const words = WORDS.shortcuts
  const groups: { title: string; lines: Line[] }[] = [
    {
      title: words.groups.act,
      lines: [
        ...(books ? [{ keys: ['B'], does: words.book }] : []),
        { keys: ['/'], does: words.find },
        { keys: ['?'], does: words.help },
      ],
    },
    {
      title: words.groups.go,
      lines: destinations.map((entry) => ({
        keys: ['G', entry.key.toUpperCase()],
        sequence: true,
        does: words.go(entry.label),
      })),
    },
    {
      title: words.groups.calendar,
      lines: [
        { keys: ['←'], does: words.previous },
        { keys: ['→'], does: words.next },
        { keys: ['T'], does: words.today },
        { keys: ['D', 'W', 'M'], does: words.views },
      ],
    },
  ]
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.title}
      description={words.description}
      closeLabel={words.close}
    >
      <Stack gap={5}>
        {groups.map((group) => (
          <Stack key={group.title} gap={3}>
            <Heading level={3}>{group.title}</Heading>
            {group.lines.map((line) => (
              <Inline key={line.does} justify="between" align="center" gap={4}>
                <Text>{line.does}</Text>
                <Inline gap={1} align="center" wrap={false}>
                  {line.keys.map((key, index) => (
                    <Fragment key={key}>
                      {index > 0 && line.sequence === true ? (
                        <Text size="sm" tone="secondary">
                          {words.then}
                        </Text>
                      ) : null}
                      <Kbd>{key}</Kbd>
                    </Fragment>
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
