import { useState } from 'react'

import { Button, Dialog, FormField, Input, Stack, Textarea } from '@polymorph/react-ui'

import type { Project } from '../data/types'
import { useApp } from '../state/store'
import { PROJECTS } from '../words'

export interface ProjectDialogProps {
  open: boolean
  onClose: () => void
  /** The project being edited. With none, the dialog makes one. */
  project?: Project
  onSave: (values: { name: string; summary: string }) => void
}

/** The form that names a project and says what it is trying to find out. */
export function ProjectDialog({ open, onClose, project, onSave }: ProjectDialogProps) {
  const { state } = useApp()
  const words = PROJECTS.form
  const [draft, setDraft] = useState<{ name: string; summary: string } | null>(null)
  const [tried, setTried] = useState(false)
  const values = draft ?? { name: project?.name ?? '', summary: project?.summary ?? '' }
  const name = values.name.trim()
  const taken = state.projects.some(
    (held) => held.id !== project?.id && held.name.toLowerCase() === name.toLowerCase(),
  )
  const fault = name === '' ? words.nameRequired : taken ? words.nameTaken : undefined
  const close = () => {
    setDraft(null)
    setTried(false)
    onClose()
  }
  const save = () => {
    if (fault !== undefined) {
      setTried(true)
      return
    }
    onSave({ name, summary: values.summary.trim() })
    close()
  }
  return (
    <Dialog
      open={open}
      title={project === undefined ? words.newTitle : words.editTitle}
      description={project === undefined ? words.newHelp : undefined}
      onOpenChange={(next) => {
        if (!next) close()
      }}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={close} />
          <Button label={project === undefined ? words.create : words.save} onClick={save} />
        </>
      }
    >
      {/* The form is here for the Enter key: in the name field it saves, as a form with one
          single-line field does. */}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <Stack gap={4}>
          <FormField label={words.name} required error={tried ? fault : undefined}>
            <Input
              value={values.name}
              onChange={(next) => setDraft({ ...values, name: next })}
              autoFocus
              maxLength={60}
              invalid={tried && fault !== undefined}
              placeholder={words.namePlaceholder}
            />
          </FormField>
          <FormField label={words.summary} description={words.summaryHelp}>
            <Textarea
              value={values.summary}
              onChange={(next) => setDraft({ ...values, summary: next })}
              rows={3}
              maxLength={240}
            />
          </FormField>
        </Stack>
      </form>
    </Dialog>
  )
}
