import {
  Badge,
  Card,
  Code,
  Grid,
  Heading,
  Inline,
  Link,
  PageHeader,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { PAGES_ROOT } from './pages/routes'
import { RELAY_ROOT } from './relay/routes'
import { navigate } from './router'

/**
 * The index of the samples: Relay, the seven sample pages and the hosted components. Each is
 * composed from the vocabulary with no stylesheet of its own, and each renders under the pairing
 * the document wears. Relay's settings screen chooses that pairing, and the theme runtime keeps
 * the choice for every page of the app.
 */

const EXEMPLARS: {
  slug: string
  product: string
  archetype: string
  domain: string
  blurb: string
}[] = [
  {
    slug: 'analytics',
    product: 'Meter',
    archetype: 'Dashboard',
    domain: 'Product analytics',
    blurb: 'A stat band, two chart panels and a traffic donut — the observing screen.',
  },
  {
    slug: 'crm',
    product: 'Ledger',
    archetype: 'List page',
    domain: 'Sales CRM',
    blurb: 'Accounts under filters, a summary band and the empty story every list owes.',
  },
  {
    slug: 'project',
    product: 'Sprintline',
    archetype: 'Detail page',
    domain: 'Project tracker',
    blurb: 'One issue, whole: identity row, tabbed body, a timeline and the aside.',
  },
  {
    slug: 'onboarding',
    product: 'Northbeam',
    archetype: 'Form page',
    domain: 'Workspace onboarding',
    blurb: 'A stepper over form cards — the committing row with exactly one solid button.',
  },
  {
    slug: 'billing',
    product: 'Meter — billing',
    archetype: 'Settings page',
    domain: 'Plans & billing',
    blurb: 'Setting rows in groups: plan, payment, invoices, and the danger at the end.',
  },
  {
    slug: 'signin',
    product: 'Northbeam — sign in',
    archetype: 'Auth page',
    domain: 'Authentication',
    blurb: 'The centred card: fields, one solid action, the other-account sentence.',
  },
  {
    slug: 'assistant',
    product: 'Pilot',
    archetype: 'Conversation page',
    domain: 'Workspace assistant',
    blurb:
      'A thread of turns — reasoning, a tool, sources, an approval — a composer that streams, and the artifact beside it.',
  },
]

export function IndexPage() {
  return (
    <Stack gap={8} p={7}>
      <PageHeader
        title="Samples"
        description="Products built from the vocabulary and nothing else: no stylesheet, no className and no style outside a declared exception."
      />

      <Stack as="section" gap={4}>
        <Heading level={2}>Relay</Heading>
        <Text>
          The demo product: a support inbox with a queue, a ticket, a validated form and settings,
          with two declared exceptions, which <Code>pnpm inventory</Code> prints by name. Its
          settings choose the system, palette, mode, density and motion every page here wears.
        </Text>
        <Inline gap={3}>
          <Link href={RELAY_ROOT} onNavigate={navigate} variant="button" tone="accent">
            Open Relay
          </Link>
        </Inline>
      </Stack>

      <Stack as="section" gap={4}>
        <Heading level={2}>Sample pages</Heading>
        <Text>
          Whole screens, one for each page archetype but the app shell, each a different product.
        </Text>
        <Grid columns={3} gap={4}>
          {EXEMPLARS.map((exemplar) => (
            <Card key={exemplar.slug}>
              <Stack gap={3}>
                <Inline gap={2} wrap>
                  <Heading level={3}>{exemplar.product}</Heading>
                  <Badge tone="neutral">{exemplar.archetype}</Badge>
                </Inline>
                <Text size="sm" tone="secondary">
                  {exemplar.domain}
                </Text>
                <Text size="sm" tone="secondary">
                  {exemplar.blurb}
                </Text>
                <Inline gap={2}>
                  <Link
                    href={`${PAGES_ROOT}/${exemplar.slug}`}
                    onNavigate={navigate}
                    variant="button"
                    buttonVariant="outline"
                    size="sm"
                  >
                    {`Open ${exemplar.product}`}
                  </Link>
                </Inline>
              </Stack>
            </Card>
          ))}
        </Grid>
      </Stack>

      <Stack as="section" gap={4}>
        <Heading level={2}>Hosted components</Heading>
        <Text>
          Two components from other libraries, a map and a rich-text editor, each inside the
          declared boundary that names its library and the reason no member does the job.
        </Text>
        <Inline gap={3}>
          <Link href="/hosted" onNavigate={navigate} variant="button" buttonVariant="outline">
            Open the hosted components
          </Link>
        </Inline>
      </Stack>

      <Stack as="section" gap={4}>
        <Heading level={2}>Studio and the galleries</Heading>
        <Text>
          Studio, where a designer makes a product&rsquo;s own system and screens, and every
          member&rsquo;s gallery are pages of the docs site. Run <Code>pnpm dev</Code> and open{' '}
          <Code>/studio</Code> or <Code>/components</Code>.
        </Text>
      </Stack>
    </Stack>
  )
}
