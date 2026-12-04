import { useState } from 'react'

import { AuthPage, Badge, Button, ChoiceCard, Image, Stack, Text } from '@polymorph/react-ui'

import pages from '../art/pages.svg?url'
import { ACCOUNT_IDS } from '../data/cast'
import { matchRoute, navigate, paths } from '../router'
import { personOf, useWiki } from '../state/store'
import { SHELL } from '../words'

/**
 * Sign in. There is no password, because nothing here is a real account: the person chooses which
 * stand-in colleague to be. The route decides what they see next.
 */
export function SignInPage() {
  const { state, dispatch } = useWiki()
  const [personId, setPersonId] = useState<string>(ACCOUNT_IDS[0])
  const words = SHELL.signIn
  const about = [words.full, words.lead, words.fresh]

  return (
    <AuthPage
      layout="illustrated"
      illustration={<Image src={pages} alt={words.artAlt} aspectRatio={4 / 3} fit="contain" />}
      brand={
        <Badge variant="solid" tone="accent">
          {SHELL.product}
        </Badge>
      }
      title={words.title}
      description={words.description}
      onSubmit={() => {
        // The front door opens on the page the person chose in Settings. Any other address is kept.
        const start = state.accounts.find((account) => account.personId === personId)?.preferences
        const asked = matchRoute(window.location.pathname).name
        const front = asked === 'home' || asked === 'signIn'
        dispatch({ type: 'signIn', personId })
        if (!front) return
        navigate(
          start?.startPage === 'activity'
            ? paths.activity
            : start?.startPage === 'space'
              ? paths.space(start.homeSpace)
              : paths.home,
          { replace: true },
        )
      }}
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
          options={ACCOUNT_IDS.map((id, index) => {
            const person = personOf(state, id)
            return {
              value: id,
              label: person.name,
              description: (about[index] ?? words.full)(person.role),
              icon: 'user' as const,
            }
          })}
        />
        <Button type="submit" label={words.continue} icon="signin" />
      </Stack>
    </AuthPage>
  )
}
