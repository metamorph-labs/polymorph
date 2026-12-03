import {
  Avatar,
  Card,
  Carousel,
  Grid,
  Heading,
  Hero,
  Image,
  Inline,
  Lightbox,
  Link,
  Stack,
  Stat,
  Text,
} from '@polymorph/react-ui'

import { PICTURE_RATIO, picture } from '../art/pictures'
import { FEATURES, NUMBERS, QUOTES } from '../content/site'
import { paths } from '../router'
import { HOME } from '../words/site'

/** The four feature sections the home page shows. The features page has all five. */
const SHOWN = FEATURES.slice(0, 4)

/**
 * The home page: the opener, the product's picture, what it does in four sections, the numbers,
 * what customers say, and one more ask. It is composed from layout members, because no archetype
 * is a page a visitor only reads.
 */
export function HomePage() {
  const dashboard = picture('dashboard')
  const gallery = [dashboard, ...SHOWN.map((feature) => picture(feature.picture))]
  return (
    <Stack gap={9}>
      <Stack gap={6}>
        <Hero
          title={HOME.title}
          lede={HOME.lede}
          actions={
            <>
              <Link variant="button" buttonVariant="solid" size="lg" href={paths.signUp()}>
                {HOME.start}
              </Link>
              <Link
                variant="button"
                buttonVariant="outline"
                tone="neutral"
                size="lg"
                href={paths.pricing}
              >
                {HOME.pricing}
              </Link>
            </>
          }
        />
        <Text tone="secondary">{HOME.noCard}</Text>
        <Card
          media={
            <Lightbox
              label={HOME.picture.label}
              images={gallery}
              trigger={
                <Image
                  src={dashboard.src}
                  alt={dashboard.alt}
                  aspectRatio={PICTURE_RATIO}
                  fetchPriority="high"
                />
              }
            />
          }
        >
          <Text size="sm" tone="secondary">
            {HOME.picture.caption}
          </Text>
        </Card>
      </Stack>

      <Stack as="section" gap={7}>
        <Stack gap={3}>
          <Heading level={2}>{HOME.how.title}</Heading>
          <Text tone="secondary">{HOME.how.lede}</Text>
        </Stack>
        <Grid columns={2} gap={6}>
          {SHOWN.map((feature, index) => {
            const drawn = picture(feature.picture)
            return (
              <Card
                key={feature.id}
                as="article"
                media={
                  <Lightbox
                    label={HOME.picture.label}
                    images={gallery}
                    defaultIndex={index + 1}
                    trigger={
                      <Image
                        src={drawn.src}
                        alt={drawn.alt}
                        aspectRatio={PICTURE_RATIO}
                        loading="lazy"
                      />
                    }
                  />
                }
              >
                <Stack gap={4}>
                  <Heading level={3}>{feature.title}</Heading>
                  <Text>{feature.body}</Text>
                  <Link variant="standalone" href={paths.feature(feature.id)}>
                    {`${HOME.how.more}: ${feature.name.toLowerCase()}`}
                  </Link>
                </Stack>
              </Card>
            )
          })}
        </Grid>
      </Stack>

      <Stack as="section" gap={5}>
        <Heading level={2}>{HOME.numbers.title}</Heading>
        <Grid columns={4} gap={5}>
          {NUMBERS.map((number) => (
            <Stat
              key={number.label}
              label={number.label}
              value={number.value}
              description={number.description}
            />
          ))}
        </Grid>
        <Text size="sm" tone="secondary">
          {HOME.numbers.note}
        </Text>
      </Stack>

      <Stack as="section" gap={5}>
        <Heading level={2}>{HOME.quotes.title}</Heading>
        <Carousel
          label={HOME.quotes.label}
          previousLabel={HOME.quotes.previous}
          nextLabel={HOME.quotes.next}
          loop
          slides={QUOTES.map((quote) => ({
            id: quote.id,
            label: quote.person,
            content: (
              <Card>
                <Stack gap={5} p={4}>
                  <blockquote>
                    <Text>{`“${quote.text}”`}</Text>
                  </blockquote>
                  <Inline gap={3} align="center" justify="between" wrap>
                    <Inline gap={3} align="center">
                      <Avatar name={quote.person} />
                      <Stack gap={0}>
                        <Text size="sm">{quote.person}</Text>
                        <Text size="sm" tone="secondary">
                          {quote.role}
                        </Text>
                      </Stack>
                    </Inline>
                    {quote.story === undefined ? null : (
                      <Link variant="standalone" href={paths.story(quote.story)}>
                        {HOME.quotes.story}
                      </Link>
                    )}
                  </Inline>
                </Stack>
              </Card>
            ),
          }))}
        />
      </Stack>

      <Card as="section">
        <Stack gap={5} p={4}>
          <Stack gap={3}>
            <Heading level={2}>{HOME.close.title}</Heading>
            <Text>{HOME.close.body}</Text>
          </Stack>
          <Inline gap={3} wrap>
            <Link variant="button" buttonVariant="solid" href={paths.signUp()}>
              {HOME.close.start}
            </Link>
            <Link variant="button" buttonVariant="outline" tone="neutral" href={paths.contact}>
              {HOME.close.talk}
            </Link>
          </Inline>
        </Stack>
      </Card>
    </Stack>
  )
}
