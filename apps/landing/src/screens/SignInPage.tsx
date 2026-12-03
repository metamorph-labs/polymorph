import { useState } from 'react'

import {
  Alert,
  AuthPage,
  Button,
  ConfirmDialog,
  FormField,
  Inline,
  Input,
  Link,
  PasswordInput,
  Separator,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import { DEMO_ID } from '../data/seed'
import type { Account } from '../data/types'
import { digest } from '../logic/password'
import { codeFrom, normalEmail } from '../logic/validate'
import { Brand } from '../parts/Brand'
import { navigate, paths } from '../router'
import { accountByEmail, useSitting, useStore } from '../state/store'
import { ENTRY } from '../words/entry'
import { ProviderSignIn } from './SignUpPage'

type Fault = 'wrong' | 'providerOnly' | null

/**
 * Sign in. A wrong address and a wrong password get the same answer, so the page does not say
 * which addresses have accounts. The demo's lived-in account is one press away, and so is
 * putting the demo back to how it started.
 */
export function SignInPage() {
  const words = ENTRY.signIn
  const { state, dispatch, now, random, pace, reset } = useStore()
  const [email, setEmail] = useSitting<string>('signin:email', '')
  const [next] = useSitting<string | null>('entry:next', null)
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [fault, setFault] = useState<Fault>(null)
  const [working, setWorking] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)

  const enter = (account: Account) => {
    dispatch({ type: 'session/start', accountId: account.id })
    toast.success(words.welcome(account.name), { durationMs: 3000 })
    navigate(next ?? paths.dashboard, { replace: true })
  }

  const submit = () => {
    setSubmitted(true)
    setFault(null)
    if (email.trim() === '' || password === '' || working) return
    setWorking(true)
    window.setTimeout(() => {
      setWorking(false)
      const account = accountByEmail(state, normalEmail(email))
      if (account !== undefined && account.secret === null) {
        setFault('providerOnly')
        return
      }
      if (account === undefined || account.secret !== digest(password)) {
        setFault('wrong')
        return
      }
      if (!account.verified) {
        dispatch({
          type: 'pending/set',
          pending: {
            purpose: 'verify',
            accountId: account.id,
            code: codeFrom(random()),
            sentAt: now(),
          },
        })
        navigate(paths.verify)
        return
      }
      enter(account)
    }, pace.workMs / 2)
  }

  const demo = state.accounts.find((account) => account.id === DEMO_ID)

  return (
    <AuthPage
      brand={<Brand href={paths.home} />}
      title={words.title}
      description={words.description}
      onSubmit={submit}
      pending={working}
      cardFooter={
        <Inline gap={2} justify="center" wrap>
          <Text size="sm" tone="secondary">
            {words.none}
          </Text>
          <Link href={paths.signUp()}>{words.signUp}</Link>
        </Inline>
      }
      footer={
        <Inline gap={4} justify="center" wrap>
          <Link href={paths.home}>{words.back}</Link>
          <ConfirmDialog
            open={resetOpen}
            onOpenChange={setResetOpen}
            tone="danger"
            title={words.reset.title}
            description={words.reset.description}
            confirmLabel={words.reset.confirm}
            onConfirm={() => {
              reset()
              setEmail('')
              setPassword('')
              setFault(null)
              setSubmitted(false)
              toast.success(words.reset.done, { durationMs: 4000 })
            }}
            trigger={
              <Button variant="ghost" tone="neutral" size="sm" label={words.reset.trigger} />
            }
          />
        </Inline>
      }
    >
      {fault === null ? null : (
        <Alert tone="danger" title={words[fault].title}>
          {words[fault].body}
        </Alert>
      )}
      <FormField
        id="signin-email"
        label={words.fields.email.label}
        required
        error={submitted && email.trim() === '' ? words.fields.email.missing : undefined}
      >
        <Input
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={setEmail}
        />
      </FormField>
      <FormField
        id="signin-password"
        label={words.fields.password.label}
        labelEnd={<Link href={paths.reset}>{words.fields.password.forgot}</Link>}
        required
        error={submitted && password === '' ? words.fields.password.missing : undefined}
      >
        <PasswordInput
          name="password"
          autoComplete="current-password"
          toggleLabel={ENTRY.password.show}
          value={password}
          onChange={setPassword}
        />
      </FormField>
      <Stack gap={3}>
        <Button type="submit" label={words.submit} loading={working} />
        <Separator label={ENTRY.or} />
        <ProviderSignIn />
      </Stack>
      {demo === undefined ? null : (
        <Alert
          tone="info"
          title={words.demo.title}
          action={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.demo.action}
              onClick={() => enter(demo)}
            />
          }
        >
          {words.demo.body}
        </Alert>
      )}
    </AuthPage>
  )
}
