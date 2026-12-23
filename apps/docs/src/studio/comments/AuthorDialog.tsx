import { Button, Dialog, FormField, Input } from '@polymorph/react-ui'
import { useState, type FormEvent } from 'react'

import { AUTHOR_LIMIT, keepAuthor, readAuthor } from './author'

/**
 * Asks the name a person's comments are signed with, once, before their first comment, and keeps
 * it in this browser. It is asked again only when they choose to change it.
 */
export interface AuthorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the name once it is kept. */
  onNamed?: (name: string) => void
}

export function AuthorDialog({ open, onOpenChange, onNamed }: AuthorDialogProps) {
  const [name, setName] = useState(readAuthor)
  const [error, setError] = useState<string | undefined>()

  function keep() {
    const trimmed = name.trim()
    if (trimmed === '') {
      setError('Write the name your comments show.')
      return
    }
    keepAuthor(trimmed)
    onOpenChange(false)
    onNamed?.(trimmed)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setName(readAuthor())
        setError(undefined)
        onOpenChange(next)
      }}
      title="What’s your name?"
      description="Your comments show it, so others know who wrote them. It’s kept in this browser, not in the project."
      size="sm"
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label="Cancel"
            onClick={() => onOpenChange(false)}
          />
          <Button variant="solid" label="Keep this name" onClick={keep} />
        </>
      }
    >
      {/* A form, so Enter in the field keeps the name as the button does. */}
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          keep()
        }}
      >
        <FormField label="Name" error={error}>
          <Input
            value={name}
            maxLength={AUTHOR_LIMIT}
            autoComplete="name"
            autoFocus
            onChange={(value) => {
              setName(value)
              setError(undefined)
            }}
          />
        </FormField>
      </form>
    </Dialog>
  )
}
