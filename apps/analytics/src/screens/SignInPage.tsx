import { useState } from 'react'

import { useThemeValues } from '@polymorph/react'
import { AuthPage, Badge, Button, ChoiceCard, Image, Text } from '@polymorph/react-ui'

import { dataUrl, tideSvg } from '../art/tide'
import { PEOPLE } from '../data/catalog'
import { useApp } from '../state/store'
import { SHELL, SIGN_IN } from '../words'

/**
 * Sign in: one of three stand-in accounts. Nothing is sent anywhere. The route decides what the
 * person sees next, so signing in only changes the state.
 */
export function SignInPage() {
  const { dispatch } = useApp()
  const theme = useThemeValues()
  const [accountId, setAccountId] = useState(PEOPLE[0]?.id ?? '')
  const person = PEOPLE.find((candidate) => candidate.id === accountId) ?? PEOPLE[0]
  const picture = dataUrl(
    tideSvg({
      sky: theme.color('bg.subtle'),
      deep: theme.color('accent.bg'),
      mid: theme.color('accent.subtleActive'),
      shallow: theme.color('accent.subtle'),
      line: theme.color('text.primary'),
      mark: theme.color('accent.bg'),
      grid: theme.color('border.default'),
    }),
  )

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={picture} alt={SIGN_IN.art} fit="cover" />}
      brand={
        <Badge variant="solid" tone="accent" icon="watch">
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
        options={PEOPLE.map((candidate) => ({
          value: candidate.id,
          label: candidate.name,
          description: candidate.title,
          icon: 'user',
        }))}
        value={accountId}
        onChange={setAccountId}
      />
      <Button
        type="submit"
        icon="signin"
        label={SIGN_IN.submit(person?.name.split(' ')[0] ?? '')}
      />
    </AuthPage>
  )
}
