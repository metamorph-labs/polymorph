import type { Project, Screen } from '@polymorph/project'
import { FormField, Heading, Input, Stack, Text, Textarea } from '@polymorph/react-ui'
import { useState } from 'react'

import { codeName, screenTitle, titleFault } from '../screen/names'
import type { Dispatch } from '../state/context'

/**
 * The inspector's fields for the screen itself, shown while nothing on it is selected: its name
 * and what it is for. The name is typed in words ("Sign in") and kept as the code name the screen
 * is written under (`SignIn`), which shows under the field.
 */
export function ScreenFields({
  project,
  screen,
  writable,
  dispatch,
}: {
  project: Project
  screen: Screen
  writable: boolean
  dispatch: Dispatch
}) {
  // The words being typed, while they differ from the name's own words.
  const [draft, setDraft] = useState<{ screen: string; text: string } | null>(null)
  const typed = draft !== null && draft.screen === screen.id ? draft.text : null
  const title = screenTitle(screen.name)
  const fault = typed === null ? null : titleFault(typed, project, screen.id)

  const rename = (text: string) => {
    setDraft({ screen: screen.id, text })
    if (titleFault(text, project, screen.id) !== null) return
    const name = codeName(text)
    if (name === screen.name) return
    dispatch([{ type: 'screen.set', id: screen.id, field: 'name', value: name }], {
      label: `Rename the screen to “${screenTitle(name)}”`,
      tag: `inspector:${screen.id}:name`,
    })
  }

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          {title}
        </Heading>
        <Text size="sm" tone="secondary">
          Select something on the screen or in its layers to change it.
        </Text>
      </Stack>
      <FormField
        label="Name"
        required
        description={`In code: ${fault === null && typed !== null ? codeName(typed) : screen.name}`}
        {...(fault === null ? {} : { error: fault })}
      >
        <Input
          size="sm"
          value={typed ?? title}
          disabled={!writable}
          onChange={rename}
          onBlur={() => setDraft(null)}
        />
      </FormField>
      <FormField label="What it’s for" description="A sentence on what a person does here.">
        <Textarea
          autosize
          rows={2}
          value={screen.purpose}
          disabled={!writable}
          onChange={(purpose) =>
            dispatch([{ type: 'screen.set', id: screen.id, field: 'purpose', value: purpose }], {
              label: 'Change what the screen is for',
              tag: `inspector:${screen.id}:purpose`,
            })
          }
        />
      </FormField>
    </Stack>
  )
}
