import { useState } from 'react'

import { AuthPage, Badge, Button, ChoiceCard, Stack, Text } from '@polymorph/react-ui'

import { PERSONAS } from '../data/seed'
import { useMail } from '../state/store'
import { SHELL } from '../words'

/**
 * Sign in. There is no password, because nothing here is a real account: the person chooses
 * which stand-in mailbox to open. The route decides what they see next.
 */
export function SignInPage() {
  const { signIn } = useMail()
  const [first] = PERSONAS
  const [persona, setPersona] = useState(first?.id ?? '')
  const words = SHELL.signIn

  return (
    <AuthPage
      brand={
        <Badge variant="solid" tone="accent">
          {SHELL.product}
        </Badge>
      }
      title={words.title}
      description={words.description}
      onSubmit={() => signIn(persona)}
      footer={
        <Text size="sm" tone="secondary">
          {words.footer}
        </Text>
      }
    >
      <Stack gap={5}>
        <ChoiceCard
          mode="single"
          label={words.choose}
          columns={1}
          value={persona}
          onChange={setPersona}
          options={PERSONAS.map((held, index) => ({
            value: held.id,
            label: `${held.name} · ${held.accounts.work.email}`,
            description: index === 0 ? words.full(held.role) : words.empty(held.role),
            icon: 'user',
          }))}
        />
        <Button type="submit" label={words.continue} icon="signin" />
      </Stack>
    </AuthPage>
  )
}
