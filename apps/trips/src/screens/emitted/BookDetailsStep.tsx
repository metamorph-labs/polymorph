/**
 * Book, step three: the traveller's details. No payment details are asked for.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import { Card, FormField, Input, PhoneInput, Stack, Textarea, TimeInput } from '@polymorph/react-ui'
import type { Words } from '../../data/types'
import type { Time } from '@internationalized/date'

export interface BookDetailsStepProps {
  /** The step's name. */
  title: string
  /** The screen's words, from the data file. */
  words: Words['book']
  nameId: string
  name: string
  onNameChange: (value: string) => void
  nameError: string | undefined
  emailId: string
  email: string
  onEmailChange: (value: string) => void
  emailError: string | undefined
  phone: string
  onPhoneChange: (value: string) => void
  arrival: Time | null
  onArrivalChange: (value: Time | null) => void
  arrivalHelp: string
  notes: string
  onNotesChange: (value: string) => void
}

export function BookDetailsStep({
  title,
  words,
  nameId,
  name,
  onNameChange,
  nameError,
  emailId,
  email,
  onEmailChange,
  emailError,
  phone,
  onPhoneChange,
  arrival,
  onArrivalChange,
  arrivalHelp,
  notes,
  onNotesChange,
}: BookDetailsStepProps) {
  return (
    <Card title={title}>
      <Stack gap={5}>
        <FormField id={nameId} label={words.nameLabel} error={nameError} required>
          <Input value={name} onChange={onNameChange} autoComplete="name" />
        </FormField>
        <FormField id={emailId} label={words.emailLabel} error={emailError} required>
          <Input type="email" value={email} onChange={onEmailChange} autoComplete="email" />
        </FormField>
        <FormField label={words.phoneLabel}>
          <PhoneInput value={phone} onChange={onPhoneChange} defaultCountry="GB" />
        </FormField>
        <FormField label={words.arrivalLabel} description={arrivalHelp}>
          <TimeInput value={arrival} onChange={onArrivalChange} hourCycle={24} />
        </FormField>
        <FormField label={words.notesLabel}>
          <Textarea value={notes} onChange={onNotesChange} rows={3} />
        </FormField>
      </Stack>
    </Card>
  )
}
