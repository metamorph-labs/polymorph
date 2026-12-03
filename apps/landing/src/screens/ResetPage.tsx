import { useState } from 'react'

import {
  Alert,
  AuthPage,
  Button,
  CopyButton,
  FormField,
  Input,
  Link,
  OTPInput,
  toast,
} from '@polymorph/react-ui'

import { MIN_LENGTH, digest, strengthOf } from '../logic/password'
import { codeFrom, normalEmail, spaced } from '../logic/validate'
import { Brand } from '../parts/Brand'
import { PasswordField } from '../parts/PasswordField'
import { navigate, paths } from '../router'
import { accountByEmail, useStore } from '../state/store'
import { ENTRY } from '../words/entry'

/**
 * A forgotten password, in two steps: the address, then the code with a new password. The demo
 * holds its accounts in the browser, so it says when an address has none.
 */
export function ResetPage() {
  const words = ENTRY.reset
  const { state, dispatch, now, random } = useStore()
  const pending = state.pending?.purpose === 'reset' ? state.pending : null
  const account = state.accounts.find((held) => held.id === pending?.accountId)
  const [email, setEmail] = useState('')
  const [emailFault, setEmailFault] = useState<string | undefined>(undefined)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)

  if (pending === null || account === undefined) {
    const send = () => {
      if (email.trim() === '') {
        setEmailFault(words.email.missing)
        return
      }
      const found = accountByEmail(state, normalEmail(email))
      if (found === undefined) {
        setEmailFault(words.email.unknown)
        return
      }
      if (found.secret === null) {
        setEmailFault(words.providerOnly)
        return
      }
      dispatch({
        type: 'pending/set',
        pending: {
          purpose: 'reset',
          accountId: found.id,
          code: codeFrom(random()),
          sentAt: now(),
        },
      })
    }
    return (
      <AuthPage
        brand={<Brand href={paths.home} />}
        title={words.title}
        description={words.description}
        transitionKey="reset-address"
        onSubmit={send}
        footer={<Link href={paths.signIn}>{words.back}</Link>}
      >
        <FormField id="reset-email" label={words.email.label} required error={emailFault}>
          <Input
            name="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(value) => {
              setEmail(value)
              setEmailFault(undefined)
            }}
          />
        </FormField>
        <Button type="submit" label={words.send} />
      </AuthPage>
    )
  }

  const codeFault = submitted && code !== pending.code ? ENTRY.verify.wrong : undefined
  const passwordFault = !submitted
    ? undefined
    : password === ''
      ? ENTRY.signUp.fields.password.missing
      : password.length < MIN_LENGTH
        ? ENTRY.signUp.fields.password.short
        : strengthOf(password).score < 2
          ? ENTRY.signUp.fields.password.weak
          : undefined

  const change = () => {
    setSubmitted(true)
    if (code !== pending.code) return
    if (password.length < MIN_LENGTH || strengthOf(password).score < 2) return
    dispatch({ type: 'account/secret', accountId: account.id, secret: digest(password) })
    dispatch({ type: 'session/start', accountId: account.id })
    toast.success(words.done, { durationMs: 4000 })
    navigate(paths.dashboard, { replace: true })
  }

  return (
    <AuthPage
      brand={<Brand href={paths.home} />}
      title={words.step2.title}
      description={words.step2.description(account.email)}
      transitionKey="reset-code"
      onSubmit={change}
      backAction={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon="back"
          label={ENTRY.verify.change}
          onClick={() => dispatch({ type: 'pending/set', pending: null })}
        />
      }
      footer={<Link href={paths.signIn}>{words.back}</Link>}
    >
      <Alert
        tone="info"
        title={ENTRY.verify.demo.title}
        action={
          <CopyButton
            size="sm"
            value={pending.code}
            label={ENTRY.verify.demo.copy}
            copiedLabel={ENTRY.verify.demo.copied}
          />
        }
      >
        {ENTRY.verify.demo.body(spaced(pending.code))}
      </Alert>
      <FormField id="reset-code" label={ENTRY.verify.code} required error={codeFault}>
        <OTPInput name="code" length={6} value={code} onChange={setCode} />
      </FormField>
      <PasswordField
        id="reset-password"
        label={words.newPassword}
        value={password}
        onChange={setPassword}
        error={passwordFault}
      />
      <Button type="submit" label={words.submit} />
    </AuthPage>
  )
}
