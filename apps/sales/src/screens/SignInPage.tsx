import { useState } from 'react'

import { useThemeValues } from '@polymorph/react'
import { AuthPage, Badge, Button, ChoiceCard, Image, Text } from '@polymorph/react-ui'

import { climbSvg, dataUrl } from '../art/climb'
import { SIGN_IN_IDS } from '../data/catalog'
import { useApp } from '../state/store'
import { SHELL, SIGN_IN } from '../words'

/**
 * Sign in: one of three stand-in accounts. Nothing is sent anywhere. The route decides what the
 * person sees next, so signing in only changes the state.
 */
export function SignInPage() {
  const { state, dispatch } = useApp()
  const theme = useThemeValues()
  const people = SIGN_IN_IDS.map((id) => state.people.find((person) => person.id === id)).filter(
    (person) => person !== undefined,
  )
  const [accountId, setAccountId] = useState(people[0]?.id ?? '')
  const chosen = people.find((person) => person.id === accountId) ?? people[0]
  const picture = dataUrl(
    climbSvg({
      sky: theme.color('bg.subtle'),
      column: theme.color('accent.bg'),
      columnSoft: theme.color('accent.subtleActive'),
      line: theme.color('text.primary'),
      target: theme.color('text.muted'),
      mark: theme.color('accent.bg'),
      grid: theme.color('border.default'),
    }),
  )

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={picture} alt={SIGN_IN.art} fit="cover" />}
      brand={
        <Badge variant="solid" tone="accent" icon="ledger">
          {SHELL.brand}
        </Badge>
      }
      title={SIGN_IN.title}
      description={SIGN_IN.description}
      onSubmit={() => dispatch({ type: 'signIn', accountId })}
      footer={
        <Text size="sm" tone="secondary">
          {SIGN_IN.footer}
        </Text>
      }
    >
      <ChoiceCard
        mode="single"
        label={SIGN_IN.accounts}
        columns={1}
        options={people.map((person) => ({
          value: person.id,
          label: person.name,
          description: person.title,
          icon: 'user',
        }))}
        value={accountId}
        onChange={setAccountId}
      />
      <Button
        type="submit"
        icon="signin"
        label={SIGN_IN.submit(chosen?.name.split(' ')[0] ?? '')}
      />
    </AuthPage>
  )
}
