import {
  Badge,
  Card,
  Heading,
  Inline,
  Link,
  ListPage,
  Markdown,
  Pagination,
  SegmentedControl,
  Stack,
  Text,
  type BadgeTone,
} from '@polymorph/react-ui'

import { CHANGES, PAGE_SIZE, type ChangeKind } from '../content/changelog'
import { addDays, dayOf, longDay } from '../format'
import { navigate, paths, useParam, withParam } from '../router'
import { useStore } from '../state/store'
import { CHANGELOG } from '../words/pages'

const TONES: Record<ChangeKind, BadgeTone> = { new: 'accent', improved: 'info', fixed: 'neutral' }

const KINDS = ['new', 'improved', 'fixed'] as const

const isKind = (value: string | null): value is ChangeKind =>
  KINDS.includes(value as ChangeKind)

/**
 * The changelog: dated entries, newest first, five to a page. The page and the kind shown are in
 * the address, so a page of it can be linked to.
 */
export function ChangelogPage() {
  const { now } = useStore()
  const words = CHANGELOG
  const kindParam = useParam('kind')
  const kind = isKind(kindParam) ? kindParam : null
  const matching = kind === null ? CHANGES : CHANGES.filter((change) => change.kinds.includes(kind))
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE))
  const page = Math.min(pageCount, Math.max(1, Number(useParam('page') ?? '1') || 1))
  const start = (page - 1) * PAGE_SIZE
  const shown = matching.slice(start, start + PAGE_SIZE)
  const today = dayOf(now())

  return (
    <ListPage
      title={words.title}
      description={words.description}
      body="bare"
      filters={
        <SegmentedControl
          size="sm"
          label={words.filter.label}
          value={kind ?? 'all'}
          onChange={(value) => {
            const href = value === 'all' ? paths.changelog() : `${paths.changelog()}?kind=${value}`
            navigate(href)
          }}
          options={[
            { value: 'all', label: words.filter.all },
            { value: 'new', label: words.filter.new },
            { value: 'improved', label: words.filter.improved },
            { value: 'fixed', label: words.filter.fixed },
          ]}
        />
      }
      empty={shown.length === 0}
      emptyState={{
        icon: 'filter',
        title: words.empty.title,
        description: words.empty.description,
        action: (
          <Link variant="button" buttonVariant="outline" tone="neutral" href={paths.changelog()}>
            {words.empty.action}
          </Link>
        ),
      }}
    >
      <Stack gap={5}>
        {shown.map((change) => (
          <Card key={change.id} as="article">
            <Stack gap={4}>
              <Stack gap={2}>
                <Inline gap={3} align="center" wrap>
                  <Text size="sm" tone="secondary">
                    {longDay(addDays(today, -change.daysAgo))}
                  </Text>
                  {change.kinds.map((each) => (
                    <Badge key={each} tone={TONES[each]}>
                      {words.kinds[each]}
                    </Badge>
                  ))}
                </Inline>
                <Heading level={2} id={change.id}>
                  {change.title}
                </Heading>
              </Stack>
              <Markdown>{change.body}</Markdown>
            </Stack>
          </Card>
        ))}
        <Inline gap={4} justify="between" align="center" wrap>
          <Text size="sm" tone="secondary">
            {words.showing(start + 1, start + shown.length, matching.length)}
          </Text>
          <Pagination
            label={words.pagination}
            page={page}
            pageCount={pageCount}
            onPageChange={(next) => navigate(withParam('page', next === 1 ? null : String(next)))}
            getPageHref={(next) => withParam('page', next === 1 ? null : String(next))}
          />
        </Inline>
      </Stack>
    </ListPage>
  )
}
