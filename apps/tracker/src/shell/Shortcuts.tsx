import { Fragment } from 'react'

import { Alert, Dialog, Grid, Heading, Inline, Kbd, Stack, Text } from '@polymorph/react-ui'

import { useApp } from '../state/store'
import { WORDS } from '../words'
import { MOD_KEY } from './ui'

export interface ShortcutsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Every key the app answers to, each drawn as a keycap. */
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
        <Grid columns={2} gap={6}>
          {words.groups.map((group) => (
            <Stack key={group.title} gap={3}>
              <Heading level={3}>{group.title}</Heading>
              <Stack gap={2}>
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
            </Stack>
          ))}
        </Grid>
      </Stack>
    </Dialog>
  )
}
