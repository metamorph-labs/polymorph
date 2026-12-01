'use client'

import { type ComponentStates } from '@polymorph/react'
import { Button } from '../controls/Button'
import { Input } from '../controls/Input'
import { Select } from '../controls/Select'
import { Grid } from '../layout/Grid'
import { Badge } from '../structure/Badge'
import { Card } from '../structure/Card'
import { Stat } from '../structure/Stat'
import { Table } from '../structure/Table'
import { Text } from '../structure/Text'
import { ListPage } from './ListPage'

/** States fixture, from `design/archetypes/list-page.md`'s States table. */

const TICKETS = [
  { id: 'T-1041', subject: 'Login loop after password reset', status: 'Open', replies: 4 },
  { id: 'T-1039', subject: 'Invoice shows the wrong currency', status: 'Waiting', replies: 12 },
  { id: 'T-1032', subject: 'Export finishes but the file is empty', status: 'Open', replies: 2 },
  { id: 'T-1027', subject: 'Cannot invite a teammate', status: 'Closed', replies: 7 },
  { id: 'T-1019', subject: 'Webhook retries stop after one failure', status: 'Open', replies: 1 },
] as const

const TONE = { Open: 'accent', Waiting: 'warning', Closed: 'neutral' } as const

const noop = () => {}

const ACTIONS = (
  <>
    <Button variant="ghost" tone="neutral" icon="download" label="Export" />
    <Button icon="add" label="New ticket" />
  </>
)

const FILTERS = (
  <>
    <Input size="sm" icon="search" placeholder="Search tickets…" aria-label="Search tickets" />
    <Select
      size="sm"
      aria-label="Status"
      placeholder="Any status"
      options={[
        { value: 'open', label: 'Open' },
        { value: 'waiting', label: 'Waiting' },
        { value: 'closed', label: 'Closed' },
      ]}
    />
  </>
)

/**
 * The summary band (the dashboard block's section cards). Four Cards on the
 * page background, not inside the body panel, because cards do not nest. The
 * band also stays during the body swap, because a filter that matches nothing
 * does not change how many tickets are open.
 */
const SUMMARY = (
  <Grid columns={4} gap={6}>
    <Card>
      <Stat
        label="Open tickets"
        value="3"
        trend={{ direction: 'down', label: '−40%' }}
        footer={{ primary: '2 fewer than last week', secondary: 'Still waiting on someone' }}
      />
    </Card>
    <Card>
      <Stat
        label="Urgent"
        value="1"
        trend={{ direction: 'down', label: '−67%' }}
        footer={{ primary: '2 fewer than last week', secondary: 'Triage before anything else' }}
      />
    </Card>
    <Card>
      <Stat
        label="Median response"
        value="2h 23m"
        trend={{ direction: 'up', label: '+18%' }}
        footer={{ primary: 'Slower than last week', secondary: 'Since the last reply' }}
      />
    </Card>
    <Card>
      <Stat
        label="Solved this week"
        value="2"
        trend={{ direction: 'down', label: '−33%' }}
        footer={{ primary: '1 fewer than last week', secondary: 'Closed in the last seven days' }}
      />
    </Card>
  </Grid>
)

const EMPTY = {
  title: 'No tickets yet',
  description: 'When a customer writes in, their ticket will show up here.',
  action: <Button variant="soft" icon="add" label="New ticket" />,
}

function Tickets() {
  return (
    <Table label="Tickets">
      <Table.Head>
        <Table.Row>
          <Table.Header>Ticket</Table.Header>
          <Table.Header>Subject</Table.Header>
          <Table.Header>Status</Table.Header>
          <Table.Header numeric sortable sortDirection="desc">
            Replies
          </Table.Header>
        </Table.Row>
      </Table.Head>
      <Table.Body>
        {TICKETS.map((ticket) => (
          <Table.Row key={ticket.id} interactive>
            <Table.Cell>{ticket.id}</Table.Cell>
            <Table.Cell>{ticket.subject}</Table.Cell>
            <Table.Cell>
              <Badge tone={TONE[ticket.status]}>{ticket.status}</Badge>
            </Table.Cell>
            <Table.Cell numeric>{ticket.replies}</Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  )
}

const PROJECTS = [
  { id: 'atlas', name: 'Atlas', note: 'Billing migration, 12 open tickets' },
  { id: 'beacon', name: 'Beacon', note: 'Status page, 3 open tickets' },
  { id: 'cinder', name: 'Cinder', note: 'Mobile sign-in, 7 open tickets' },
] as const

/**
 * A collection of cards: the records of a bare body. The Grid has no padding
 * and no wrapper, so its edges are the page's content box.
 */
function Projects() {
  return (
    <Grid columns={3} gap={6}>
      {PROJECTS.map((project) => (
        <Card
          key={project.id}
          title={project.name}
          href={`#${project.id}`}
          label={`Open ${project.name}`}
        >
          <Text>{project.note}</Text>
        </Card>
      ))}
    </Grid>
  )
}

export const states: ComponentStates = {
  component: 'ListPage',

  entries: [
    {
      name: 'full — header, filters, table',
      render: () => (
        <ListPage
          title="Tickets"
          description="Everything customers have asked for, oldest first."
          actions={ACTIONS}
          filters={FILTERS}
          emptyState={EMPTY}
        >
          <Tickets />
        </ListPage>
      ),
    },
    {
      // The dashboard block's band, above the filters and kept through the
      // body swap. The header has no description here, because the numbers
      // already say what it would restate.
      name: 'with a summary band — the numbers before the rows',
      render: () => (
        <ListPage
          title="Tickets"
          actions={ACTIONS}
          summary={SUMMARY}
          filters={FILTERS}
          emptyState={EMPTY}
        >
          <Tickets />
        </ListPage>
      ),
    },
    {
      name: 'summary survives the empty story — a filter changed the view, not the queue',
      render: () => (
        <ListPage
          empty
          title="Tickets"
          actions={ACTIONS}
          summary={SUMMARY}
          filters={FILTERS}
          emptyState={{
            icon: 'search',
            title: 'No results match',
            description: 'Nothing here answers to those filters.',
            secondaryAction: <Button variant="ghost" tone="neutral" label="Clear filters" />,
          }}
        >
          <Tickets />
        </ListPage>
      ),
      expect: { 'data-empty': '' },
    },
    {
      name: 'no filters — the gutter closes cleanly',
      render: () => (
        <ListPage title="Tickets" actions={ACTIONS} emptyState={EMPTY}>
          <Tickets />
        </ListPage>
      ),
    },
    {
      name: 'empty',
      render: () => (
        <ListPage empty title="Tickets" actions={ACTIONS} filters={FILTERS} emptyState={EMPTY}>
          <Tickets />
        </ListPage>
      ),
      expect: { 'data-empty': '' },
    },
    {
      name: 'filtered dry — the way out is a secondary action',
      render: () => (
        <ListPage
          empty
          title="Tickets"
          actions={ACTIONS}
          filters={FILTERS}
          emptyState={{
            icon: 'search',
            title: 'No results match',
            description: 'Nothing here answers to those filters.',
            secondaryAction: <Button variant="ghost" tone="neutral" label="Clear filters" />,
          }}
        >
          <Tickets />
        </ListPage>
      ),
      expect: { 'data-empty': '' },
    },
    {
      // Cards do not nest, and the panel is Card's surface, so a collection of
      // cards takes the panel away.
      name: 'a collection of cards — the body is the page, with no panel',
      render: () => (
        <ListPage
          body="bare"
          title="Projects"
          actions={ACTIONS}
          filters={FILTERS}
          emptyState={EMPTY}
        >
          <Projects />
        </ListPage>
      ),
      expect: { 'data-body': 'bare' },
    },
    {
      name: 'a collection of cards, empty — the empty state is on the page too',
      render: () => (
        <ListPage
          empty
          body="bare"
          title="Projects"
          actions={ACTIONS}
          filters={FILTERS}
          emptyState={EMPTY}
        >
          <Projects />
        </ListPage>
      ),
      expect: { 'data-body': 'bare', 'data-empty': '' },
    },
    {
      // A page reached from another: the header draws the way back above the
      // title, and the page draws its Refresh control after the actions.
      name: 'a way back and a refresh — back above the title, Refresh after the actions',
      render: () => (
        <ListPage
          title="Tickets"
          backLabel="Back to projects"
          onBack={noop}
          actions={ACTIONS}
          filters={FILTERS}
          emptyState={EMPTY}
          onRefresh={noop}
        >
          <Tickets />
        </ListPage>
      ),
    },
    {
      // A refresh is not the first load: the rows stay, and only the control is busy.
      name: 'refreshing — the rows stay while the Refresh control is busy',
      render: () => (
        <ListPage
          title="Tickets"
          actions={ACTIONS}
          filters={FILTERS}
          emptyState={EMPTY}
          onRefresh={noop}
          refreshing
        >
          <Tickets />
        </ListPage>
      ),
    },
  ],

  requiredSelectors: ['[data-empty]', "[data-body='bare']"],
}
