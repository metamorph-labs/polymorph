import { useEffect, useState } from 'react'

import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { SignInCodeView } from './emitted/SignInCodeView'
import { SignInPhoneView } from './emitted/SignInPhoneView'

const SIX_DIGITS = /^\d{6}$/
const CODE_ID = 'sign-in-code'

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
  const [apple = '', google = ''] = words.providers

  const signIn = () => dispatch({ type: 'signIn' })

  // The step's own button leaves the page with the step, and focus with it. The code field takes
  // it, so the person types the code without finding the field first.
  useEffect(() => {
    if (step === 'code') document.getElementById(CODE_ID)?.focus()
  }, [step])

  if (step === 'phone') {
    return (
      <SignInPhoneView
        words={words}
        productName={data.product.name}
        tagline={data.product.tagline}
        phone={phone}
        onPhoneChange={(value) => {
          setPhone(value)
          if (value !== '') setPhoneError(undefined)
        }}
        phoneError={phoneError}
        onSendCode={() => {
          if (phone === '') setPhoneError(EXTRA.signIn.phoneRequired)
          else setStep('code')
        }}
        appleLabel={apple}
        onApple={signIn}
        googleLabel={google}
        onGoogle={signIn}
      />
    )
  }

  return (
    <SignInCodeView
      words={words}
      productName={data.product.name}
      sentTo={EXTRA.signIn.sentTo(phone)}
      codeId={CODE_ID}
      code={code}
      onCodeChange={(value) => {
        setCode(value)
        setCodeError(undefined)
      }}
      onCodeComplete={signIn}
      codeError={codeError}
      onVerify={() => {
        if (SIX_DIGITS.test(code)) signIn()
        else setCodeError(EXTRA.signIn.codeRequired)
      }}
      backLabel={EXTRA.signIn.changeNumber}
      onBack={() => {
        setCode('')
        setCodeError(undefined)
        setStep('phone')
      }}
    />
  )
}
