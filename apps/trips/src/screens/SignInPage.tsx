import { useState } from 'react'

import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { SignInView } from './emitted/SignInView'

const SIX_DIGITS = /^\d{6}$/

/**
 * Sign in: a phone number, then a six-digit code. Any six digits sign in, and each provider signs
 * in at once. Nothing is sent anywhere. The route decides what the person sees next, so signing
 * in only changes the state.
 */
export function SignInPage() {
  const { data, dispatch } = useApp()
  const words = data.words.signIn
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState<string>()
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string>()
  const [google = '', microsoft = ''] = words.providers

  const signIn = () => dispatch({ type: 'signIn' })

  return (
    <SignInView
      words={words}
      step={step}
      description={step === 'phone' ? data.product.tagline : EXTRA.signIn.sentTo(phone)}
      onSubmit={() => {
        if (step === 'code') {
          if (SIX_DIGITS.test(code)) signIn()
          else setCodeError(EXTRA.signIn.codeRequired)
        } else if (phone === '') setPhoneError(EXTRA.signIn.phoneRequired)
        else setStep('code')
      }}
      phone={phone}
      onPhoneChange={(value) => {
        setPhone(value)
        if (value !== '') setPhoneError(undefined)
      }}
      phoneError={phoneError}
      googleLabel={google}
      onGoogle={signIn}
      microsoftLabel={microsoft}
      onMicrosoft={signIn}
      code={code}
      onCodeChange={(value) => {
        setCode(value)
        setCodeError(undefined)
      }}
      onCodeComplete={signIn}
      codeError={codeError}
      backLabel={EXTRA.signIn.changeNumber}
      onBack={() => {
        setCode('')
        setCodeError(undefined)
        setStep('phone')
      }}
    />
  )
}
