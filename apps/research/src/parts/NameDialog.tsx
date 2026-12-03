import { useState } from 'react'

import { Button, Dialog, FormField, Input } from '@polymorph/react-ui'

export interface NameDialogProps {
  open: boolean
  onClose: () => void
  /** The name as it is. The field starts with it each time the dialog opens. */
  value: string
  onSave: (value: string) => void
  words: { title: string; label: string; save: string; cancel: string; required: string }
}

/** A dialog that renames one thing. A name that is only spaces is refused with the reason. */
export function NameDialog({ open, onClose, value, onSave, words }: NameDialogProps) {
  // Null until the person types, so each opening starts from the name as it is then.
  const [draft, setDraft] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const name = draft ?? value
  const clean = name.trim()
  const close = () => {
    setDraft(null)
    setTried(false)
    onClose()
  }
  const save = () => {
    if (clean === '') {
      setTried(true)
      return
    }
    if (clean !== value) onSave(clean)
    close()
  }
  return (
    <Dialog
      open={open}
      size="sm"
      title={words.title}
      onOpenChange={(next) => {
        if (!next) close()
      }}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={close} />
          <Button label={words.save} onClick={save} />
        </>
      }
    >
      {/* The form is here for the Enter key: a form with one field submits on it. */}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <FormField
          label={words.label}
          required
          error={tried && clean === '' ? words.required : undefined}
        >
          <Input
            value={name}
            onChange={setDraft}
            autoFocus
            maxLength={80}
            invalid={tried && clean === ''}
          />
        </FormField>
      </form>
    </Dialog>
  )
}
