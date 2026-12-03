import { useState } from 'react'

import { Alert, AuthPage, Badge, Button, ChoiceCard, Image, Stack, Text } from '@polymorph/react-ui'

import understory from '../art/understory.svg?url'
import { navigate, paths } from '../router'
import { useApp } from '../state/store'
import { SHELL } from '../words'

/**
 * Sign in. There is no password, because nothing here is a real account: the person chooses which
 * stand-in colleague to be. The page says before anything else that the assistant is scripted.
 */
export function SignInPage() {
  const { state, dispatch } = useApp()
  const words = SHELL.signIn
  const [personId, setPersonId] = useState<string>(state.people[0]?.id ?? '')

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={understory} alt={words.artAlt} aspectRatio={4 / 3} fit="contain" />}
      brand={
        <Badge variant="solid" tone="accent">
          {SHELL.product}
        </Badge>
      }
      title={words.title}
      description={words.description}
      onSubmit={() => {
        dispatch({ type: 'signIn', personId })
        if (window.location.pathname === paths.signIn) navigate(paths.projects, { replace: true })
      }}
      footer={
        <Text size="sm" tone="secondary">
          {words.footer}
        </Text>
      }
    >
      <Stack gap={5}>
        <Alert tone="info" title={words.scriptedTitle}>
          {words.scripted}
        </Alert>
        <ChoiceCard
          mode="single"
          label={words.choose}
          columns={1}
          value={personId}
          onChange={setPersonId}
          options={state.people.map((person) => ({
            value: person.id,
            label: person.name,
            description: `${person.role}. ${words.about[person.id] ?? ''}`,
            icon: 'user' as const,
          }))}
        />
        <Button type="submit" label={words.continue} icon="signin" />
      </Stack>
    </AuthPage>
  )
}
