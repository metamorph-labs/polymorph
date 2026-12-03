import { useEffect, useState } from 'react'

import {
  Alert,
  AuthPage,
  Button,
  CopyButton,
  FormField,
  OTPInput,
  Stack,
  toast,
} from '@polymorph/react-ui'

import { codeFrom, spaced } from '../logic/validate'
import { Brand } from '../parts/Brand'
import { navigate, paths } from '../router'
import { useStore } from '../state/store'
import { ENTRY } from '../words/entry'

/**
 * The step after sign-up: the six digits sent to the address. Nothing is sent in the demo, so the
 * page shows the code. A wrong code marks the field, and a new code replaces the old one.
 */
export function VerifyPage() {
  const words = ENTRY.verify
  const { state, dispatch, now, random } = useStore()
  const pending = state.pending?.purpose === 'verify' ? state.pending : null
  const account = state.accounts.find((held) => held.id === pending?.accountId)
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState(false)
  const missing = pending === null || account === undefined

  useEffect(() => {
    if (missing) navigate(paths.signUp(), { replace: true })
  }, [missing])
  if (missing) return null

  const check = (typed: string) => {
    if (typed !== pending.code) {
      setWrong(true)
      return
    }
    dispatch({ type: 'account/verify', accountId: account.id })
    navigate(paths.setup, { replace: true })
  }

  const resend = () => {
    dispatch({
      type: 'pending/set',
      pending: { ...pending, code: codeFrom(random()), sentAt: now() },
    })
    setCode('')
    setWrong(false)
    toast.success(words.resent, { durationMs: 4000 })
  }

  return (
    <AuthPage
      brand={<Brand href={paths.home} />}
      title={words.title}
      description={words.description(account.email)}
      transitionKey="verify"
      onSubmit={() => check(code)}
      backAction={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon="back"
          label={words.change}
          onClick={() => {
            dispatch({ type: 'pending/set', pending: null })
            navigate(paths.signUp())
          }}
        />
      }
    >
      <Alert
        tone="info"
        title={words.demo.title}
        action={
          <CopyButton
            size="sm"
            value={pending.code}
            label={words.demo.copy}
            copiedLabel={words.demo.copied}
          />
        }
      >
        {words.demo.body(spaced(pending.code))}
      </Alert>
      <FormField
        id="verify-code"
        label={words.code}
        required
        error={wrong ? words.wrong : undefined}
      >
        <OTPInput
          name="code"
          length={6}
          value={code}
          onChange={(value) => {
            setCode(value)
            setWrong(false)
          }}
          onComplete={check}
        />
      </FormField>
      <Stack gap={3}>
        <Button type="submit" label={words.submit} disabled={code.length < 6} />
        <Button variant="outline" tone="neutral" label={words.resend} onClick={resend} />
      </Stack>
    </AuthPage>
  )
}
