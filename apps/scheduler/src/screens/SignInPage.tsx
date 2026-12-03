import { useState } from 'react'

import { Alert, AuthPage, Badge, Button, ChoiceCard, Image, Text } from '@polymorph/react-ui'

import { DESK_PICTURE } from '../art/pictures'
import { firstName } from '../format'
import { useApp } from '../state/store'
import { WORDS } from '../words'

/** The stand-in accounts, in the order the page draws them: one for each role. */
export const ACCOUNT_IDS = ['priya', 'tomas', 'helen'] as const

/**
 * Sign in: choose one of the stand-in accounts. Nothing is sent anywhere. The route decides what
 * the person sees next, so signing in only changes the state.
 */
export function SignInPage() {
  const { state, dispatch, clinic } = useApp()
  const words = WORDS.signIn
  const accounts = ACCOUNT_IDS.flatMap((id) => state.staff.filter((person) => person.id === id))
  const [chosen, setChosen] = useState<string>(accounts[0]?.id ?? '')
  const person = accounts.find((account) => account.id === chosen)

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={DESK_PICTURE} alt={words.pictureAlt} fit="cover" loading="eager" />}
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
      <Alert tone="info" title={words.demoTitle}>
        {words.demo}
      </Alert>
      <ChoiceCard
        label={words.accounts}
        mode="single"
        columns={1}
        options={accounts.map((account) => ({
          value: account.id,
          label: account.name,
          description: words.accountDetail(
            account.role === 'practitioner' ? account.title : WORDS.roles[account.role],
            account.clinicIds.length > 1
              ? WORDS.common.allClinics
              : (clinic(account.clinicIds[0] ?? null)?.name ?? WORDS.common.clinic),
          ),
        }))}
        value={chosen}
        onChange={(value) => setChosen(value)}
      />
      <Button
        type="submit"
        label={person === undefined ? words.submit : words.continueAs(firstName(person.name))}
      />
    </AuthPage>
  )
}
