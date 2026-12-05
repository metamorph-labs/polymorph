import { Badge, Card, Grid, Heading, Inline, Link, Stack, Stat, Text } from '@polymorph/react-ui'
import { COUNTS } from 'virtual:polymorph-docs/counts'

/**
 * The parts are built already, and how they look is the reader's to decide. The first row says
 * what is in the box, with its two counts read from the registry. The second shows how far a
 * product can move from it, from every screen at once down to a component of its own, in the
 * order of the exception ladder (`docs/rules.md`).
 */

const COMPONENTS = [
  'Data table',
  'Charts',
  'Date picker',
  'Command menu',
  'Rich text',
  'Chat thread',
]
const PAGES = ['List', 'Dashboard', 'Settings', 'Sign-in', 'Search', 'Chat']

const CHANGES = [
  {
    reach: 'Every screen',
    title: 'Your look',
    text: 'Pick a ready-made look and palette, or set the decisions yourself in two small files.',
  },
  {
    reach: 'One component',
    title: 'A variant',
    text: 'Every component comes in variants, tones and sizes. Pick the one that fits.',
  },
  {
    reach: 'One area',
    title: 'Denser or calmer',
    text: 'Make one table denser or set one panel in another tone, and leave the rest of the page alone.',
  },
  {
    reach: 'One value',
    title: 'A small adjustment',
    text: 'Change one spacing or size on one component. It’s allowed, and it’s counted so it doesn’t spread.',
  },
  {
    reach: 'One zone',
    title: 'Anything you like',
    text: 'A campaign page or another library’s component goes in a marked zone where the rules step back.',
  },
  {
    reach: 'Your own',
    title: 'New components',
    text: 'Add a component of your own, or copy ours into your repo and own the code. Both are held to the same checks.',
  },
] as const

function InTheBox({
  label,
  value,
  text,
  names,
}: {
  label: string
  value: number
  text: string
  names: readonly string[]
}) {
  return (
    <Card>
      <Stack gap={4}>
        <Stat label={label} value={String(value)} />
        <Text tone="secondary">{text}</Text>
        <Inline gap={2} wrap>
          {names.map((name) => (
            <Badge key={name} variant="outline">
              {name}
            </Badge>
          ))}
        </Inline>
      </Stack>
    </Card>
  )
}

export function BuiltIn() {
  return (
    <Stack gap={8}>
      <Stack gap={4}>
        <Grid columns={2} gap={5}>
          <InTheBox
            label="Components"
            value={COUNTS.components}
            text="From buttons and forms to the heavy parts, each one tested with a keyboard in three browsers."
            names={COMPONENTS}
          />
          <InTheBox
            label="Whole pages"
            value={COUNTS.pages}
            text="Ready-made pages and the app frame around them, so a short request is enough to get a good screen."
            names={PAGES}
          />
        </Grid>
        <Stack align="center">
          <Link variant="standalone" href="/components">
            Browse the components
          </Link>
        </Stack>
      </Stack>
      <Stack gap={5}>
        <Stack gap={2}>
          <Heading level={3}>Change as much or as little as you need</Heading>
          <Text tone="secondary">
            Start with the whole product and narrow down. Each step reaches less, so a one-off stays
            a one-off.
          </Text>
        </Stack>
        <Grid columns={3} gap={5}>
          {CHANGES.map((change) => (
            <Card key={change.title}>
              <Stack gap={3}>
                <Inline>
                  <Badge tone="accent" variant="soft">
                    {change.reach}
                  </Badge>
                </Inline>
                <Stack gap={2}>
                  <Heading level={4}>{change.title}</Heading>
                  <Text tone="secondary">{change.text}</Text>
                </Stack>
              </Stack>
            </Card>
          ))}
        </Grid>
        <Stack align="center">
          <Link variant="standalone" href="/guides/theming">
            How theming works
          </Link>
        </Stack>
      </Stack>
    </Stack>
  )
}
