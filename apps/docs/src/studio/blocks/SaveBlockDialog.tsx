import { freeBlockName, nodesOf, saveAsBlock, type Project } from '@polymorph/project'
import { Alert, Button, Dialog, FormField, Input, Stack, Textarea } from '@polymorph/react-ui'
import { useState, type FormEvent } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import type { StudioView } from '../state/view-store'
import { counted, faultWords, selectionOnScreen } from './words'

/**
 * Save as block: the selected element, or the selected siblings, become a block that any screen
 * places. The elements stay where they were, now as the block's first placement, and the new
 * placement is selected. The name starts as the selected member's, free among the blocks.
 */

/** Whether the selection can be saved as a block: one or more elements of one screen. */
export function canSaveAsBlock(project: Project, view: StudioView): boolean {
  const target = selectionOnScreen(project, view)
  return target !== null && target.ids.length > 0
}

/** The name a new block starts with: the first selected member's, free among the blocks. */
function startingName(project: Project, view: StudioView): string {
  const target = selectionOnScreen(project, view)
  const first = target?.ids[0]
  if (target === undefined || target === null || first === undefined) return 'Block'
  const node = nodesOf(target.screen.root).find((visited) => visited.node.id === first)?.node
  const member = node !== undefined && 'component' in node ? node.component : 'Block'
  const words = member.replace(/\./g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
  return freeBlockName(project, words.charAt(0) + words.slice(1).toLowerCase())
}

export interface SaveBlockDialogProps extends StudioSlotProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SaveBlockDialog({
  open,
  onOpenChange,
  project,
  writable,
  dispatch,
  view,
  setView,
}: SaveBlockDialogProps) {
  if (!open) return null
  return (
    <SaveBlockForm
      project={project}
      writable={writable}
      dispatch={dispatch}
      view={view}
      setView={setView}
      onClose={() => onOpenChange(false)}
    />
  )
}

/** The dialog's fields, drawn afresh each time it opens so the name starts from the selection. */
function SaveBlockForm({
  project,
  writable,
  dispatch,
  view,
  setView,
  onClose,
}: Pick<StudioSlotProps, 'project' | 'writable' | 'dispatch' | 'view' | 'setView'> & {
  onClose: () => void
}) {
  const [name, setName] = useState(() => startingName(project, view))
  const [purpose, setPurpose] = useState('')
  const [nameError, setNameError] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<string | null>(null)
  const target = selectionOnScreen(project, view)
  const count = target?.ids.length ?? 0

  function save() {
    if (target === null || count === 0) return
    const trimmed = name.trim()
    if (trimmed === '') {
      setNameError('Give the block a name.')
      return
    }
    const saved = saveAsBlock(project, target.screen.id, target.ids, {
      name: trimmed,
      ...(purpose.trim() === '' ? {} : { purpose: purpose.trim() }),
    })
    if (!saved.ok) {
      const fault = saved.faults[0]
      if (fault?.path === 'name') setNameError(faultWords(saved.faults))
      else setRefusal(faultWords(saved.faults))
      return
    }
    const result = dispatch(saved.ops, { label: `Save as block “${trimmed}”` })
    if (!result.ok) {
      setRefusal(faultWords(result.faults))
      return
    }
    setView({ screen: target.screen.id, selection: [saved.placement] })
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title="Save as block"
      description={
        count === 0
          ? 'Select an element on a screen first.'
          : `The ${count === 1 ? 'element' : counted(count, 'element')} you selected become a block you can place on any screen. A change to the block reaches every place it is placed.`
      }
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={onClose} />
          <Button
            variant="solid"
            label="Save the block"
            disabled={!writable || count === 0}
            onClick={save}
          />
        </>
      }
    >
      <Stack gap={4}>
        {/* A form, so Enter in the field does what the button does. */}
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            if (writable && count > 0) save()
          }}
        >
          <FormField label="Name" required error={nameError}>
            <Input
              value={name}
              maxLength={80}
              autoComplete="off"
              onChange={(value) => {
                setName(value)
                setNameError(undefined)
              }}
            />
          </FormField>
        </form>
        <FormField label="What it is for" description="Helps you and others pick the right block.">
          <Textarea value={purpose} rows={2} maxLength={200} onChange={setPurpose} />
        </FormField>
        {refusal === null ? null : (
          <Alert tone="warning" title="This can’t be a block yet">
            {refusal}
          </Alert>
        )}
      </Stack>
    </Dialog>
  )
}
