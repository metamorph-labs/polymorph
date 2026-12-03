import { useState } from 'react'

import {
  Button,
  Dialog,
  FormField,
  Inline,
  Input,
  Popover,
  Stack,
  TagInput,
  Text,
  Textarea,
  toast,
  TreeSelect,
} from '@polymorph/react-ui'

import { folderPath, type ReportDetails } from '../state/state'
import { useApp } from '../state/store'
import { DETAILS } from '../words'
import { folderTree } from './folders'

export interface ReportDetailsDialogProps {
  title: string
  /** What the main button says: saving a report, or saving its details. */
  submitLabel: string
  initial: ReportDetails
  /** The report being described, so its own name is not taken. */
  reportId: string | null
  onSave: (details: ReportDetails) => void
  onClose: () => void
}

/**
 * A report's name, what it answers, its folder and its tags. The same dialog saves a new report,
 * saves a copy and edits a saved one. A folder can be added here, inside the one chosen.
 */
export function ReportDetailsDialog({
  title,
  submitLabel,
  initial,
  reportId,
  onSave,
  onClose,
}: ReportDetailsDialogProps) {
  const { state, dispatch, nextId } = useApp()
  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description)
  const [folderId, setFolderId] = useState(initial.folderId)
  const [tags, setTags] = useState(initial.tags)
  const [tried, setTried] = useState(false)
  const [adding, setAdding] = useState(false)
  const [folderName, setFolderName] = useState('')

  const trimmed = name.trim()
  const taken = state.reports.some(
    (report) => report.id !== reportId && report.name.toLowerCase() === trimmed.toLowerCase(),
  )
  const error = trimmed === '' ? DETAILS.nameError : taken ? DETAILS.nameTaken : undefined
  const save = () => {
    setTried(true)
    if (error !== undefined) return
    onSave({ name: trimmed, description: description.trim(), folderId, tags })
  }
  const addFolder = () => {
    const label = folderName.trim()
    if (label === '') return
    const id = nextId('f')
    dispatch({ type: 'addFolder', id, name: label, parentId: folderId })
    setFolderId(id)
    setFolderName('')
    setAdding(false)
    toast.success(DETAILS.folderAdded(label))
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={title}
      description={DETAILS.description}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={DETAILS.cancel} onClick={onClose} />
          <Button label={submitLabel} onClick={save} />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={DETAILS.name} error={tried ? error : undefined} required>
          <Input
            value={name}
            onChange={setName}
            placeholder={DETAILS.namePlaceholder}
            maxLength={80}
            autoFocus
          />
        </FormField>
        <FormField label={DETAILS.about}>
          <Textarea
            value={description}
            onChange={setDescription}
            rows={2}
            placeholder={DETAILS.aboutPlaceholder}
            maxLength={200}
          />
        </FormField>
        <FormField
          label={DETAILS.folder}
          labelEnd={
            <Popover
              label={DETAILS.newFolder}
              open={adding}
              onOpenChange={setAdding}
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="accent"
                  size="sm"
                  icon="add"
                  label={DETAILS.newFolder}
                />
              }
            >
              <Stack gap={3}>
                <FormField label={DETAILS.newFolderName}>
                  <Input value={folderName} onChange={setFolderName} maxLength={40} />
                </FormField>
                <Text size="sm" tone="secondary">
                  {folderId === null
                    ? DETAILS.newFolderTop
                    : DETAILS.newFolderIn(folderPath(state.folders, folderId))}
                </Text>
                <Inline justify="end">
                  <Button
                    size="sm"
                    label={DETAILS.addFolder}
                    disabled={folderName.trim() === ''}
                    onClick={addFolder}
                  />
                </Inline>
              </Stack>
            </Popover>
          }
        >
          <TreeSelect
            label={DETAILS.folder}
            items={folderTree(state.folders)}
            value={folderId}
            onChange={setFolderId}
            emptyOption={DETAILS.noFolder}
            valueLabel={folderId === null ? undefined : folderPath(state.folders, folderId)}
          />
        </FormField>
        <FormField label={DETAILS.tags} description={DETAILS.tagsHelp}>
          <TagInput value={tags} onChange={setTags} max={6} removeLabel={DETAILS.removeTag} />
        </FormField>
      </Stack>
    </Dialog>
  )
}
