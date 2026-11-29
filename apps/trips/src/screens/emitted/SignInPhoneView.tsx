/**
 * Sign in, first step: the phone number, and the two providers that sign in at once.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  AuthPage,
  Badge,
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
  productName: string
  tagline: string
  /** An E.164 number, or the empty string. */
  phone: string
  onPhoneChange: (value: string) => void
  /** Set after a refused send. */
  phoneError: string | undefined
  onSendCode: () => void
  appleLabel: string
  onApple: () => void
  googleLabel: string
  onGoogle: () => void
}

export function SignInPhoneView({
  words,
  productName,
  tagline,
  phone,
  onPhoneChange,
  phoneError,
  onSendCode,
  appleLabel,
  onApple,
  googleLabel,
  onGoogle,
}: SignInPhoneViewProps) {
  return (
    <AuthPage
      title={words.title}
      description={tagline}
      brand={
        <Badge variant="solid" tone="accent">
          {productName}
        </Badge>
      }
      transitionKey="phone"
    >
      <FormField label={words.phoneLabel} error={phoneError} required>
        <PhoneInput value={phone} onChange={onPhoneChange} defaultCountry="GB" />
      </FormField>
      <Button label={words.sendCode} onClick={onSendCode} />
      <Separator />
      <Stack gap={3}>
        <Button variant="outline" tone="neutral" label={appleLabel} onClick={onApple} />
        <ProviderButton provider="google" label={googleLabel} onClick={onGoogle} />
      </Stack>
    </AuthPage>
  )
}
