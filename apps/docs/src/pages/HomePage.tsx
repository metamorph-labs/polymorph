import { Heading, Hero, Link, Stack, Text } from '@polymorph/react-ui'
import type { ReactNode } from 'react'

import { AgentAccessible } from '../home/AgentAccessible'
import { AgentSetup } from '../home/AgentSetup'
import { BuiltIn } from '../home/BuiltIn'
import { DemoSwitcher } from '../home/DemoSwitcher'
import { Features } from '../home/Features'
import { GenerativeUI } from '../home/GenerativeUI'
import { HowItWorks } from '../home/HowItWorks'
import { LOGO_BOX, LOGO_MARKS } from '../harness/logo-marks'
import { LogoRow } from '../harness/LogoRow'
import { useMeta } from '../meta'

/**
 * The landing page. It makes one promise, that agents build good UI on Polymorph and Polymorph
 * keeps it right, and then shows it: the demo apps, how it works, what is built in and how far it
 * can be changed, how to start, the screens a model writes, how an agent uses a running app, and
 * what else comes with it.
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
            <Text size="sm" tone="secondary">
              Brought to you with ♥ by Metamorph Inc.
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

      <Section
        title="Generative UI"
        lede="Let your agents generate interactive UI on the fly. A model answers with a screen made of your components, in your look."
      >
        <GenerativeUI />
        <Stack align="center">
          <Link variant="standalone" href="/guides/run-time-screens">
            How generative UI works
          </Link>
        </Stack>
      </Section>

      <Section
        title="Agent accessible"
        lede="Every component tells an agent what it is, what state it’s in and what it can do. Agents use your app through tools instead of guessing from screenshots, and the browser can reach the same tools through WebMCP."
      >
        <AgentAccessible />
        <Stack align="center">
          <Link variant="standalone" href="/guides/agents">
            How agents use your UI
          </Link>
        </Stack>
      </Section>

      <Section title="Also in the box">
        <Features />
      </Section>

      {/* Last, so a reader who has seen what the system does ends on how to
          start. The hero's button takes a reader who is ready sooner to the
          install page. */}
      <Section
        title="Get started"
        lede="Add Polymorph to your agent, or start a new app for the web, iOS or Android."
      >
        <AgentSetup />
      </Section>
    </Stack>
  )
}
