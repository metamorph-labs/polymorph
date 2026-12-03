import { useState } from 'react'

import { Button, Dialog, FormField, Inline, Stack, TagInput } from '@polymorph/react-ui'

import { cleanLabel } from '../logic/issues'
import { useApp } from '../state/store'
import { WORDS } from '../words'

export interface LabelsDialogProps {
  /** The issues to label, or `null` while the dialog is closed. */
  ids: string[] | null
  onClose: () => void
}

/** Adds labels to one issue or several, on top of what each has. */
export function LabelsDialog({ ids, onClose }: LabelsDialogProps) {
  const { edit } = useApp()
  const [labels, setLabels] = useState<string[]>([])
  const words = WORDS.labelsDialog
  const close = () => {
    setLabels([])
    onClose()
  }
  return (
    <Dialog
      open={ids !== null}
      onOpenChange={(open) => {
        if (!open) close()
      }}
      title={words.title(ids ?? [])}
      description={words.body}
      size="sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (ids !== null && labels.length > 0)
            edit(ids, { addLabels: labels }, WORDS.said.labels(ids))
          close()
        }}
      >
        <Stack gap={5}>
          <FormField label={words.field} description={words.hint}>
            <TagInput
              value={labels}
              onChange={(next) => setLabels([...new Set(next.map(cleanLabel).filter(Boolean))])}
              validate={(raw) => (cleanLabel(raw) === '' ? words.hint : null)}
            />
          </FormField>
          <Inline gap={3} justify="end">
            <Button variant="ghost" tone="neutral" label={words.cancel} onClick={close} />
            <Button type="submit" label={words.confirm} disabled={labels.length === 0} />
          </Inline>
        </Stack>
      </form>
    </Dialog>
  )
}
