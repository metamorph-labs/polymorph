import {
  Badge,
  Card,
  Collapsible,
  Grid,
  Heading,
  Hero,
  HoverCard,
  Image,
  Inline,
  Kbd,
  Lightbox,
  Link,
  Stack,
  TableOfContents,
  Text,
} from '@polymorph/react-ui'

import { PICTURE_RATIO, picture } from '../art/pictures'
import { FEATURES } from '../content/site'
import { paths } from '../router'
import { FEATURES_PAGE } from '../words/site'

/** The features every plan has. The rest need a paid plan. */
const ON_EVERY_PLAN = new Set(['invoices', 'payments'])

/**
 * The features page: five sections a visitor jumps between from the list at the top, then the
 * keys, what the product leaves out, and the way on to the prices.
 */
export function FeaturesPage() {
  const words = FEATURES_PAGE
  const gallery = FEATURES.map((feature) => picture(feature.picture))
  const glossary = words.glossary.reverseCharge
  return (
    <Stack gap={8}>
      <Hero title={words.title} lede={words.lede} />
      <Card>
        <TableOfContents
          label={words.toc}
          items={[
            ...FEATURES.map((feature) => ({ id: feature.id, label: feature.name })),
            { id: 'keyboard', label: words.shortcuts.title },
          ]}
        />
      </Card>

      {FEATURES.map((feature, index) => {
        const drawn = picture(feature.picture)
        return (
          <Grid key={feature.id} as="section" columns={2} gap={7} align="center">
            <Stack gap={4}>
              <Inline>
                <Badge tone={ON_EVERY_PLAN.has(feature.id) ? 'neutral' : 'accent'}>
                  {ON_EVERY_PLAN.has(feature.id) ? words.plans.all : words.plans.paid}
                </Badge>
              </Inline>
              <Heading level={2} id={feature.id}>
                {feature.title}
              </Heading>
              <Text>{feature.body}</Text>
              <Stack as="ul" gap={2}>
                {feature.points.map((point) => (
                  <li key={point}>
                    <Text size="sm">{point}</Text>
                  </li>
                ))}
              </Stack>
              {feature.id === 'invoices' ? (
                <Inline gap={2} wrap>
                  <Text size="sm" tone="secondary">
                    {words.taxNote.before}
                  </Text>
                  <HoverCard
                    content={
                      <Stack gap={2}>
                        <Heading level={4}>{glossary.title}</Heading>
                        <Text size="sm">{glossary.text}</Text>
                      </Stack>
                    }
                  >
                    <Link href={paths.article('business-details')}>{glossary.term}</Link>
                  </HoverCard>
                  <Text size="sm" tone="secondary">
                    {words.taxNote.after}
                  </Text>
                </Inline>
              ) : null}
            </Stack>
            <Card
              media={
                <Lightbox
                  label={words.pictures}
                  images={gallery}
                  defaultIndex={index}
                  trigger={
                    <Image
                      src={drawn.src}
                      alt={drawn.alt}
                      aspectRatio={PICTURE_RATIO}
                      loading={index === 0 ? 'eager' : 'lazy'}
                    />
                  }
                />
              }
            />
          </Grid>
        )
      })}

      <Stack as="section" gap={5}>
        <Stack gap={3}>
          <Heading level={2} id="keyboard">
            {words.shortcuts.title}
          </Heading>
          <Text>{words.shortcuts.body}</Text>
        </Stack>
        <Grid columns={4} gap={4}>
          {words.shortcuts.rows.map((row) => (
            <Card key={row.does}>
              <Stack gap={3}>
                <Inline gap={2} align="center">
                  {row.keys.map((key, at) => (
                    <Inline key={key} gap={2} align="center">
                      {at > 0 ? (
                        <Text size="sm" tone="secondary">
                          {words.shortcuts.then}
                        </Text>
                      ) : null}
                      <Kbd>{key}</Kbd>
                    </Inline>
                  ))}
                </Inline>
                <Text size="sm">{row.does}</Text>
              </Stack>
            </Card>
          ))}
        </Grid>
        <Inline>
          <Link variant="standalone" href={paths.article('keyboard')}>
            {words.shortcuts.all}
          </Link>
        </Inline>
      </Stack>

      <Stack as="section" gap={4}>
        <Heading level={2}>{words.not.title}</Heading>
        <Collapsible label={words.not.label}>
          <Text>{words.not.body}</Text>
        </Collapsible>
      </Stack>

      <Card as="section">
        <Inline gap={5} justify="between" align="center" wrap p={4}>
          <Heading level={2}>{words.close.title}</Heading>
          <Inline gap={3} wrap>
            <Link variant="button" buttonVariant="solid" href={paths.pricing}>
              {words.close.action}
            </Link>
            <Link variant="button" buttonVariant="outline" tone="neutral" href={paths.signUp()}>
              {words.close.start}
            </Link>
          </Inline>
        </Inline>
      </Card>
    </Stack>
  )
}
