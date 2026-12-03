import { useState } from 'react'

import {
  AvatarButton,
  Badge,
  Button,
  Card,
  DescriptionList,
  Drawer,
  Grid,
  Heading,
  Inline,
  List,
  ListPage,
  Meter,
  SegmentedControl,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { PRIORITIES, type Person } from '../data/types'
import { firstName } from '../format'
import { isOpen } from '../logic/issues'
import { workload, type Load } from '../logic/stats'
import { navigate, paths } from '../router'
import { showIssues, StatusBadge } from '../shell/parts'
import { useApp } from '../state/store'
import { WORDS } from '../words'

const TEAMS = ['Mobile', 'Platform', 'Web', 'Design'] as const
/** The points at which a person's plate reads as full, and as too much. */
const FULL = 28
const TOO_MUCH = 40
const MOST = 60

export interface TeamPageProps {
  personId: string | null
}

/** Everyone at Fernhill and what each is carrying. A person's profile opens over the page. */
export function TeamPage({ personId }: TeamPageProps) {
  const app = useApp()
  const { data, state, me } = app
  const words = WORDS.team
  const [team, setTeam] = useState('all')
  const loads = workload(state.issues, state.people, data.today)
  const shown = loads
    .filter((load) => team === 'all' || load.person.team === team)
    .toSorted((a, b) => a.person.name.localeCompare(b.person.name))
  const chosen = loads.find((load) => load.person.id === personId)

  return (
    <ListPage
      title={words.title}
      description={words.description}
      body="bare"
      emptyState={{ icon: 'team', title: words.notFound }}
      filters={
        <SegmentedControl
          label={words.teamFilter}
          size="sm"
          options={[
            { value: 'all', label: words.everyone },
            ...TEAMS.map((name) => ({ value: name, label: name })),
          ]}
          value={team}
          onChange={setTeam}
        />
      }
    >
      <Grid columns={3} gap={5}>
        {shown.map((load) => (
          <PersonCard key={load.person.id} load={load} you={load.person.id === me.id} />
        ))}
      </Grid>
      <Drawer
        open={personId !== null}
        onOpenChange={(open) => {
          if (!open) navigate(paths.team)
        }}
        title={chosen?.person.name ?? words.notFound}
        description={
          chosen === undefined ? undefined : `${chosen.person.role} · ${chosen.person.place}`
        }
        closeLabel={words.drawerClose}
        size="md"
        footer={
          chosen === undefined ? undefined : (
            <Button
              variant="soft"
              trailingIcon="forward"
              label={words.seeIssues(firstName(chosen.person.name))}
              onClick={() =>
                showIssues(app, {
                  status: 'open',
                  assigneeId: chosen.person.id === me.id ? 'me' : chosen.person.id,
                })
              }
            />
          )
        }
      >
        {chosen === undefined ? (
          <Text tone="secondary">{words.notFound}</Text>
        ) : (
          <Profile load={chosen} you={chosen.person.id === me.id} />
        )}
      </Drawer>
    </ListPage>
  )
}

function loadMeter(load: Load) {
  const words = WORDS.team
  return (
    <Meter
      label={words.load(firstName(load.person.name))}
      value={Math.min(load.points, MOST)}
      max={MOST}
      warning={FULL}
      danger={TOO_MUCH}
      valueText={words.loadText(load.points, load.open)}
    />
  )
}

function PersonCard({ load, you }: { load: Load; you: boolean }) {
  const words = WORDS.team
  const { person } = load
  return (
    <Card as="article">
      <Stack gap={4}>
        <Inline gap={3} align="center">
          <AvatarButton
            name={person.name}
            size="lg"
            label={words.open(person.name)}
            onClick={() => navigate(paths.person(person.id))}
          />
          <Stack gap={0}>
            <Heading level={2}>{person.name}</Heading>
            <Text size="sm" tone="secondary">
              {person.role}
            </Text>
          </Stack>
        </Inline>
        <Inline gap={2} wrap>
          <Badge variant="outline">{person.team}</Badge>
          {you ? <Badge tone="accent">{words.you}</Badge> : null}
          {load.points >= TOO_MUCH ? (
            <Badge tone="danger">{words.loadDanger}</Badge>
          ) : load.points >= FULL ? (
            <Badge tone="warning">{words.loadWarning}</Badge>
          ) : null}
        </Inline>
        {loadMeter(load)}
      </Stack>
    </Card>
  )
}

function Profile({ load, you }: { load: Load; you: boolean }) {
  const { data, state } = useApp()
  const words = WORDS.team
  const person: Person = load.person
  const open = state.issues
    .filter((issue) => issue.assigneeId === person.id && isOpen(issue))
    .toSorted((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority))
  const projects = data.projects.filter((project) => project.memberIds.includes(person.id))

  return (
    <Stack gap={6}>
      <Stack gap={3}>
        {you ? (
          <Inline>
            <Badge tone="accent">{words.you}</Badge>
          </Inline>
        ) : null}
        <Text>{person.about}</Text>
      </Stack>
      <DescriptionList
        orientation="horizontal"
        items={[
          { term: words.facts.team, detail: person.team },
          { term: words.facts.email, detail: person.email },
          {
            term: words.facts.projects,
            detail: projects.map((project) => project.name).join(', '),
          },
          { term: words.facts.open, detail: String(load.open) },
          { term: words.facts.review, detail: String(load.inReview) },
          { term: words.facts.overdue, detail: String(load.overdue) },
        ]}
      />
      {loadMeter(load)}
      <Stack gap={3} as="section">
        <Heading level={3}>{words.theirIssues}</Heading>
        {open.length === 0 ? (
          <Text tone="secondary">{words.nothing}</Text>
        ) : (
          <List label={words.issuesOf(person.name)}>
            {open.slice(0, 6).map((issue) => (
              <List.Item
                key={issue.id}
                title={issue.title}
                description={issue.id}
                href={paths.issue(issue.id)}
                trailing={<StatusBadge status={issue.status} />}
              />
            ))}
          </List>
        )}
      </Stack>
    </Stack>
  )
}
