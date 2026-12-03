import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Checkbox,
  CopyButton,
  DescriptionList,
  ErrorSummary,
  FormField,
  FormPage,
  Inline,
  Input,
  Link,
  Select,
  Stack,
  Text,
  Textarea,
} from '@polymorph/react-ui'

import type { ContactMessage } from '../data/types'
import { isEmail, makeId } from '../logic/validate'
import { navigate, paths } from '../router'
import { sessionOf, useSitting, useStore } from '../state/store'
import { CONTACT } from '../words/pages'

interface Draft {
  name: string
  email: string
  topic: string | null
  message: string
  copy: boolean
  consent: boolean
}

type Field = 'name' | 'email' | 'topic' | 'message' | 'consent'

const MAX = 1000
const MIN = 20

const IDS: Record<Field, string> = {
  name: 'contact-name',
  email: 'contact-email',
  topic: 'contact-topic',
  message: 'contact-message',
  consent: 'contact-consent',
}

/** What is wrong with a draft, by field, in the words the field shows. */
export function contactFaults(draft: Draft): Partial<Record<Field, string>> {
  const words = CONTACT.fields
  const faults: Partial<Record<Field, string>> = {}
  if (draft.name.trim() === '') faults.name = words.name.missing
  if (draft.email.trim() === '') faults.email = words.email.missing
  else if (!isEmail(draft.email)) faults.email = words.email.invalid
  if (draft.topic === null) faults.topic = words.topic.missing
  if (draft.message.trim() === '') faults.message = words.message.missing
  else if (draft.message.trim().length < MIN) faults.message = words.message.short
  if (!draft.consent) faults.consent = words.consent.missing
  return faults
}

/**
 * The contact form. A failed submit lists every fault above the form, each a link to its field.
 * The draft is kept for the sitting, so a visit to another page does not lose it. Nothing is
 * sent: the message is kept in the browser and the page says so.
 */
export function ContactPage() {
  const words = CONTACT
  const { state, dispatch, now, random, pace } = useStore()
  const account = sessionOf(state)
  const [draft, setDraft] = useSitting<Draft>('contact:draft', {
    name: account?.name ?? '',
    email: account?.email ?? '',
    topic: null,
    message: '',
    copy: true,
    consent: false,
  })
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<ContactMessage | null>(null)
  const faults = submitted ? contactFaults(draft) : {}
  const listed = (Object.keys(IDS) as Field[]).filter((field) => faults[field] !== undefined)
  const change = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch })

  const submit = () => {
    setSubmitted(true)
    if (Object.keys(contactFaults(draft)).length > 0 || sending) return
    setSending(true)
    window.setTimeout(() => {
      const at = now()
      const message: ContactMessage = {
        id: makeId('FN', random(), at).toUpperCase(),
        at,
        name: draft.name.trim(),
        email: draft.email.trim(),
        topic: draft.topic ?? 'other',
        message: draft.message.trim(),
      }
      dispatch({ type: 'site/message', message })
      setSent(message)
      setSending(false)
      setSubmitted(false)
      setDraft({ ...draft, topic: null, message: '', consent: false })
    }, pace.workMs)
  }

  if (sent !== null) {
    return (
      <FormPage
        title={words.sent.title}
        description={words.sent.body(sent.email)}
        backLabel={words.back}
        onBack={() => navigate(paths.help())}
        actions={
          <>
            <Link variant="button" buttonVariant="solid" href={paths.help()}>
              {words.sent.help}
            </Link>
            <Button
              variant="outline"
              tone="neutral"
              label={words.sent.again}
              onClick={() => setSent(null)}
            />
          </>
        }
      >
        <Card>
          <Stack gap={4}>
            <DescriptionList
              items={[
                { term: words.sent.reference, detail: sent.id },
                {
                  term: words.fields.topic.label,
                  detail:
                    words.fields.topic.options.find((option) => option.value === sent.topic)
                      ?.label ?? sent.topic,
                },
                { term: words.fields.message.label, detail: sent.message },
              ]}
            />
            <Inline>
              <CopyButton value={sent.id} label={words.sent.copy} copiedLabel={words.sent.copied} />
            </Inline>
          </Stack>
        </Card>
      </FormPage>
    )
  }

  return (
    <FormPage
      title={words.title}
      description={words.description}
      backLabel={words.back}
      onBack={() => navigate(paths.help())}
      onSubmit={submit}
      actions={
        <>
          <Button type="submit" label={words.send} loading={sending} />
          <Link variant="button" buttonVariant="ghost" tone="neutral" href={paths.help()}>
            {words.cancel}
          </Link>
        </>
      }
    >
      <Stack gap={5}>
        {listed.length === 0 ? null : (
          <ErrorSummary
            title={words.summary(listed.length)}
            errors={listed.map((field) => ({ label: faults[field] ?? '', fieldId: IDS[field] }))}
          />
        )}
        {sending ? <Alert tone="info" title={words.sending} /> : null}
        <Card>
          <Stack gap={5}>
            <FormField id={IDS.name} label={words.fields.name.label} required error={faults.name}>
              <Input
                name="name"
                autoComplete="name"
                value={draft.name}
                onChange={(value) => change({ name: value })}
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
                onChange={(value) => change({ email: value })}
              />
            </FormField>
            <FormField
              id={IDS.topic}
              label={words.fields.topic.label}
              required
              error={faults.topic}
            >
              <Select
                name="topic"
                placeholder={words.fields.topic.placeholder}
                options={words.fields.topic.options}
                value={draft.topic}
                onChange={(value) => change({ topic: value })}
              />
            </FormField>
            <FormField
              id={IDS.message}
              label={words.fields.message.label}
              description={`${words.fields.message.description} ${words.fields.message.count(draft.message.length, MAX)}.`}
              required
              error={faults.message}
            >
              <Textarea
                name="message"
                rows={6}
                maxLength={MAX}
                value={draft.message}
                onChange={(value) => change({ message: value })}
              />
            </FormField>
            <Checkbox
              name="copy"
              label={words.fields.copy}
              checked={draft.copy}
              onCheckedChange={(checked) => change({ copy: checked === true })}
            />
            <Stack gap={2}>
              <Checkbox
                id={IDS.consent}
                name="consent"
                label={words.fields.consent.label}
                invalid={faults.consent !== undefined}
                checked={draft.consent}
                onCheckedChange={(checked) => change({ consent: checked === true })}
              />
              {faults.consent === undefined ? null : (
                <Text size="sm" tone="secondary">
                  {faults.consent}
                </Text>
              )}
            </Stack>
          </Stack>
        </Card>
      </Stack>
    </FormPage>
  )
}
