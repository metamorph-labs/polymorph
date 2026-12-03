import {
  Badge,
  Card,
  CodeBlock,
  Grid,
  Heading,
  Hero,
  Inline,
  Link,
  List,
  Stack,
  Stat,
  Tabs,
  Text,
} from '@polymorph/react-ui'
import type { ReactNode } from 'react'

import { AgentSetup } from '../home/AgentSetup'
import { BuildFlow } from '../home/BuildFlow'
import { DemoGallery } from '../home/DemoGallery'
import { DEMOS } from '../home/demos'
import { LookPicker } from '../home/LookPicker'
import { useMeta } from '../meta'
import { SITE } from '../site'
import { OWN_THE_CODE, QUICK_START, TARGETS } from '../reference/install'
import { COUNTS, DESIGNED_SYSTEMS } from 'virtual:polymorph-docs/counts'

/**
 * The landing page. It makes one promise, that a person directs, an agent builds and Polymorph
 * keeps the result right, and then shows it: the demo apps, how a screen gets built and checked,
 * how an agent is set up, what an agent can do inside a finished product, and how to start.
 *
 * Its words are hand-written. Every number comes from the registry or from a list a test holds
 * to the tree, and every command comes from `src/reference/install.ts`.
 */

/**
 * What the validator prints for a screen spec that names a component the vocabulary does not
 * have, and for the same spec once the name is one of the three it offered. Both are the
 * validator's own wording.
 */
const CAUGHT = `$ polymorph validate inbox.screen.json
inbox.screen.json  $.root  no component called \`Modal\` — did you mean \`Dialog\`, \`Drawer\`, \`Popover\`?
1 fault.

$ polymorph validate inbox.screen.json
No violations.`

/**
 * What the validator prints for a Button given a `style` of its own in application code: the
 * fault, the fix it can apply, and the lawful ways to get a different look. The message is one
 * line in a terminal, and is broken here where a narrow terminal would wrap it.
 */
const STRAY_STYLE = `$ polymorph validate src/Billing.tsx
src/Billing.tsx:7:31  polymorph/no-raw-styles
  Unexpected \`style\` on <Button>. A member takes none, so the fix removes it.
  Set its \`variant="…"\` or \`tone="…"\` (rung 1). Other looks go in a
  \`<Bespoke reason="…">\` zone (rung 4).
    fix    remove the reported text
    use    variant (rung 1) · tone (rung 1) · <Bespoke reason> (rung 4)`

/**
 * One piece of work as an agent with a shell does it: find the component, check the code, apply
 * the fix the checker offers, then draw the screen at two sizes. Each line of output is the
 * tool's own. The search line is cut before its note on where the match came from, and the
 * render lines after the size of each picture.
 */
const SESSION = `$ polymorph search "confirm before deleting"
ConfirmDialog  overlays  A Dialog preset for confirming an action

$ polymorph validate inbox.screen.json
inbox.screen.json  $.root  no component called \`Modal\` — did you mean \`Dialog\`, \`Drawer\`, \`Popover\`?
1 fault.

$ polymorph fix src/Billing.tsx
src/Billing.tsx  rewritten: polymorph/no-raw-styles ×2
No violations.

$ polymorph render inbox.screen.json --system plain
plain + neutral, light
sampled phone  375×812
sampled desktop  1440×900
No layout faults.`

/** What the same vocabulary is drawn by: the web renderers, then the two native ones. */
const PLATFORMS = [
  'React',
  'Vue',
  'Svelte',
  'Solid',
  'Angular',
  'Web Components',
  'SwiftUI',
  'Jetpack Compose',
]

/** A destination's command to start a new app, from the install page's own list. */
function startCommand(value: string): string {
  return TARGETS.find((target) => target.value === value)?.create?.code ?? ''
}

const DESTINATIONS = [
  {
    value: 'web',
    label: 'Web',
    guide: '/guides/consuming',
    help: 'A new React app with the components, a theme, the lint rules, your agent’s files and a first screen. Add --framework for Vue, Svelte, Solid, Angular or plain HTML.',
    code: QUICK_START,
  },
  {
    value: 'ios',
    label: 'iOS',
    guide: '/guides/native',
    help: 'A small SwiftUI app you can open in Xcode and run right away.',
    code: startCommand('ios'),
  },
  {
    value: 'android',
    label: 'Android',
    guide: '/guides/native',
    help: 'A small Jetpack Compose app you can open in Android Studio.',
    code: startCommand('android'),
  },
] as const

function Section({
  id,
  title,
  lede,
  children,
}: {
  id?: string
  title: string
  lede: string
  children: ReactNode
}) {
  return (
    <Stack as="section" gap={6}>
      <Stack gap={2}>
        <Heading level={2} id={id}>
          {title}
        </Heading>
        <Text tone="secondary">{lede}</Text>
      </Stack>
      {children}
    </Stack>
  )
}

export function HomePage() {
  useMeta({})
  return (
    <Stack gap={10}>
      <Stack gap={7}>
        {/* A Hero rather than a PageHeader, because this page introduces the
            system and is not a working screen. */}
        <Hero
          align="center"
          title="You direct. Your agent builds. Polymorph keeps it right."
          lede="One UI system that you and your coding agent share, so every screen comes out consistent, accessible and yours, on the web and on mobile."
          actions={
            <>
              <Link variant="button" buttonVariant="solid" size="lg" href="#demos">
                Explore the demos
              </Link>
              <Link
                variant="button"
                buttonVariant="outline"
                tone="neutral"
                size="lg"
                href="/install"
              >
                Get started
              </Link>
              <Link variant="button" buttonVariant="ghost" tone="neutral" size="lg" href="/guides">
                Read the docs
              </Link>
            </>
          }
        />
        <Stack gap={3} align="center">
          {/* One row that wraps from its centre, so a phone keeps the names centred. */}
          <Inline gap={2} wrap justify="center">
            {PLATFORMS.map((platform) => (
              <Badge key={platform} variant="outline">
                {platform}
              </Badge>
            ))}
          </Inline>
          <Text size="sm" tone="secondary">
            Free and open source, under the MIT licence.
          </Text>
        </Stack>
        <BuildFlow />
      </Stack>

      <Section
        id="demos"
        title={`${DEMOS.length} apps. One system. No two alike.`}
        lede="Polymorph keeps an app coherent. It doesn’t give it a house style. Every app here is built from the same components, and each has its own type, corners, spacing, colour and motion."
      >
        <DemoGallery />
        <Text tone="secondary">
          The heavy parts are components too: charts, data tables, a rich text editor, date pickers,
          a command menu and a chat thread. Whole pages come ready-made as well, like a list page, a
          dashboard and a settings page, which is why a short request is enough to get a good
          screen.
        </Text>
      </Section>

      <Section
        title="From a direction to a working screen"
        lede="You don’t need a design system project before you can build. Four steps, and the first one takes a minute."
      >
        <Grid columns={2} gap={4}>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                1. Choose a look, or describe one
              </Heading>
              <Text>
                {`Start from one of ${DESIGNED_SYSTEMS.length} ready-made looks and ${COUNTS.palettes} palettes, or say what you’re after in plain words. Polymorph turns it into a theme and checks it, contrast included.`}
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                2. Say what the product should do
              </Heading>
              <Text>
                Give your agent a brief, or write the code yourself. People and agents use the same
                components, the same patterns and the same docs.
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                3. Build inside the system
              </Heading>
              <Text>
                {`${COUNTS.components} components and whole page layouts come with their spacing, their behaviour on a phone, their keyboard support and their native versions. Your code picks them and fills in the content.`}
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                4. Catch mistakes before they spread
              </Heading>
              <Text>
                Invent a component, reach for an option that doesn’t exist or slip in a one-off
                colour, and the checker says exactly where, and what to use instead.
              </Text>
            </Stack>
          </Card>
        </Grid>
        <Stack gap={3}>
          <Heading level={3}>A mistake, caught and fixed</Heading>
          <Text tone="secondary">
            An agent reached for a Modal. There isn’t one, so the checker offered the three
            components that do that job. The agent picked Dialog, and the screen passed.
          </Text>
          <CodeBlock label="The checker, before and after the fix">{CAUGHT}</CodeBlock>
        </Stack>
        <Stack gap={3}>
          <Heading level={3}>Then try it in another look</Heading>
          <Text tone="secondary">
            This is one screen, and nobody restyled it by hand. Pick a look and everything follows:
            the type, the corners, the spacing, the colours, even how things move.
          </Text>
        </Stack>
        <LookPicker />
      </Section>

      <Section
        title="Give your agent the same UI system your team uses"
        lede="Set it up once. Your agent then looks components up, checks its own work and fixes what the checker finds, before you ever see the screen."
      >
        <Grid columns={2} gap={5} align="start">
          <Stack gap={5}>
            <AgentSetup />
            <Inline gap={2} wrap>
              <Text tone="secondary">
                Prefer to write the code yourself? Install the same components, run the same
                commands and read the same docs. Nothing here is for agents only.
              </Text>
              <Link variant="standalone" href="/components">
                Browse the components
              </Link>
            </Inline>
          </Stack>
          <Card title="What your agent gets" headingLevel={3}>
            <List label="What an agent gets">
              <List.Item
                title="Skills"
                description="The way to build a screen, a theme or a whole app, step by step."
                href="/guides/harnesses"
              />
              <List.Item
                title="The system card"
                description="Every component, its options and the rules, in one short read."
                href="/system-card.md"
              />
              <List.Item
                title="Tools"
                description="Search, inspect, validate, draw a screen at phone and desktop size, and write the code."
                href="/guides/tooling"
              />
              <List.Item
                title="Mistakes it can fix"
                description="Each fault says where it is and what is allowed instead."
                href="/guides/rules"
              />
            </List>
          </Card>
        </Grid>
        <Stack gap={3}>
          <Heading level={3}>It stays on brand without being told</Heading>
          <Text tone="secondary">
            Here an agent gave a button a purple of its own. The checker refused the style, offered
            to remove it, and named what the agent could do instead: use a look the theme already
            has, or mark the spot as a deliberate one-off.
          </Text>
          <CodeBlock label="The checker on a one-off style">{STRAY_STYLE}</CodeBlock>
        </Stack>
        <Stack gap={3}>
          <Heading level={3}>A whole job, start to finish</Heading>
          <Text tone="secondary">
            This is what your agent runs while you’re doing something else. It finds the right
            component, checks its work, lets the checker fix what has only one right answer, and
            draws the screen at phone and desktop size to make sure nothing overflows.
          </Text>
          <CodeBlock label="An agent’s commands and what came back">{SESSION}</CodeBlock>
        </Stack>
      </Section>

      <Section
        title="Agents can work inside your product, too"
        lede="Everything above is about agents building your app. These two are about agents using it once it’s running."
      >
        <Grid columns={2} gap={4}>
          <Card
            title="Screens a model writes while your product runs"
            headingLevel={3}
            href="/guides/run-time-screens"
            label="How run-time screens work"
          >
            <Stack gap={3}>
              <Text>
                A model sends back a short description of a screen, and your product draws it as it
                arrives, with your real components and your theme.
              </Text>
              <List label="What keeps a generated screen safe">
                <List.Item title="You choose which components it may use" />
                <List.Item title="It carries data, never code or styling" />
                <List.Item title="A press comes back to your product as data" />
                <List.Item title="Drawn live on the web today; on iOS and Android it becomes source" />
              </List>
            </Stack>
          </Card>
          <Card
            title="An interface an agent can read and use"
            headingLevel={3}
            href="/guides/agents"
            label="How agents use an interface"
          >
            <Stack gap={3}>
              <Text>
                An agent sees your web app as named controls with states, not as a screenshot to
                click on. It asks what is on the page, finds a control and uses it.
              </Text>
              <List label="What keeps an agent in bounds">
                <List.Item title="Your rules can hide a control or refuse an action" />
                <List.Item title="Passwords and other secrets are never shown to it" />
                <List.Item title="A person confirms anything destructive" />
                <List.Item title="Each change is reported, so your app can keep its own record" />
              </List>
            </Stack>
          </Card>
        </Grid>
        <Inline gap={2} wrap>
          <Text tone="secondary">
            Building a chat product? The thread, the messages, an agent’s plan and its approval
            requests are components as well.
          </Text>
          <Link variant="standalone" href="/guides/conversation">
            Build a chat screen
          </Link>
        </Inline>
      </Section>

      <Section
        title="Also in the box"
        lede="The things you’d otherwise find out you need three months in."
      >
        <Grid columns={3} gap={4}>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                Accessible, and tested for it
              </Heading>
              <Text>
                Contrast is checked for every look, and every component works from the keyboard, in
                Chrome, Firefox and Safari. There’s a higher-contrast setting too.
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                Any language
              </Heading>
              <Text>
                Every word a component shows can be replaced with yours, and layouts flip for
                right-to-left languages.
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                No build needed
              </Heading>
              <Text>
                A plain HTML page can use the components from a script tag. Handy for a prototype or
                a page you don’t want a toolchain for.
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                Room for one-offs
              </Heading>
              <Text>
                A campaign page or a truly custom screen goes in a marked zone where the rules step
                back. You can host another library’s component the same way.
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                Own the code if you want
              </Heading>
              <Text>
                Copy any component’s source into your repo, see what you changed, and pull in
                updates for the files you left alone.
              </Text>
            </Stack>
          </Card>
          <Card>
            <Stack gap={2}>
              <Heading level={3} size="md">
                One redesign, every screen
              </Heading>
              <Text>
                Your theme is two small files. Change them and the whole product follows, on the web
                and on mobile.
              </Text>
            </Stack>
          </Card>
        </Grid>
        <Grid columns={4} gap={4}>
          <Card>
            <Stat label="Components" value={String(COUNTS.components)} />
          </Card>
          <Card>
            <Stat label="Frameworks and platforms" value={String(COUNTS.renderers)} />
          </Card>
          <Card>
            {/* Counted apart from palettes because they are different things: a
                system is how things are built and a palette is colour. Any
                palette works on any system. */}
            <Stat label="Ready-made looks" value={String(DESIGNED_SYSTEMS.length)} />
          </Card>
          <Card>
            <Stat label="Colour palettes" value={String(COUNTS.palettes)} />
          </Card>
        </Grid>
      </Section>

      <Section
        title="Start with an agent, or write it yourself"
        lede="Both doors lead to the same app. Pick where it’s going, run one command, and you’re looking at a first screen."
      >
        <Tabs tabs={DESTINATIONS.map(({ value, label }) => ({ value, label }))} defaultValue="web">
          {DESTINATIONS.map((destination) => (
            <Tabs.Content key={destination.value} value={destination.value}>
              <Stack gap={3}>
                <Text tone="secondary">{destination.help}</Text>
                <CodeBlock copyable copyLabel="Copy" label={`Start a new ${destination.label} app`}>
                  {destination.code}
                </CodeBlock>
                <Link variant="standalone" href={destination.guide}>
                  {`The complete ${destination.label} guide`}
                </Link>
              </Stack>
            </Tabs.Content>
          ))}
        </Tabs>
        <Grid columns={2} gap={4}>
          <Card
            title="Build with an agent"
            headingLevel={3}
            href="/install#agents"
            label="Set up your agent"
          >
            <Text>
              The new app already has your agent’s files in it. Open it in Claude Code, Codex or
              Cursor and give it a first brief. Adding Polymorph to an app you already have takes
              one more command.
            </Text>
          </Card>
          <Card
            title="Build it yourself"
            headingLevel={3}
            href="/install#frameworks"
            label="Add Polymorph to your app"
          >
            <Stack gap={3}>
              <Text>
                Install the packages, browse the components and write screens in your own code. Or
                copy the components in and own them:
              </Text>
              <CodeBlock label="Copy components into your repo">{OWN_THE_CODE.code}</CodeBlock>
            </Stack>
          </Card>
        </Grid>
        <Inline gap={3} wrap justify="center">
          <Link variant="button" buttonVariant="solid" size="lg" href="/install">
            Get started
          </Link>
          <Link variant="button" buttonVariant="outline" tone="neutral" size="lg" href="/guides">
            Read the docs
          </Link>
          <Link
            variant="button"
            buttonVariant="ghost"
            tone="neutral"
            size="lg"
            href={SITE.repository}
          >
            Explore on GitHub
          </Link>
        </Inline>
      </Section>
    </Stack>
  )
}
