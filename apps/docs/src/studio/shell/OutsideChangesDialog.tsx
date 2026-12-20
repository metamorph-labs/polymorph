import { Button, Dialog, FormField, RadioGroup, Stack } from '@polymorph/react-ui'
import { useState } from 'react'

import { useProjectState, useSession } from '../state/context'
import type { OutsideChoices } from '../state/session'

/**
 * The question a change made to the folder outside Studio asks when it meets a change of Studio's
 * own in the same place: for each such file, keep Studio's version or take the folder's. Every
 * other file has already merged. Studio does not write to the folder until the person answers.
 */
export function OutsideChangesDialog() {
  const session = useSession()
  const { outside, place } = useProjectState()
  const [choices, setChoices] = useState<OutsideChoices>({})
  if (outside === null) return null
  const where = place.kind === 'none' ? 'your folder' : place.name

  return (
    <Dialog
      open
      dismissible={false}
      title={`Files in ${where} changed outside Studio`}
      description="Someone or something changed the same parts you changed here. For each file, choose which version to keep. Everything else has been merged."
      footer={
        <Button
          variant="solid"
          label="Keep these"
          onClick={() => {
            void session.resolveOutside(choices)
            setChoices({})
          }}
        />
      }
    >
      <Stack gap={5}>
        {outside.conflicts.map((conflict) => (
          <FormField
            key={conflict.path}
            label={conflict.path}
            description={
              conflict.at.length === 0 ? undefined : `Where they meet: ${conflict.at.join(', ')}`
            }
          >
            <RadioGroup
              options={[
                { value: 'mine', label: 'Keep mine, from Studio' },
                { value: 'theirs', label: 'Take theirs, from the folder' },
              ]}
              value={choices[conflict.path] ?? 'mine'}
              onChange={(value) =>
                setChoices({ ...choices, [conflict.path]: value === 'theirs' ? 'theirs' : 'mine' })
              }
            />
          </FormField>
        ))}
      </Stack>
    </Dialog>
  )
}
