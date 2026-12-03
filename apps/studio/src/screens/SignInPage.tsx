import { useState } from 'react'

import { AuthPage, Badge, Button, ChoiceCard, Image, Stack, Text } from '@polymorph/react-ui'

import { artUrl } from '../art/pictures'
import { useStudio } from '../state/store'
import { SHELL } from '../words'

/**
 * Sign in. There is no password, because nothing here is a real account: the person chooses which
 * of the team to be. The address stays as it is, so signing in lands on the page that was asked
 * for.
 */
export function SignInPage() {
  const { state, dispatch } = useStudio()
  const [personId, setPersonId] = useState(state.people[0]?.id ?? '')
  const words = SHELL.signIn

  return (
    <AuthPage
      layout="illustrated"
      illustration={
        <Image
          src={artUrl('lighthouse-gull-point')}
          alt={words.artAlt}
          aspectRatio={3 / 2}
          loading="eager"
        />
      }
      brand={
        <Badge variant="solid" tone="accent">
          {SHELL.product}
        </Badge>
      }
      title={words.title}
      description={words.description}
      onSubmit={() => dispatch({ type: 'signIn', personId })}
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
          value={personId}
          onChange={setPersonId}
          options={state.people.map((person) => ({
            value: person.id,
            label: person.name,
            description: words.about[person.id] ?? person.role,
            icon: 'user' as const,
          }))}
        />
        <Button type="submit" label={words.continue} icon="signin" />
      </Stack>
    </AuthPage>
  )
}
