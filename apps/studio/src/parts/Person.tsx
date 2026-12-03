import { Avatar, Badge, HoverCard, Inline, Link, Stack, Text } from '@polymorph/react-ui'

import type { Person } from '../data/types'
import { paths } from '../router'
import { personOf, useStudio } from '../state/store'
import { SHELL } from '../words'

/** What a person's preview holds: who they are, what they do and a line about them. */
export function PersonCard({ person }: { person: Person }) {
  return (
    <Stack gap={3}>
      <Inline gap={3} align="center">
        <Avatar name={person.name} size="lg" />
        <Stack gap={0}>
          <Text>{person.name}</Text>
          <Text size="sm" tone="secondary">
            {person.role}
          </Text>
        </Stack>
      </Inline>
      {person.role === '' ? null : (
        <Inline gap={2}>
          <Badge icon="team">{SHELL.team}</Badge>
        </Inline>
      )}
      <Text size="sm" tone="secondary">
        {person.bio}
      </Text>
    </Stack>
  )
}

export interface PersonLinkProps {
  id: string
  /** Draws the person's avatar before their name. */
  avatar?: boolean
}

/** A person's name as a link to the team, with a preview of who they are on hover and focus. */
export function PersonLink({ id, avatar = false }: PersonLinkProps) {
  const { state } = useStudio()
  const person = personOf(state, id)
  const link = (
    <HoverCard content={<PersonCard person={person} />}>
      <Link href={paths.settings('team')}>{person.name}</Link>
    </HoverCard>
  )
  if (!avatar) return link
  return (
    <Inline gap={2} align="center">
      <Avatar name={person.name} size="sm" />
      {link}
    </Inline>
  )
}
