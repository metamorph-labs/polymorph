import { Fragment } from 'react'

import { Alert, Dialog, Inline, Kbd, Stack, Tabs, Text } from '@polymorph/react-ui'

import { useApp } from '../state/store'
import { WORDS } from '../words'
import { MOD_KEY } from './ui'

export interface ShortcutsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Every key the app answers to, each drawn as a keycap. One tab a group keeps the dialog short
 * enough that its body does not scroll, because a body of plain text gives the keyboard nothing
 * to scroll it with.
 */
export function Shortcuts({ open, onOpenChange }: ShortcutsProps) {
  const { state } = useApp()
  const words = WORDS.shortcuts
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.title}
      description={words.description}
      closeLabel={words.close}
      size="lg"
    >
      <Stack gap={5}>
        {state.prefs.shortcuts ? null : <Alert tone="info">{words.off}</Alert>}
        <Tabs
          tabs={words.groups.map((group, at) => ({ value: `group-${at}`, label: group.title }))}
          defaultValue="group-0"
        >
          {words.groups.map((group, at) => (
            <Tabs.Content key={group.title} value={`group-${at}`}>
              <Stack gap={2}>
                {group.note === undefined ? null : (
                  <Text size="sm" tone="secondary">
                    {group.note}
                  </Text>
                )}
                {group.keys.map((entry) => (
                  <Inline key={entry.does} gap={3} justify="between" align="center">
                    <Text size="sm">{entry.does}</Text>
                    <Inline gap={1} align="center">
                      {entry.keys.map((key, at) => (
                        <Fragment key={key}>
                          {at > 0 && entry.sequence === true ? (
                            <Text size="sm" tone="secondary">
                              {words.then}
                            </Text>
                          ) : null}
                          <Kbd>{key === 'Mod' ? MOD_KEY : key}</Kbd>
                        </Fragment>
                      ))}
                    </Inline>
                  </Inline>
                ))}
              </Stack>
            </Tabs.Content>
          ))}
        </Tabs>
      </Stack>
    </Dialog>
  )
}
