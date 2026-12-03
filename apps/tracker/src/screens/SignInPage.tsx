import { useState } from 'react'

import { AuthPage, Badge, Button, ChoiceCard, Image, Text } from '@polymorph/react-ui'

import { CAIRN_PICTURE } from '../art/pictures'
import { firstName } from '../format'
import { useApp } from '../state/store'
import { WORDS } from '../words'

/**
 * Sign in: choose one of the stand-in accounts. Nothing is sent anywhere. The route decides what
 * the person sees next, so signing in only changes the state.
 */
export function SignInPage() {
  const { data, state, dispatch } = useApp()
  const words = WORDS.signIn
  const accounts = data.accountIds.flatMap((id) =>
    state.people.filter((person) => person.id === id),
  )
  const [chosen, setChosen] = useState(accounts[0]?.id ?? '')
  const person = accounts.find((account) => account.id === chosen)

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={CAIRN_PICTURE} alt="" fit="cover" loading="eager" />}
      brand={
        <Badge variant="solid" tone="accent">
          {WORDS.product.name}
        </Badge>
      }
      title={words.title}
      description={words.description}
      onSubmit={() => {
        if (person !== undefined) dispatch({ type: 'signIn', accountId: person.id })
      }}
      footer={
        <Text size="sm" tone="secondary">
          {words.footer}
        </Text>
      }
    >
      <ChoiceCard
        label={words.accounts}
        mode="single"
        columns={1}
        options={accounts.map((account) => ({
          value: account.id,
          label: account.name,
          description: `${account.role} · ${account.team}`,
        }))}
        value={chosen}
        onChange={(value) => setChosen(typeof value === 'string' ? value : chosen)}
      />
      <Button
        type="submit"
        label={person === undefined ? words.submit : words.continueAs(firstName(person.name))}
      />
    </AuthPage>
  )
}
