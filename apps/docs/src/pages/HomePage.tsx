import { Heading, Hero, Icon, Inline, Link, Stack, Tabs, Text } from '@polymorph/react-ui'
import type { ReactNode } from 'react'

import { AgentAccessible } from '../home/AgentAccessible'
import { StartPrompt } from '../home/StartPrompt'
import { BuiltIn } from '../home/BuiltIn'
import { DemoSwitcher } from '../home/DemoSwitcher'
import { DEMOS } from '../home/demos'
import { Features } from '../home/Features'
import { GenerativeUI } from '../home/GenerativeUI'
import { HowItWorks } from '../home/HowItWorks'
import { LOGO_BOX, LOGO_MARKS } from '../harness/logo-marks'
import { LogoRow } from '../harness/LogoRow'
import { useMeta } from '../meta'
import { SITE } from '../site'

/**
 * The landing page. It makes one promise, that agents build good UI on Polymorph and Polymorph
 * keeps it right, and then shows it: the demo apps, the screens a model writes and how an agent
 * uses a running app, how it works, what is built in and how far it can be changed, what else comes
 * with it, and how to start.
 *
 * Its words are hand-written. Every number comes from the registry or from a list a test holds
 * to the tree, every command comes from `src/reference/install.ts`, and every prompt from
 * `src/start/prompts.ts`.
 */

/**
 * What the same vocabulary is drawn by: React, the two native renderers, then the other web ones.
 * On a phone the row does not fit and travels, so the names at its start are the ones a reader
 * sees as the page loads: React is the one most readers look for, and iOS and Android are the
 * ones a reader would not expect.
 */
const PLATFORM_NAMES = [
  'React',
  'iOS',
  'Android',
  'Vue',
  'Svelte',
  'Solid',
  'Angular',
  'Web Components',
] as const

/**
 * A demo's kind in a sentence, with its article: "a sales dashboard". A kind that starts with an
 * acronym keeps its capitals.
 */
function kindPhrase(kind: string | undefined): string {
  if (kind === undefined) return ''
  const words = /^[A-Z]{2}/.test(kind) ? kind : kind.charAt(0).toLowerCase() + kind.slice(1)
  return `${/^[aeiou]/i.test(words) ? 'an' : 'a'} ${words}`
}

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
  /** The line under the title. Content rather than a string, so it can show a control's icon. */
  lede?: ReactNode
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
          lede="Polymorph gives your agents the UI infrastructure to build web and mobile apps with speed, consistency, and design-system compliance. It encodes your design system, interaction patterns, and accessibility standards—and enforces them on every screen written in React, Vue, Svelte, Solid, Angular, SwiftUI or Compose."
          actions={
            <Link variant="button" buttonVariant="solid" size="lg" href="/start">
              Get started
            </Link>
          }
        />
        <Stack gap={3}>
          <LogoRow label="Frameworks and platforms" items={PLATFORMS} />
          <Stack align="center">
            <Text size="sm" tone="secondary">
              Free and open source, under MIT licence. With ♥ from Metamorph
            </Text>
          </Stack>
        </Stack>
      </Stack>

      <Section
        id="demos"
        title="See what agents can build on Polymorph"
        lede={
          <>
            {`These are ${DEMOS.length} demo apps built entirely by agents using Polymorph, from ${kindPhrase(DEMOS[0]?.kind)} to ${kindPhrase(DEMOS.at(-1)?.kind)}. Pick one from the list, try it out, and use `}
            <Icon name="droplet" label="the droplet button" /> to change its design system.
          </>
        }
      >
        <Stack gap={6}>
          <DemoSwitcher />
          {/* The same apps exist as native ones. A phone app cannot run in the page, so the links
              go to their source, where each has the steps to run it. */}
          <Inline justify="center" gap={5} wrap>
            <Text tone="secondary">The same apps, built natively:</Text>
            {/* The two links wrap as one, so neither sits on a line alone on a phone. */}
            <Inline gap={5}>
              <Link
                variant="standalone"
                href={`${SITE.repository}/tree/main/platforms/ios/Examples`}
                external
              >
                iOS demos
              </Link>
              <Link
                variant="standalone"
                href={`${SITE.repository}/tree/main/platforms/android/examples`}
                external
              >
                Android demos
              </Link>
            </Inline>
          </Inline>
        </Stack>
      </Section>

      {/* The two things only an agent does with Polymorph, under one heading and in tabs, so the
          page reaches How it works without two full-height demos in the way. */}
      <Section
        id="agents"
        title="Built for AI agents"
        lede="Your agents can answer with screens made of your components, and use your app the way a person does."
      >
        <Tabs
          tabs={[
            { value: 'generate', label: 'Generative UI' },
            { value: 'operate', label: 'Agents can use your UI' },
          ]}
        >
          <Tabs.Content value="generate">
            <Stack gap={6}>
              <Text tone="secondary">
                Let your agents generate interactive UI on the fly. A model answers with a screen
                made of your components, in your look.
              </Text>
              <GenerativeUI />
              <Stack align="center">
                <Link variant="standalone" href="/guides/run-time-screens">
                  How generative UI works
                </Link>
              </Stack>
            </Stack>
          </Tabs.Content>
          <Tabs.Content value="operate">
            <Stack gap={6}>
              <Text tone="secondary">
                Your components tell an agent what they are, what state they’re in and what they can
                do. Agents use your app through tools instead of guessing from screenshots, and the
                browser can reach the same tools through WebMCP.
              </Text>
              <AgentAccessible />
              <Stack align="center">
                <Link variant="standalone" href="/guides/agents">
                  How agents use your UI
                </Link>
              </Stack>
            </Stack>
          </Tabs.Content>
        </Tabs>
      </Section>

      <Section title="How it works">
        <HowItWorks />
      </Section>

      <Section
        title="Build fast. Make it yours."
        lede="Start from parts that are already built and tested, then shape them as far as you need. Components carry no style of their own and adapt to your design system. Bring your exact brand colours and your own icons, and Polymorph keeps them just as you give them. You can build unique, distinctive UI quickly."
      >
        <BuiltIn />
      </Section>

      <Section title="Also in the box">
        <Features />
      </Section>

      {/* Last, so a reader who has seen what the system does ends on how to
          start, with a new app or with the one they have. It gives a prompt rather than a command, because most readers
          are not developers. The hero's button
          takes a reader who is ready sooner to the Get started page. */}
      <Section
        title="Get started"
        lede="Start something new, or shift the app you have. Either way it’s one prompt, pasted into Claude, Cursor, ChatGPT or Copilot."
      >
        <StartPrompt />
      </Section>
    </Stack>
  )
}
