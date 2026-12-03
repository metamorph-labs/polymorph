import { useState } from 'react'

import {
  Badge,
  Button,
  Card,
  Highlight,
  Icon,
  Inline,
  Link,
  List,
  Pagination,
  SearchInput,
  SearchPage as SearchArchetype,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { dayText, LOCALE } from '../format'
import {
  NO_FILTERS,
  contributors,
  fromQueryString,
  isFiltered,
  pageOf as pageOfList,
  search,
  terms,
  toQueryString,
  type Query,
  type SortBy,
  type Within,
} from '../logic/search'
import { isLive } from '../logic/tree'
import { navigate, paths, useSearch } from '../router'
import { accountOf, personOf, spaceOf, useWiki } from '../state/store'
import { SEARCH } from '../words'

/** How many results a page of them holds. */
const SIZE = 8

const hrefFor = (query: Query, page = 1) => paths.search() + toQueryString(query, page)

/**
 * Search over every live page. The words, the filters and the page of results are in the
 * address, so a search can be reloaded, shared and gone back to. Results appear as the person
 * types, and each marks the words that were found.
 */
export function SearchPage() {
  const { state, dispatch, now } = useWiki()
  const { query, page } = fromQueryString(useSearch())
  // What is typed, which the address holds trimmed. A change to the address from elsewhere, such
  // as the back button, replaces it.
  const [typed, setTyped] = useState({ from: query.text, text: query.text })
  if (typed.from !== query.text) {
    setTyped({ from: query.text, text: typed.text.trim() === query.text ? typed.text : query.text })
  }

  const words = terms(query.text)
  const asked = words.length > 0 || isFiltered(query)
  const hits = asked ? search(state.pages, query, now()) : []
  const shown = pageOfList(hits, page, SIZE)
  const recent = accountOf(state).recentSearches
  const filter = (patch: Partial<Query>) =>
    navigate(hrefFor({ ...query, ...patch }), { replace: true })

  const writers = new Set(state.pages.filter(isLive).flatMap(contributors))
  const people = state.people
    .filter((person) => writers.has(person.id))
    .sort((a, b) => a.name.localeCompare(b.name, LOCALE))

  return (
    <SearchArchetype
      title={SEARCH.title}
      description={SEARCH.description}
      searchLabel={SEARCH.label}
      stickySearch
      onSubmit={() => {
        if (query.text !== '') dispatch({ type: 'searched', query: query.text })
      }}
      search={
        <SearchInput
          aria-label={SEARCH.label}
          placeholder={SEARCH.placeholder}
          clearLabel={SEARCH.clear}
          value={typed.text}
          onChange={(text) => {
            setTyped({ from: text.trim(), text })
            navigate(hrefFor({ ...query, text }), { replace: true })
          }}
        />
      }
      filters={
        <>
          <Select
            aria-label={SEARCH.filters.space}
            size="sm"
            placeholder={SEARCH.filters.anySpace}
            emptyOption={SEARCH.filters.anySpace}
            value={query.spaceId}
            options={state.spaces.map((space) => ({ value: space.id, label: space.name }))}
            onChange={(spaceId) => filter({ spaceId })}
          />
          <Select
            aria-label={SEARCH.filters.author}
            size="sm"
            placeholder={SEARCH.filters.anyAuthor}
            emptyOption={SEARCH.filters.anyAuthor}
            value={query.authorId}
            options={people.map((person) => ({
              value: person.id,
              label: person.name,
              description: person.role,
            }))}
            onChange={(authorId) => filter({ authorId })}
          />
          <Select
            aria-label={SEARCH.filters.within}
            size="sm"
            value={query.within}
            options={Object.entries(SEARCH.filters.withins).map(([value, label]) => ({
              value,
              label,
            }))}
            onChange={(within) => filter({ within: (within ?? 'any') as Within })}
          />
          <Select
            aria-label={SEARCH.filters.sort}
            size="sm"
            value={query.sort}
            options={Object.entries(SEARCH.filters.sorts).map(([value, label]) => ({
              value,
              label,
            }))}
            onChange={(sort) => filter({ sort: (sort ?? 'relevance') as SortBy })}
          />
          {isFiltered(query) ? (
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={SEARCH.filters.reset}
              onClick={() =>
                navigate(hrefFor({ ...NO_FILTERS, text: query.text, sort: query.sort }), {
                  replace: true,
                })
              }
            />
          ) : null}
        </>
      }
      empty={asked && hits.length === 0}
      emptyState={{ icon: 'search', ...SEARCH.none }}
    >
      {!asked ? (
        <Stack gap={5}>
          <Stack gap={1}>
            <Text>{SEARCH.start.title}</Text>
            <Text size="sm" tone="secondary">
              {SEARCH.start.description}
            </Text>
          </Stack>
          {recent.length === 0 ? null : (
            <Card as="section" title={SEARCH.recent} headingLevel={2}>
              <List label={SEARCH.recent}>
                {recent.map((held) => (
                  <List.Item
                    key={held}
                    title={held}
                    leading={<Icon name="time" size="sm" />}
                    href={hrefFor({ ...NO_FILTERS, text: held })}
                  />
                ))}
              </List>
            </Card>
          )}
          <Stack gap={2}>
            <Text size="sm" tone="secondary">
              {SEARCH.tryTitle}
            </Text>
            <Inline gap={2} wrap>
              {SEARCH.tries.map((held) => (
                <Link
                  key={held}
                  href={hrefFor({ ...NO_FILTERS, text: held })}
                  variant="button"
                  buttonVariant="outline"
                  size="sm"
                >
                  {held}
                </Link>
              ))}
            </Inline>
          </Stack>
        </Stack>
      ) : (
        <Stack gap={4}>
          <Text size="sm" tone="secondary">
            {SEARCH.found(hits.length, query.text)}
          </Text>
          {shown.items.map(({ page: hit, excerpt }) => (
            <Card
              key={hit.id}
              as="article"
              href={paths.page(hit.id)}
              label={SEARCH.open(hit.title)}
            >
              <Stack gap={1}>
                <Inline gap={2} align="center" justify="between">
                  <Text>
                    <Highlight text={hit.title} query={words} locale={LOCALE} />
                  </Text>
                  <Badge variant="outline">{spaceOf(state, hit.spaceId)?.name ?? ''}</Badge>
                </Inline>
                <Text size="sm" tone="secondary">
                  {SEARCH.line(personOf(state, hit.updatedBy).name, dayText(hit.updatedAt))}
                </Text>
                <Text size="sm" lines={3}>
                  <Highlight text={excerpt} query={words} locale={LOCALE} />
                </Text>
              </Stack>
            </Card>
          ))}
          {shown.pageCount > 1 ? (
            <Pagination
              label={SEARCH.pages}
              page={shown.page}
              pageCount={shown.pageCount}
              getPageHref={(next) => hrefFor(query, next)}
              onPageChange={(next) => navigate(hrefFor(query, next))}
            />
          ) : null}
        </Stack>
      )}
    </SearchArchetype>
  )
}
