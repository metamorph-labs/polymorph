import {
  Avatar,
  Badge,
  Card,
  DescriptionList,
  DetailPage,
  EmptyState,
  Grid,
  Heading,
  Hero,
  Inline,
  Link,
  Markdown,
  Stack,
  Stat,
  Text,
} from '@polymorph/react-ui'

import { STORIES, storyOf } from '../content/stories'
import { planOf } from '../data/plans'
import { navigate, paths } from '../router'
import { CUSTOMERS } from '../words/pages'

/** The customers page: three stories, each a card that leads to the story. */
export function CustomersPage() {
  const words = CUSTOMERS
  return (
    <Stack gap={7}>
      <Hero title={words.title} lede={words.lede} />
      <Grid columns={3} gap={5} align="stretch">
        {STORIES.map((story) => (
          <Card
            key={story.slug}
            as="article"
            href={paths.story(story.slug)}
            label={words.read(story.business)}
          >
            <Stack gap={5}>
              <Inline gap={3} align="center">
                <Avatar name={story.person} size="lg" />
                <Stack gap={0}>
                  <Text size="sm">{story.person}</Text>
                  <Text size="sm" tone="secondary">
                    {`${story.role}, ${story.place}`}
                  </Text>
                </Stack>
              </Inline>
              <Stack gap={3}>
                <Heading level={2} size="lg">
                  {story.title}
                </Heading>
                <Text tone="secondary">{story.summary}</Text>
              </Stack>
              <Inline gap={2} wrap>
                <Badge>{story.trade}</Badge>
                <Badge tone="accent">{planOf(story.plan).name}</Badge>
              </Inline>
            </Stack>
          </Card>
        ))}
      </Grid>
      <Stack as="section" gap={4}>
        <Heading level={2}>{words.results}</Heading>
        <Grid columns={3} gap={5}>
          {STORIES.map((story) => {
            const first = story.results[0]!
            return (
              <Stat
                key={story.slug}
                label={`${story.business}: ${first.label.toLowerCase()}`}
                value={first.value}
                description={first.note}
              />
            )
          })}
        </Grid>
      </Stack>
    </Stack>
  )
}

export interface StoryPageProps {
  slug: string
}

/** One story: the writing in the main column, who it is about and the numbers beside it. */
export function StoryPage({ slug }: StoryPageProps) {
  const words = CUSTOMERS.story
  const story = storyOf(slug)
  if (story === undefined) {
    return (
      <DetailPage
        title={CUSTOMERS.stories}
        backLabel={words.back}
        onBack={() => navigate(paths.customers)}
      >
        <EmptyState
          icon="search"
          title={words.missing.title}
          headingLevel={2}
          description={words.missing.body}
          action={
            <Link variant="button" buttonVariant="solid" href={paths.customers}>
              {words.missing.action}
            </Link>
          }
        />
      </DetailPage>
    )
  }
  const others = STORIES.filter((other) => other.slug !== story.slug)
  return (
    <DetailPage
      title={story.title}
      backLabel={words.back}
      onBack={() => navigate(paths.customers)}
      meta={
        <Inline gap={3} align="center" wrap>
          <Avatar name={story.person} />
          <Text size="sm">{`${story.person}, ${story.role.toLowerCase()} at ${story.business}`}</Text>
          <Badge tone="accent">{planOf(story.plan).name}</Badge>
        </Inline>
      }
      actions={
        <Link variant="button" buttonVariant="solid" href={paths.signUp(story.plan)}>
          {words.start}
        </Link>
      }
      stickyAside
      aside={
        <Stack gap={5}>
          <Card title={words.about}>
            <DescriptionList
              items={[
                { term: words.facts.who, detail: story.person },
                { term: words.facts.trade, detail: story.trade },
                { term: words.facts.place, detail: story.place },
                { term: words.facts.plan, detail: planOf(story.plan).name },
                { term: words.facts.since, detail: story.since },
              ]}
            />
          </Card>
          <Card title={words.next}>
            <Stack as="ul" gap={3}>
              {others.map((other) => (
                <li key={other.slug}>
                  <Link variant="standalone" href={paths.story(other.slug)}>
                    {other.title}
                  </Link>
                </li>
              ))}
            </Stack>
          </Card>
        </Stack>
      }
    >
      <Stack gap={6}>
        <Text>{story.summary}</Text>
        <Inline gap={7} align="start" wrap>
          {story.results.map((result) => (
            <Stat
              key={result.label}
              label={result.label}
              value={result.value}
              description={result.note}
            />
          ))}
        </Inline>
        <Markdown>{story.body}</Markdown>
      </Stack>
    </DetailPage>
  )
}
