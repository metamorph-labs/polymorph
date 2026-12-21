import { Button, ChoiceCard, Dialog, FormField, Inline, Stack } from '@polymorph/react-ui'
import { useState } from 'react'

import { useProjectState, useSession } from '../state/context'
import type { OutsideChoices } from '../state/session'
import type { Answer, ConflictRow, OutsideConflict } from './conflicts'

/**
 * The question a change made outside Studio asks where it met a change of Studio's own: for each
 * thing both changed (an element and its props, a state, a frame, a system), keep the designer's
 * version or take the folder's, with both shown in words. Everything else from both sides comes
 * in as it is. Nothing is taken in, and nothing is written to the folder, until the designer
 * answers; the answers and the change are then one step of the history.
 *
 * It draws nothing while there is no question. Place it inside `StudioProvider`.
 */

/** What one side holds, as the line under its choice. */
function sideWords(rows: readonly ConflictRow[], side: 'mine' | 'theirs'): string {
  return rows.map((row) => (row.what === null ? row[side] : `${row.what}: ${row[side]}`)).join('; ')
}

/** What both sides started from, where they started from something. */
function beforeWords(conflict: OutsideConflict): string | undefined {
  const rows = conflict.rows.filter((row) => row.before !== undefined)
  if (rows.length === 0) return undefined
  const words = rows.map((row) =>
    row.what === null || conflict.rows.length === 1
      ? row.before
      : `${row.what} ${row.before ?? ''}`,
  )
  return `Before: ${words.join('; ')}`
}

export function OutsideConflictDialog() {
  const session = useSession()
  const { outside, place } = useProjectState()
  const [answers, setAnswers] = useState<OutsideChoices>({})
  const [tried, setTried] = useState(false)
  if (outside === null) return null
  const conflicts = outside.conflicts
  const where = place.kind === 'none' ? 'your project’s folder' : place.name
  const several = conflicts.length > 1

  const apply = (given: OutsideChoices) => {
    setAnswers({})
    setTried(false)
    void session.resolveOutside(given)
  }
  const all = (answer: Answer): OutsideChoices =>
    Object.fromEntries(conflicts.map((conflict) => [conflict.id, answer]))
  const unanswered = conflicts.filter((conflict) => answers[conflict.id] === undefined)

  return (
    <Dialog
      open
      dismissible={false}
      size="lg"
      title="Choose what to keep"
      description={`While you worked, ${several ? 'the same things were' : 'the same thing was'} changed in ${where} outside Studio, by an agent, git or another app. For each, keep your version or take theirs. Everything else from both sides comes in as it is, and nothing is saved until you choose.`}
      footer={
        <Inline gap={2} justify="end" wrap>
          {several ? (
            <>
              <Button variant="outline" label="Keep all mine" onClick={() => apply(all('mine'))} />
              <Button
                variant="outline"
                label="Take all theirs"
                onClick={() => apply(all('theirs'))}
              />
            </>
          ) : null}
          <Button
            variant="solid"
            label={several ? 'Apply choices' : 'Apply'}
            onClick={() => {
              if (unanswered.length > 0) setTried(true)
              else apply(answers)
            }}
          />
        </Inline>
      }
    >
      <Stack gap={6}>
        {conflicts.map((conflict) => {
          const before = beforeWords(conflict)
          return (
            <FormField
              key={conflict.id}
              label={conflict.title}
              {...(before === undefined ? {} : { description: before })}
              {...(tried && answers[conflict.id] === undefined
                ? { error: 'Choose which version to keep.' }
                : {})}
            >
              <ChoiceCard
                mode="single"
                label={conflict.title}
                columns={2}
                minColumns={2}
                options={[
                  {
                    value: 'mine',
                    label: 'Keep mine',
                    description: sideWords(conflict.rows, 'mine'),
                  },
                  {
                    value: 'theirs',
                    label: 'Take theirs',
                    description: sideWords(conflict.rows, 'theirs'),
                  },
                ]}
                value={answers[conflict.id] ?? ''}
                onChange={(value: string) =>
                  setAnswers({ ...answers, [conflict.id]: value === 'theirs' ? 'theirs' : 'mine' })
                }
              />
            </FormField>
          )
        })}
      </Stack>
    </Dialog>
  )
}
