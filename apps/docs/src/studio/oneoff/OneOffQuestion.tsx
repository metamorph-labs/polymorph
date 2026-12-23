import { decide, memberOf, placeOf, type Project, type Wish } from '@polymorph/project'
import { Alert, Button, ChoiceCard, Dialog, FormField, Stack, Textarea } from '@polymorph/react-ui'
import { useMemo, useState } from 'react'

import { REGISTRY } from '../../registry'
import { faultWords } from '../blocks/words'
import { memberWords } from '../screen/names'
import type { Dispatch } from '../state/context'
import { lookTitle } from '../state/pairing-words'
import { capitalised, impactWords, rungWords, wishWords } from './words'

/**
 * The one-off question. A change the system does not give a member is made one of two ways: just
 * here, as a one-off the project lists, or in the system, so every element of the member follows.
 * The question says what each way changes before either is made, and keeps the reason with the
 * change, in a few words, whichever way is picked. A way the core refuses is shown with why.
 */

/** A reason long enough to ask the core what each way would do before the designer gives theirs. */
const SAMPLE_REASON = 'the reason is written here'

/** The words in a reason. */
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length

export type OneOffWayChosen = 'here' | 'system'

export interface OneOffQuestionProps {
  project: Project
  dispatch: Dispatch
  /** The screen that holds the element, by id. */
  screen: string
  /** The element the change is for, by id. */
  element: string
  wish: Wish
  onClose: () => void
  /** Called once the change is made, with the way picked. */
  onDone?: (way: OneOffWayChosen) => void
}

export function OneOffQuestion({
  project,
  dispatch,
  screen,
  element,
  wish,
  onClose,
  onDone,
}: OneOffQuestionProps) {
  const [way, setWay] = useState<OneOffWayChosen | null>(null)
  const [because, setBecause] = useState('')
  const [reasonError, setReasonError] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<string | null>(null)
  const held = project.screens[screen]
  const node = held === undefined ? undefined : placeOf(held.root, element)?.node
  const member =
    node !== undefined && 'component' in node ? memberWords(memberOf(node.component)) : 'element'
  const wished = wishWords(wish)

  // What each way would do, read with a sample reason until the designer writes theirs.
  const preview = useMemo(
    () =>
      decide(project, screen, element, wish, SAMPLE_REASON, {
        registry: REGISTRY,
      }),
    [project, screen, element, wish],
  )
  const system = preview.update.ok ? preview.update.system : project.manifest.main.system

  const options = [
    {
      value: 'here',
      label: 'Just here',
      description: preview.oneOff.ok
        ? rungWords(preview.oneOff.rung, member)
        : `Not possible here: ${faultWords(preview.oneOff.faults)}`,
      disabled: !preview.oneOff.ok,
    },
    {
      value: 'system',
      label: 'Update the system',
      description: preview.update.ok
        ? `Every ${member} in “${lookTitle(system, project)}” gets ${wished}. ${impactWords(project, preview.update.impact)}`
        : `Not possible in the system: ${faultWords(preview.update.faults)}`,
      disabled: !preview.update.ok,
    },
  ]

  function apply() {
    setRefusal(null)
    if (way === null) return
    if (words(because) < 4) {
      setReasonError('Say why in a few words, at least four.')
      return
    }
    const decision = decide(project, screen, element, wish, because.trim(), { registry: REGISTRY })
    const chosen = way === 'here' ? decision.oneOff : decision.update
    if (!chosen.ok) {
      setRefusal(faultWords(chosen.faults))
      return
    }
    const label =
      way === 'here'
        ? `${member}: ${wished}, just here`
        : `${lookTitle(system, project)}: every ${member} gets ${wished}`
    const result = dispatch(chosen.ops, { label })
    if (!result.ok) {
      setRefusal(faultWords(result.faults))
      return
    }
    onDone?.(way)
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={`${capitalised(wished)} for this ${member}?`}
      description={`Your system doesn’t give a ${member} ${wished}. Change just this one, or change the system so every ${member} follows.`}
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={onClose} />
          <Button variant="solid" label="Make the change" disabled={way === null} onClick={apply} />
        </>
      }
    >
      <Stack gap={4}>
        <ChoiceCard
          label="Where the change goes"
          mode="single"
          columns={1}
          options={options}
          value={way ?? ''}
          onChange={(value: string) => setWay(value === 'system' ? 'system' : 'here')}
        />
        <FormField
          label="Why"
          required
          description="A few words on why, kept with the change so others know."
          error={reasonError}
        >
          <Textarea
            value={because}
            rows={2}
            maxLength={300}
            onChange={(value) => {
              setBecause(value)
              setReasonError(undefined)
            }}
          />
        </FormField>
        {refusal === null ? null : (
          <Alert tone="warning" title="That change can’t be made">
            {refusal}
          </Alert>
        )}
      </Stack>
    </Dialog>
  )
}
