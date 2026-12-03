import { Avatar, Badge, HoverCard, Inline, Link, Stack, Text } from '@polymorph/react-ui'

import type { Person } from '../data/types'
import { paths } from '../router'
import { personOf, useWiki } from '../state/store'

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
      <Inline gap={2} wrap>
        <Badge>{person.team}</Badge>
        <Badge variant="outline" icon="location">
          {person.place}
        </Badge>
      </Inline>
      <Text size="sm" tone="secondary">
        {person.bio}
      </Text>
    </Stack>
  )
}

export interface PersonLinkProps {
  id: string
  /** The words of the link. Absent, the person's name. */
  label?: string
}

/** A person's name as a link to their profile, with a preview of who they are on hover and focus. */
export function PersonLink({ id, label }: PersonLinkProps) {
  const { state } = useWiki()
  const person = personOf(state, id)
  return (
    <HoverCard content={<PersonCard person={person} />}>
      <Link href={paths.person(id)}>{label ?? person.name}</Link>
    </HoverCard>
  )
}
