/**
 * Sign in in two steps on one AuthPage: the phone number with the two providers that sign in at once, then the six-digit code. Any six digits sign in.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  AuthPage,
  Button,
  FormField,
  OTPInput,
  PhoneInput,
  ProviderButton,
  Separator,
  Stack,
} from '@polymorph/react-ui'
import type { Words } from '../../data/types'

export interface SignInViewProps {
  /** The screen's words, from the data file. */
  words: Words['signIn']
  /** The step on show. A new step moves focus to its title. */
  step: 'phone' | 'code'
  /** The line under the title: the tagline, then where the code went. */
  description: string
  /** Called when the step is submitted: its Button, or Enter in its field. */
  onSubmit: () => void
  /** An E.164 number, or the empty string. */
  phone: string
  onPhoneChange: (value: string) => void
  /** Set after a refused send. */
  phoneError: string | undefined
  googleLabel: string
  onGoogle: () => void
  microsoftLabel: string
  onMicrosoft: () => void
  code: string
  onCodeChange: (value: string) => void
  /** Called when the sixth digit arrives. */
  onCodeComplete: (code: string) => void
  /** Set after a refused verify. */
  codeError: string | undefined
  backLabel: string
  onBack: () => void
}

export function SignInView({
  words,
  step,
  description,
  onSubmit,
  phone,
  onPhoneChange,
  phoneError,
  googleLabel,
  onGoogle,
  microsoftLabel,
  onMicrosoft,
  code,
  onCodeChange,
  onCodeComplete,
  codeError,
  backLabel,
  onBack,
}: SignInViewProps) {
  return (
    <AuthPage
      title={words.title}
      description={description}
      transitionKey={step}
      onSubmit={onSubmit}
      backAction={
        step === 'code' ? (
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            icon="back"
            label={backLabel}
            onClick={onBack}
          />
        ) : undefined
      }
    >
      {step === 'phone' ? (
        <>
          <FormField label={words.phoneLabel} error={phoneError} required>
            <PhoneInput value={phone} onChange={onPhoneChange} defaultCountry="GB" />
          </FormField>
          <Button label={words.sendCode} type="submit" />
          <Separator />
          <Stack gap={3}>
            <ProviderButton provider="google" label={googleLabel} onClick={onGoogle} />
            <ProviderButton provider="microsoft" label={microsoftLabel} onClick={onMicrosoft} />
          </Stack>
        </>
      ) : step === 'code' ? (
        <>
          <FormField
            label={words.codeLabel}
            description={words.codeHint}
            error={codeError}
            required
          >
            <OTPInput length={6} value={code} onChange={onCodeChange} onComplete={onCodeComplete} />
          </FormField>
          <Button label={words.verify} type="submit" />
        </>
      ) : null}
    </AuthPage>
  )
}
