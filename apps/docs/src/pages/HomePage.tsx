import {
  Card,
  CodeBlock,
  Grid,
  Heading,
  Hero,
  Inline,
  Link,
  List,
  Stack,
  Tabs,
  Text,
} from '@polymorph/react-ui'
import type { ReactNode } from 'react'

import { AgentSetup } from '../home/AgentSetup'
import { BuiltIn } from '../home/BuiltIn'
import { DemoSwitcher } from '../home/DemoSwitcher'
import { HowItWorks } from '../home/HowItWorks'
import { LOGO_BOX, LOGO_MARKS } from '../harness/logo-marks'
import { LogoRow } from '../harness/LogoRow'
import { useMeta } from '../meta'
import { SITE } from '../site'
import { OWN_THE_CODE, QUICK_START, TARGETS } from '../reference/install'

/**
 * The landing page. It makes one promise, that a person directs, an agent builds and Polymorph
 * keeps the result right, and then shows it: the demo apps, how a screen gets built and checked,
 * how an agent is set up, what an agent can do inside a finished product, and how to start.
 *
 * Its words are hand-written. Every number comes from the registry or from a list a test holds
 * to the tree, and every command comes from `src/reference/install.ts`.
 */

/** What the same vocabulary is drawn by: the web renderers, then the two native ones. */
const PLATFORM_NAMES = [
  'React',
  'Vue',
  'Svelte',
  'Solid',
  'Angular',
  'Web Components',
  'iOS',
  'Android',
] as const

const PLATFORMS = PLATFORM_NAMES.map((name) => {
  const d = (LOGO_MARKS as Record<string, string | undefined>)[name]
  return d ? { name, mark: { viewBox: LOGO_BOX, d } } : { name }
})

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
  lede?: string
  children: ReactNode
}) {
  return (
    <Stack as="section" gap={6}>
      <Stack gap={2}>
        <Heading level={2} id={id}>
          {title}
        </Heading>
        {lede ? <Text tone="secondary">{lede}</Text> : null}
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
          title="Build exceptional UI, effortlessly"
          lede="Polymorph gives your agents the UI infrastructure to build web and mobile apps with speed, consistency, and design-system compliance. It encodes your design system, interaction patterns, and accessibility standards—and enforces them on every screen."
          actions={
            <>
              <Link variant="button" buttonVariant="solid" size="lg" href="/install">
                Get started
              </Link>
              <Link variant="button" buttonVariant="outline" tone="neutral" size="lg" href="#demos">
                See the demo apps
              </Link>
            </>
          }
        />
        <Stack gap={3}>
          <LogoRow label="Frameworks and platforms" items={PLATFORMS} />
          <Stack align="center">
            <Text size="sm" tone="secondary">
              Free and open source, under the MIT licence.
            </Text>
          </Stack>
        </Stack>
      </Stack>

      <Section id="demos" title="See what agents can build on Polymorph">
        <DemoSwitcher />
      </Section>

      <Section title="How it works">
        <HowItWorks />
      </Section>

      <Section
        title="Build fast. Make it yours."
        lede="Start from parts that are already built and tested, then shape them as far as you need. Components carry no style of their own and adapt to your design system. You can build unique, distinctive UI quickly."
      >
        <BuiltIn />
      </Section>

      <Section title="Agent friendly" lede="Easily add Polymorph to your agent and get going.">
        <AgentSetup />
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
