import { useEffect, useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  Card,
  CopyButton,
  DetailPage,
  EmptyState,
  Heading,
  Highlight,
  Inline,
  Link,
  List,
  Markdown,
  Popover,
  SearchInput,
  SearchPage,
  SectionNav,
  Skeleton,
  Stack,
  TableOfContents,
  Text,
} from '@polymorph/react-ui'

import {
  ARTICLES,
  HELP_CATEGORIES,
  POPULAR,
  articleOf,
  bodyOf,
  categoryOf,
  type Article,
} from '../content/help'
import { addDays, dayOf, dayText } from '../format'
import { excerpt, searchArticles, words as termsOf } from '../logic/search'
import { navigate, paths, useParam } from '../router'
import { useSitting, useStore } from '../state/store'
import { HELP } from '../words/pages'

const SEARCHABLE = ARTICLES.map((article) => ({ ...article, body: bodyOf(article) }))

function ArticleList({ label, articles }: { label: string; articles: readonly Article[] }) {
  return (
    <List label={label}>
      {articles.map((article) => (
        <List.Item
          key={article.slug}
          title={article.title}
          description={article.summary}
          meta={HELP.minutes(article.minutes)}
          href={paths.article(article.slug)}
        />
      ))}
    </List>
  )
}

/**
 * The help centre: a search over every article and the categories beside it. The query and the
 * category are in the address, so a search can be linked to and the back button undoes it.
 */
export function HelpPage() {
  const words = HELP
  const query = useParam('q') ?? ''
  const categoryId = useParam('in')
  const category = categoryId === null ? undefined : categoryOf(categoryId)
  const searching = termsOf(query).length > 0
  const pool =
    category === undefined
      ? SEARCHABLE
      : SEARCHABLE.filter((article) => article.category === category.id)
  const found = searching ? searchArticles(pool, query) : pool
  const terms = termsOf(query)

  return (
    <SearchPage
      title={words.title}
      description={words.description}
      searchLabel={words.search.label}
      search={
        <SearchInput
          aria-label={words.search.label}
          placeholder={words.search.placeholder}
          clearLabel={words.search.clear}
          value={query}
          onChange={(value) => navigate(paths.help(value, category?.id), { replace: true })}
        />
      }
      filters={
        <SectionNav
          label={words.categories.label}
          current={paths.help(query, category?.id)}
          items={[
            { label: words.categories.all, href: paths.help(query) },
            ...HELP_CATEGORIES.map((each) => ({
              label: each.name,
              href: paths.help(query, each.id),
            })),
          ]}
        />
      }
      empty={found.length === 0}
      emptyState={{
        icon: 'search',
        title: words.empty.title,
        description: words.empty.description,
        action: (
          <Button
            variant="outline"
            tone="neutral"
            label={words.empty.action}
            onClick={() => navigate(paths.help())}
          />
        ),
        secondaryAction: <Link href={paths.contact}>{words.empty.contact}</Link>,
      }}
    >
      <Stack gap={7}>
        {searching ? (
          <Stack gap={4}>
            <Heading level={2}>{words.results(found.length, query.trim())}</Heading>
            <Stack as="ul" gap={3}>
              {found.map((article) => (
                <li key={article.slug}>
                  <Card href={paths.article(article.slug)} label={article.title}>
                    <Stack gap={2}>
                      <Inline gap={3} align="center" justify="between" wrap>
                        <Text>
                          <Highlight text={article.title} query={terms} />
                        </Text>
                        <Badge>{categoryOf(article.category)?.name ?? ''}</Badge>
                      </Inline>
                      <Text size="sm" tone="secondary">
                        <Highlight text={excerpt(article, query)} query={terms} />
                      </Text>
                    </Stack>
                  </Card>
                </li>
              ))}
            </Stack>
          </Stack>
        ) : category !== undefined ? (
          <Stack gap={3}>
            <Stack gap={1}>
              <Heading level={2}>{category.name}</Heading>
              <Text tone="secondary">{category.about}</Text>
            </Stack>
            <ArticleList label={words.list(category.name)} articles={found} />
          </Stack>
        ) : (
          <>
            <Stack gap={3}>
              <Heading level={2}>{words.popular}</Heading>
              <ArticleList
                label={words.list(words.popular)}
                articles={POPULAR.map((slug) => articleOf(slug)).filter(
                  (article) => article !== undefined,
                )}
              />
            </Stack>
            {HELP_CATEGORIES.map((each) => (
              <Stack key={each.id} gap={3}>
                <Stack gap={1}>
                  <Heading level={2}>{each.name}</Heading>
                  <Text tone="secondary">{each.about}</Text>
                </Stack>
                <ArticleList
                  label={words.list(each.name)}
                  articles={ARTICLES.filter((article) => article.category === each.id)}
                />
              </Stack>
            ))}
          </>
        )}
        <Card>
          <Inline gap={4} justify="between" align="center" wrap>
            <Stack gap={1}>
              <Heading level={2}>{words.contact.title}</Heading>
              <Text tone="secondary">{words.contact.body}</Text>
            </Stack>
            <Link variant="button" buttonVariant="outline" tone="neutral" href={paths.contact}>
              {words.contact.action}
            </Link>
          </Inline>
        </Card>
      </Stack>
    </SearchPage>
  )
}

type Load = 'loading' | 'failed' | 'ready'

export interface ArticlePageProps {
  slug: string
}

/**
 * One article. It takes a moment to arrive, and one article fails once in a sitting, so the
 * page's waiting and failed states can both be seen.
 */
export function ArticlePage({ slug }: ArticlePageProps) {
  const words = HELP.article
  const { state, dispatch, now, pace } = useStore()
  const article = articleOf(slug)
  const [retried, setRetried] = useSitting<boolean>(`help:retried:${slug}`, false)
  const [load, setLoad] = useState<Load>('loading')
  const [attempt, setAttempt] = useState(0)
  const flaky = article?.flaky === true && !retried

  useEffect(() => {
    const timer = window.setTimeout(
      () => setLoad(flaky ? 'failed' : 'ready'),
      Math.round(pace.loadMs / 2),
    )
    return () => window.clearTimeout(timer)
  }, [attempt, flaky, pace.loadMs])

  const back = () => navigate(paths.help())

  if (article === undefined) {
    return (
      <DetailPage title={words.missing.title} backLabel={words.back} onBack={back}>
        <EmptyState
          icon="search"
          title={words.missing.title}
          headingLevel={2}
          description={words.missing.body}
          action={
            <Link variant="button" buttonVariant="solid" href={paths.help()}>
              {words.missing.action}
            </Link>
          }
        />
      </DetailPage>
    )
  }

  const category = categoryOf(article.category)
  const related = ARTICLES.filter(
    (other) => other.category === article.category && other.slug !== article.slug,
  )
  const address = `${window.location.origin}${paths.article(article.slug)}`
  const marked = state.site.helpful[article.slug]

  return (
    <DetailPage
      title={article.title}
      backLabel={words.back}
      onBack={back}
      meta={
        <Inline gap={3} align="center" wrap>
          {category === undefined ? null : <Badge>{category.name}</Badge>}
          <Text size="sm" tone="secondary">
            {HELP.minutes(article.minutes)}
          </Text>
          <Text size="sm" tone="secondary">
            {words.updated(dayText(addDays(dayOf(now()), -article.updatedDaysAgo)))}
          </Text>
        </Inline>
      }
      actions={
        <Popover
          label={words.share.label}
          align="end"
          trigger={
            <Button variant="outline" tone="neutral" icon="share" label={words.share.trigger} />
          }
        >
          <Stack gap={3}>
            <Text size="sm">{words.share.body}</Text>
            <CopyButton value={address} label={words.copy} copiedLabel={words.copied} />
          </Stack>
        </Popover>
      }
      stickyAside
      aside={
        load === 'ready' ? (
          <Stack gap={5}>
            <TableOfContents
              label={words.toc}
              items={article.sections.map((section) => ({ id: section.id, label: section.title }))}
            />
            {related.length === 0 ? null : (
              <Stack gap={2}>
                <Heading level={2}>{words.related}</Heading>
                <Stack as="ul" gap={2}>
                  {related.map((other) => (
                    <li key={other.slug}>
                      <Link variant="standalone" href={paths.article(other.slug)}>
                        {other.title}
                      </Link>
                    </li>
                  ))}
                </Stack>
              </Stack>
            )}
          </Stack>
        ) : undefined
      }
    >
      {load === 'loading' ? (
        <Stack gap={4}>
          <Skeleton shape="text" label={words.loading} width="third" />
          <Skeleton shape="text" />
          <Skeleton shape="text" />
          <Skeleton shape="text" width="twoThirds" />
        </Stack>
      ) : load === 'failed' ? (
        <Alert
          tone="danger"
          title={words.failed.title}
          action={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="refresh"
              label={words.failed.retry}
              onClick={() => {
                setRetried(true)
                setLoad('loading')
                setAttempt((count) => count + 1)
              }}
            />
          }
        >
          {words.failed.body}
        </Alert>
      ) : (
        <Stack gap={7}>
          <Text>{article.summary}</Text>
          {article.sections.map((section) => (
            <Stack key={section.id} as="section" gap={3}>
              <Heading level={2} id={section.id}>
                {section.title}
              </Heading>
              <Markdown>{section.body}</Markdown>
            </Stack>
          ))}
          <Card>
            {marked === undefined ? (
              <Inline gap={4} align="center" justify="between" wrap>
                <Text>{words.helpful.question}</Text>
                <Inline gap={2}>
                  <Button
                    variant="outline"
                    tone="neutral"
                    icon="helpful"
                    label={words.helpful.yes}
                    onClick={() =>
                      dispatch({ type: 'site/helpful', slug: article.slug, value: 'yes' })
                    }
                  />
                  <Button
                    variant="outline"
                    tone="neutral"
                    icon="unhelpful"
                    label={words.helpful.no}
                    onClick={() =>
                      dispatch({ type: 'site/helpful', slug: article.slug, value: 'no' })
                    }
                  />
                </Inline>
              </Inline>
            ) : (
              <Inline gap={4} align="center" justify="between" wrap>
                <Text>{marked === 'yes' ? words.helpful.thanksYes : words.helpful.thanksNo}</Text>
                {marked === 'no' ? <Link href={paths.contact}>{words.helpful.tell}</Link> : null}
              </Inline>
            )}
          </Card>
        </Stack>
      )}
    </DetailPage>
  )
}
