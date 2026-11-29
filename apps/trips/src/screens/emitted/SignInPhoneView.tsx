/**
 * Sign in, first step: the phone number, and the two providers that sign in at once.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  AuthPage,
  Button,
  FormField,
  PhoneInput,
  ProviderButton,
  Separator,
  Stack,
} from '@polymorph/react-ui'
import type { Words } from '../../data/types'

export interface SignInPhoneViewProps {
  /** The screen's words, from the data file. */
  words: Words['signIn']
  tagline: string
  /** An E.164 number, or the empty string. */
  phone: string
  onPhoneChange: (value: string) => void
  /** Set after a refused send. */
  phoneError: string | undefined
  onSendCode: () => void
  googleLabel: string
  onGoogle: () => void
  microsoftLabel: string
  onMicrosoft: () => void
}

export function SignInPhoneView({
  words,
  tagline,
  phone,
  onPhoneChange,
  phoneError,
  onSendCode,
  googleLabel,
  onGoogle,
  microsoftLabel,
  onMicrosoft,
}: SignInPhoneViewProps) {
  return (
    <AuthPage title={words.title} description={tagline} transitionKey="phone">
      <FormField label={words.phoneLabel} error={phoneError} required>
        <PhoneInput value={phone} onChange={onPhoneChange} defaultCountry="GB" />
      </FormField>
      <Button label={words.sendCode} onClick={onSendCode} />
      <Separator />
      <Stack gap={3}>
        <ProviderButton provider="google" label={googleLabel} onClick={onGoogle} />
        <ProviderButton provider="microsoft" label={microsoftLabel} onClick={onMicrosoft} />
      </Stack>
    </AuthPage>
  )
}
