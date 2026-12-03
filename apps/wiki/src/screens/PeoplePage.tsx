import { useState } from 'react'

import {
  Avatar,
  Badge,
  Card,
  Grid,
  Inline,
  ListPage,
  SearchInput,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { LOCALE } from '../format'
import { contributors } from '../logic/search'
import { isLive } from '../logic/tree'
import { paths } from '../router'
import { useWiki } from '../state/store'
import { PEOPLE } from '../words'

/** Everyone at the company, found by name, role or team, each with how much they have written. */
export function PeoplePage() {
  const { state } = useWiki()
  const [text, setText] = useState('')
  const [team, setTeam] = useState<string | null>(null)
  const teams = [...new Set(state.people.map((person) => person.team))].sort()
  const wanted = text.trim().toLowerCase()
  const live = state.pages.filter(isLive)
  const people = state.people
    .filter((person) => team === null || person.team === team)
    .filter(
      (person) =>
        wanted === '' ||
        [person.name, person.role, person.team].some((held) => held.toLowerCase().includes(wanted)),
    )
    .sort((a, b) => a.name.localeCompare(b.name, LOCALE))

  return (
    <ListPage
      title={PEOPLE.title}
      description={PEOPLE.description}
      body="bare"
      filters={
        <Inline gap={2} wrap align="center">
          <SearchInput
            aria-label={PEOPLE.search}
            placeholder={PEOPLE.searchPlaceholder}
            size="sm"
            value={text}
            onChange={setText}
          />
          <Select
            aria-label={PEOPLE.team}
            size="sm"
            placeholder={PEOPLE.anyTeam}
            emptyOption={PEOPLE.anyTeam}
            value={team}
            options={teams.map((held) => ({ value: held, label: held }))}
            onChange={setTeam}
          />
        </Inline>
      }
      empty={people.length === 0}
      emptyState={{ icon: 'team', ...PEOPLE.empty }}
    >
      <Grid columns={3} gap={4}>
        {people.map((person) => {
          const wrote = live.filter((page) => contributors(page).includes(person.id)).length
          return (
            <Card key={person.id} href={paths.person(person.id)} label={PEOPLE.open(person.name)}>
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
                  {PEOPLE.wrote(wrote)}
                </Text>
              </Stack>
            </Card>
          )
        })}
      </Grid>
    </ListPage>
  )
}
