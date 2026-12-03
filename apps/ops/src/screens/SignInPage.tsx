import { useState } from 'react'

import { useThemeValues } from '@polymorph/react'
import { AuthPage, Badge, Button, ChoiceCard, Image, Text } from '@polymorph/react-ui'

import { dataUrl, nightSvg } from '../art/night'
import { PEOPLE, PRODUCT } from '../data/catalog'
import { useApp } from '../state/store'
import { SIGN_IN } from '../words'

const ACCOUNTS = PEOPLE.filter((person) => person.account)

/**
 * Sign in: one of three stand-in accounts. Nothing is sent anywhere. The route decides what the
 * person sees next, so signing in only changes the state.
 */
export function SignInPage() {
  const { dispatch, clock, nameOf } = useApp()
  const theme = useThemeValues()
  const [accountId, setAccountId] = useState(ACCOUNTS[0]?.id ?? '')
  const first = nameOf(accountId).split(' ')[0] ?? ''
  const picture = dataUrl(
    nightSvg({
      sky: theme.color('bg.subtle'),
      ground: theme.color('bg.raised'),
      line: theme.color('border.strong'),
      signal: theme.color('accent.bg'),
      moon: theme.color('text.secondary'),
    }),
  )

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={picture} alt={SIGN_IN.art} fit="cover" />}
      brand={
        <Badge variant="solid" tone="accent" icon="watch">
          {PRODUCT.name}
        </Badge>
      }
      title={SIGN_IN.title}
      description={SIGN_IN.description}
      onSubmit={() => dispatch({ type: 'signIn', accountId, at: clock.now() })}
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
        options={ACCOUNTS.map((person) => ({
          value: person.id,
          label: nameOf(person.id),
          description: person.title,
          icon: 'user',
        }))}
        value={accountId}
        onChange={setAccountId}
      />
      <Button type="submit" icon="signin" label={SIGN_IN.submit(first)} />
    </AuthPage>
  )
}
