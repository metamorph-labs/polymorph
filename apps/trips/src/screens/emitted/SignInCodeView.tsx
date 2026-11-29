/**
 * Sign in, second step: the six-digit code. Any six digits sign in.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import { AuthPage, Badge, Button, FormField, OTPInput } from '@polymorph/react-ui'
import type { Words } from '../../data/types'

export interface SignInCodeViewProps {
  /** The screen's words, from the data file. */
  words: Words['signIn']
  productName: string
  /** Where the code went, already written as a sentence. */
  sentTo: string
  /** The code field's id. The container focuses it when the step opens. */
  codeId: string
  code: string
  onCodeChange: (value: string) => void
  /** Called when the sixth digit arrives. */
  onCodeComplete: (code: string) => void
  /** Set after a refused verify. */
  codeError: string | undefined
  onVerify: () => void
  backLabel: string
  onBack: () => void
}

export function SignInCodeView({
  words,
  productName,
  sentTo,
  codeId,
  code,
  onCodeChange,
  onCodeComplete,
  codeError,
  onVerify,
  backLabel,
  onBack,
}: SignInCodeViewProps) {
  return (
    <AuthPage
      title={words.title}
      description={sentTo}
      brand={
        <Badge variant="solid" tone="accent">
          {productName}
        </Badge>
      }
      transitionKey="code"
      backAction={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon="back"
          label={backLabel}
          onClick={onBack}
          iconOnly
        />
      }
    >
      <FormField
        id={codeId}
        label={words.codeLabel}
        description={words.codeHint}
        error={codeError}
        required
      >
        <OTPInput length={6} value={code} onChange={onCodeChange} onComplete={onCodeComplete} />
      </FormField>
      <Button label={words.verify} onClick={onVerify} />
    </AuthPage>
  )
}
