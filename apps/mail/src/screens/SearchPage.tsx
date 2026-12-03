import { useState } from 'react'

import { parseDate } from '@internationalized/date'
import {
  Button,
  Card,
  Checkbox,
  Combobox,
  DateRangePicker,
  Highlight,
  Icon,
  Inline,
  List,
  Pagination,
  SearchInput,
  SearchPage as SearchArchetype,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { LOCALE, rowTime } from '../format'
import { correspondents, hasAttachments, latestAt } from '../logic/mailbox'
import {
  NO_FILTERS,
  fromQueryString,
  isFiltered,
  search,
  toQueryString,
  wordsOf,
  type SearchFilters,
} from '../logic/search'
import { navigate, paths, useSearch } from '../router'
import { useMail } from '../state/store'
import { MAIL, SEARCH } from '../words'

/** How many results a page of them holds. */
const PAGE = 20

const hrefFor = (query: string, filters: SearchFilters, page = 1) =>
  paths.search + toQueryString(query, filters, page)

/**
 * Search over the whole mailbox. The query, the filters and the page are in the address, so a
 * search can be reloaded, shared and gone back to. Results appear as the person types, and each
 * marks the words that were found.
 */
export function SearchPage() {
  const { state, dispatch, now } = useMail()
  const { query, filters, page } = fromQueryString(useSearch())
  // What is typed, which the address holds trimmed. A change to the address from elsewhere, such
  // as the back button, replaces it.
  const [typed, setTyped] = useState({ from: query, text: query })
  if (typed.from !== query) {
    setTyped({ from: query, text: typed.text.trim() === query ? typed.text : query })
  }

  const words = wordsOf(query)
  const hits = search(state.conversations, query, filters)
  const pageCount = Math.max(1, Math.ceil(hits.length / PAGE))
  const current = Math.min(page, pageCount)
  const shown = hits.slice((current - 1) * PAGE, current * PAGE)
  const asked = words.length > 0 || isFiltered(filters)
  const me = state.preferences?.name ?? ''

  const filter = (patch: Partial<SearchFilters>) =>
    navigate(hrefFor(query, { ...filters, ...patch }), { replace: true })
  const people = [...state.contacts]
    .sort((a, b) => a.name.localeCompare(b.name, LOCALE))
    .map((contact) => ({ value: contact.email, label: contact.name, description: contact.email }))

  return (
    <SearchArchetype
      title={SEARCH.title}
      description={SEARCH.description}
      searchLabel={SEARCH.label}
      stickySearch
      onSubmit={() => {
        if (query !== '') dispatch({ type: 'searched', query })
      }}
      search={
        <SearchInput
          aria-label={SEARCH.label}
          placeholder={SEARCH.placeholder}
          clearLabel={SEARCH.clear}
          value={typed.text}
          onChange={(text) => {
            setTyped({ from: text.trim(), text })
            navigate(hrefFor(text, filters), { replace: true })
          }}
        />
      }
      filters={
        <>
          <Combobox
            aria-label={SEARCH.filters.from}
            size="sm"
            placeholder={SEARCH.filters.fromPlaceholder}
            emptyMessage={SEARCH.filters.fromEmpty}
            clearable
            options={people}
            value={filters.from}
            onChange={(from) => filter({ from })}
          />
          <Select
            aria-label={SEARCH.filters.label}
            size="sm"
            placeholder={SEARCH.filters.anyLabel}
            emptyOption={SEARCH.filters.anyLabel}
            value={filters.labelId}
            options={state.labels.map((label) => ({ value: label.id, label: label.name }))}
            onChange={(labelId) => filter({ labelId })}
          />
          <DateRangePicker
            aria-label={SEARCH.filters.dates}
            size="sm"
            clearable
            locale={LOCALE}
            value={
              filters.after !== null && filters.before !== null
                ? { start: parseDate(filters.after), end: parseDate(filters.before) }
                : null
            }
            onChange={(range) =>
              filter({
                after: range?.start.toString() ?? null,
                before: range?.end.toString() ?? null,
              })
            }
          />
          <Checkbox
            label={SEARCH.filters.attachment}
            checked={filters.attachment}
            onCheckedChange={(checked) => filter({ attachment: checked === true })}
          />
          {isFiltered(filters) ? (
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={SEARCH.filters.reset}
              onClick={() => navigate(hrefFor(query, NO_FILTERS), { replace: true })}
            />
          ) : null}
        </>
      }
      empty={asked && hits.length === 0}
      emptyState={{ icon: 'search', ...SEARCH.none }}
    >
      {!asked ? (
        <Stack gap={4}>
          <Stack gap={1}>
            <Text>{SEARCH.start.title}</Text>
            <Text size="sm" tone="secondary">
              {SEARCH.start.description}
            </Text>
          </Stack>
          {state.recentSearches.length === 0 ? null : (
            <Card as="section" title={SEARCH.recent} headingLevel={2}>
              <List label={SEARCH.recent}>
                {state.recentSearches.map((recent) => (
                  <List.Item
                    key={recent}
                    title={recent}
                    leading={<Icon name="time" size="sm" />}
                    href={hrefFor(recent, NO_FILTERS)}
                  />
                ))}
              </List>
            </Card>
          )}
        </Stack>
      ) : (
        <Stack gap={4}>
          <Text size="sm" tone="secondary">
            {SEARCH.found(hits.length)}
          </Text>
          {shown.map(({ conversation, excerpt }) => {
            const subject = conversation.subject === '' ? MAIL.row.noSubject : conversation.subject
            return (
              <Card
                key={conversation.id}
                as="article"
                href={paths.thread(conversation.id)}
                label={SEARCH.open(subject)}
              >
                <Stack gap={1}>
                  <Inline gap={2} align="center" justify="between">
                    <Text>
                      <Highlight text={subject} query={words} locale={LOCALE} />
                    </Text>
                    {hasAttachments(conversation) ? (
                      <Icon name="attach" size="sm" label={SEARCH.attachment} />
                    ) : null}
                  </Inline>
                  <Text size="sm" tone="secondary">
                    {SEARCH.line(
                      correspondents(conversation, me),
                      rowTime(latestAt(conversation), now),
                      conversation.messages.length,
                    )}
                  </Text>
                  <Text size="sm" lines={2}>
                    <Highlight text={excerpt} query={words} locale={LOCALE} />
                  </Text>
                </Stack>
              </Card>
            )
          })}
          {pageCount > 1 ? (
            <Pagination
              label={SEARCH.pages}
              page={current}
              pageCount={pageCount}
              getPageHref={(next) => hrefFor(query, filters, next)}
              onPageChange={(next) => navigate(hrefFor(query, filters, next))}
            />
          ) : null}
        </Stack>
      )}
    </SearchArchetype>
  )
}
