import { useState } from 'react'

import {
  Alert,
  AuthPage,
  Button,
  Checkbox,
  Dialog,
  ErrorSummary,
  FormField,
  Image,
  Inline,
  Input,
  Link,
  ProviderButton,
  Separator,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { picture } from '../art/pictures'
import { planOf } from '../data/plans'
import type { PlanId, Stored } from '../data/types'
import { newAccount } from '../logic/accounts'
import { MIN_LENGTH, digest, strengthOf } from '../logic/password'
import { codeFrom, isEmail, makeId, normalEmail } from '../logic/validate'
import { Brand } from '../parts/Brand'
import { PasswordField } from '../parts/PasswordField'
import { navigate, paths, useParam } from '../router'
import { accountByEmail, useSitting, useStore } from '../state/store'
import { ENTRY } from '../words/entry'

interface Draft {
  name: string
  email: string
  terms: boolean
}

type Field = 'name' | 'email' | 'password' | 'terms'

const IDS: Record<Field, string> = {
  name: 'signup-name',
  email: 'signup-email',
  password: 'signup-password',
  terms: 'signup-terms',
}

const isPlan = (value: string | null): value is PlanId =>
  value === 'free' || value === 'solo' || value === 'studio'

/** What is wrong with a sign-up, by field, in the words the field shows. */
export function signUpFaults(
  draft: Draft,
  password: string,
  state: Stored,
): Partial<Record<Field, string>> {
  const words = ENTRY.signUp.fields
  const faults: Partial<Record<Field, string>> = {}
  if (draft.name.trim() === '') faults.name = words.name.missing
  if (draft.email.trim() === '') faults.email = words.email.missing
  else if (!isEmail(draft.email)) faults.email = words.email.invalid
  else if (accountByEmail(state, normalEmail(draft.email))?.verified === true)
    faults.email = words.email.taken
  if (password === '') faults.password = words.password.missing
  else if (password.length < MIN_LENGTH) faults.password = words.password.short
  else if (strengthOf(password).score < 2) faults.password = words.password.weak
  if (!draft.terms) faults.terms = words.terms.missing
  return faults
}

/** The stand-in provider's sign-in: a made-up person, with nobody contacted. */
export function ProviderSignIn() {
  const words = ENTRY.provider
  const { state, dispatch, now, pace } = useStore()
  const [open, setOpen] = useState(false)
  const [working, setWorking] = useState(false)
  const plan = useParam('plan')

  const go = () => {
    setWorking(true)
    window.setTimeout(() => {
      const held = accountByEmail(state, words.email)
      if (held === undefined) {
        dispatch({
          type: 'account/create',
          account: newAccount({
            id: 'acct-robin',
            name: words.name,
            email: words.email,
            secret: null,
            provider: 'google',
            verified: true,
            at: now(),
            wanted: isPlan(plan) ? plan : null,
          }),
          pending: null,
        })
        navigate(paths.setup, { replace: true })
      } else {
        dispatch({ type: 'session/start', accountId: held.id })
        navigate(held.setup.finished ? paths.dashboard : paths.setup, { replace: true })
      }
    }, pace.workMs)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title={words.dialog.title}
      description={words.dialog.description}
      trigger={<ProviderButton provider="google" label={words.google} />}
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label={words.dialog.cancel}
            onClick={() => setOpen(false)}
          />
          <Button label={words.dialog.as(words.name, words.email)} loading={working} onClick={go} />
        </>
      }
    />
  )
}

/**
 * Sign up: a name, an address and a password with a strength hint, or the stand-in provider. A
 * failed submit lists every fault. The name and the address are kept for the sitting. The
 * password is not, so it is never held anywhere but its field.
 */
export function SignUpPage() {
  const words = ENTRY.signUp
  const { state, dispatch, now, random, pace } = useStore()
  const planParam = useParam('plan')
  const plan = isPlan(planParam) && planParam !== 'free' ? planParam : null
  const [draft, setDraft] = useSitting<Draft>('signup:draft', { name: '', email: '', terms: false })
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [working, setWorking] = useState(false)
  const faults = submitted ? signUpFaults(draft, password, state) : {}
  const listed = (Object.keys(IDS) as Field[]).filter((field) => faults[field] !== undefined)
  const art = picture('paid-stack')

  const submit = () => {
    setSubmitted(true)
    if (Object.keys(signUpFaults(draft, password, state)).length > 0 || working) return
    setWorking(true)
    window.setTimeout(() => {
      const at = now()
      const id = makeId('acct', random(), at)
      dispatch({
        type: 'account/create',
        account: newAccount({
          id,
          name: draft.name.trim(),
          email: normalEmail(draft.email),
          secret: digest(password),
          provider: null,
          verified: false,
          at,
          wanted: plan,
        }),
        pending: { purpose: 'verify', accountId: id, code: codeFrom(random()), sentAt: at },
      })
      setDraft({ name: '', email: '', terms: false })
      navigate(paths.verify)
    }, pace.workMs)
  }

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={art.src} alt="" aspectRatio={1} fit="contain" />}
      brand={<Brand href={paths.home} />}
      title={words.title}
      description={words.description}
      onSubmit={submit}
      pending={working}
      cardFooter={
        <Inline gap={2} justify="center" wrap>
          <Text size="sm" tone="secondary">
            {words.have}
          </Text>
          <Link href={paths.signIn}>{words.signIn}</Link>
        </Inline>
      }
      footer={<Link href={paths.home}>{words.back}</Link>}
    >
      {plan === null ? null : <Alert tone="info">{words.plan(planOf(plan).name)}</Alert>}
      {listed.length === 0 ? null : (
        <ErrorSummary
          title={words.summary(listed.length)}
          errors={listed.map((field) => ({ label: faults[field] ?? '', fieldId: IDS[field] }))}
        />
      )}
      <FormField id={IDS.name} label={words.fields.name.label} required error={faults.name}>
        <Input
          name="name"
          autoComplete="name"
          value={draft.name}
          onChange={(value) => setDraft({ ...draft, name: value })}
        />
      </FormField>
      <FormField
        id={IDS.email}
        label={words.fields.email.label}
        description={words.fields.email.description}
        required
        error={faults.email}
      >
        <Input
          name="email"
          type="email"
          autoComplete="email"
          value={draft.email}
          onChange={(value) => setDraft({ ...draft, email: value })}
        />
      </FormField>
      <PasswordField
        id={IDS.password}
        label={words.fields.password.label}
        value={password}
        onChange={setPassword}
        error={faults.password}
      />
      <Stack gap={2}>
        <Checkbox
          id={IDS.terms}
          name="terms"
          label={words.fields.terms.label}
          invalid={faults.terms !== undefined}
          aria-describedby={faults.terms === undefined ? undefined : `${IDS.terms}-error`}
          checked={draft.terms}
          onCheckedChange={(checked) => setDraft({ ...draft, terms: checked === true })}
        />
        {faults.terms === undefined ? null : (
          <span id={`${IDS.terms}-error`}>
            <Text size="sm">{faults.terms}</Text>
          </span>
        )}
        <Inline gap={2} wrap>
          <Text size="sm" tone="secondary">
            {words.fields.terms.read}
          </Text>
          <Link href={paths.terms}>{words.fields.terms.terms}</Link>
          <Link href={paths.privacy}>{words.fields.terms.privacy}</Link>
        </Inline>
      </Stack>
      <Stack gap={3}>
        <Button type="submit" label={words.submit} loading={working} />
        <Separator label={ENTRY.or} />
        <ProviderSignIn />
      </Stack>
    </AuthPage>
  )
}
