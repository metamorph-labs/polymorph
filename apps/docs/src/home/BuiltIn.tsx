import {
  Badge,
  Card,
  Grid,
  Heading,
  Inline,
  Link,
  Separator,
  Stack,
  Stat,
  Text,
} from '@polymorph/react-ui'
import { COUNTS } from 'virtual:polymorph-docs/counts'

/**
 * The parts are built already, and how they look is the reader's to decide. The first row says
 * what is in the box, with its two counts read from the registry. The second shows how a product
 * departs from it where it needs to: the last three rungs of the exception ladder
 * (`docs/rules.md`), in its order. The look itself is the first step of How it works, so it is not
 * repeated here.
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
      <Grid columns={2} gap={7}>
        <Stack gap={3}>
          <Heading level={3}>Customise as per your needs</Heading>
          <Text tone="secondary">
            Polymorph has a built-in mechanism that lets you customise specific parts of your UI.
          </Text>
          <Inline>
            <Link variant="standalone" href="/guides/rules">
              How customising works
            </Link>
          </Inline>
        </Stack>
        <Card>
          <Stack gap={5}>
            {CHANGES.map((change, index) => (
              <Stack key={change.title} gap={5}>
                {index === 0 ? null : <Separator />}
                <Stack gap={2}>
                  <Inline>
                    <Badge tone="accent" variant="soft">
                      {change.reach}
                    </Badge>
                  </Inline>
                  <Heading level={4}>{change.title}</Heading>
                  <Text tone="secondary">{change.text}</Text>
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Card>
      </Grid>
    </Stack>
  )
}
