import { useState } from 'react'

import {
  Avatar,
  Badge,
  DescriptionList,
  DetailPage,
  EmptyState,
  Inline,
  Link,
  List,
  RelativeTime,
  Stack,
  Stat,
  Tabs,
  Text,
} from '@polymorph/react-ui'

import { monthText } from '../format'
import { events } from '../logic/activity'
import { NO_FILTERS, contributors, toQueryString } from '../logic/search'
import { isLive } from '../logic/tree'
import { Missing } from '../parts/Missing'
import { goBack, paths } from '../router'
import { pageOf, spaceOf, useWiki } from '../state/store'
import { ACTIVITY, PEOPLE } from '../words'

const RECENT = 12

/** A person: who they are, the pages they wrote in and what they did lately. */
export function PersonPage({ personId }: { personId: string }) {
  const { state } = useWiki()
  const [tab, setTab] = useState('pages')
  const person = state.people.find((held) => held.id === personId)
  if (person === undefined) {
    return (
      <Missing
        title={PEOPLE.missing.title}
        body={PEOPLE.missing.body}
        href={paths.people}
        action={PEOPLE.missing.action}
      />
    )
  }
  const words = PEOPLE.profile
  const live = state.pages.filter(isLive)
  const pages = live
    .filter((page) => contributors(page).includes(person.id))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const theirs = events(live, state.threads).filter((event) => event.by === person.id)
  const edits = theirs.filter((event) => event.kind === 'created' || event.kind === 'edited').length
  const comments = theirs.filter((event) => event.kind === 'commented').length

  return (
    <DetailPage
      title={person.name}
      onBack={() => goBack(paths.people)}
      backLabel={words.back}
      media={<Avatar name={person.name} size="lg" />}
      meta={
        <Inline gap={2} wrap align="center">
          <Text tone="secondary">{person.role}</Text>
          <Badge>{person.team}</Badge>
          {person.id === state.me ? <Badge tone="accent">{words.you}</Badge> : null}
        </Inline>
      }
      actions={
        person.id === state.me ? (
          <Link href={paths.settings()} variant="button" buttonVariant="soft">
            {words.settings}
          </Link>
        ) : pages.length > 0 ? (
          <Link
            href={paths.search() + toQueryString({ ...NO_FILTERS, text: '', authorId: person.id })}
            variant="button"
            buttonVariant="soft"
          >
            {words.searchTheirs}
          </Link>
        ) : undefined
      }
      aside={
        <Stack gap={5}>
          <Text>{person.bio}</Text>
          <DescriptionList
            orientation="vertical"
            items={[
              { term: words.facts.role, detail: person.role },
              { term: words.facts.team, detail: person.team },
              { term: words.facts.place, detail: person.place },
              { term: words.facts.joined, detail: monthText(person.joined) },
            ]}
          />
        </Stack>
      }
    >
      <Stack gap={6}>
        <Inline gap={4} wrap>
          <Stat label={words.stats.pages} value={String(pages.length)} numeric icon="document" />
          <Stat label={words.stats.edits} value={String(edits)} numeric icon="edit" />
          <Stat label={words.stats.comments} value={String(comments)} numeric icon="comment" />
        </Inline>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'pages', label: words.tabs.pages, count: pages.length },
            { value: 'activity', label: words.tabs.activity },
          ]}
        >
          <Tabs.Content value="pages">
            {pages.length === 0 ? (
              <EmptyState
                icon="document"
                headingLevel={2}
                title={words.noPages.title}
                description={words.noPages.body(person.name)}
              />
            ) : (
              <List label={words.pagesLabel(person.name)}>
                {pages.map((page) => (
                  <List.Item
                    key={page.id}
                    title={page.title}
                    description={spaceOf(state, page.spaceId)?.name}
                    href={paths.page(page.id)}
                    trailing={<RelativeTime value={page.updatedAt} format="narrow" />}
                  />
                ))}
              </List>
            )}
          </Tabs.Content>
          <Tabs.Content value="activity">
            {theirs.length === 0 ? (
              <Text tone="secondary">{words.noActivity}</Text>
            ) : (
              <List label={words.activityLabel(person.name)}>
                {theirs.slice(0, RECENT).map((event) => (
                  <List.Item
                    key={event.id}
                    title={`${ACTIVITY.kinds[event.kind]} “${pageOf(state, event.pageId)?.title ?? ''}”`}
                    description={event.detail}
                    href={paths.page(event.pageId)}
                    trailing={<RelativeTime value={event.at} format="narrow" />}
                  />
                ))}
              </List>
            )}
          </Tabs.Content>
        </Tabs>
      </Stack>
    </DetailPage>
  )
}
