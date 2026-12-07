import { Card, Grid, Heading, Link, List, PageHeader, Stack, Tabs, Text } from '@polymorph/react-ui'

import { DocsLayout } from '../harness/DocsLayout'
import { useMeta } from '../meta'
import { Section } from '../reference/Section'
import { GuideNav, INSTALL_PAGE, START_PAGE } from '../shell/GuideNav'
import { AGENT_APPS } from '../start/apps'
import { PromptCard } from '../start/PromptCard'
import { NEXT_ASKS, promptFor, ROLES } from '../start/prompts'

/**
 * The Get started page, for a reader who is not a developer: open an agent app, paste a prompt,
 * allow the agent's commands, then keep going in their own words. Every prompt comes from
 * `src/start/prompts.ts`, which the home page's Get started section reads too, and every app's
 * steps from `src/start/apps.ts`. A developer's way in is the install reference
 * (`InstallPage.tsx`), which the page links to last.
 */

const TROUBLE = [
  {
    title: 'It says Node.js is missing',
    description:
      'Ask your agent to install it for you. Or download it from nodejs.org, then ask the agent to try again.',
  },
  {
    title: 'It can’t run commands',
    description:
      'Your agent app needs your permission to run commands on your computer. Allow them when it asks, or turn on running commands in its settings.',
  },
  {
    title: 'You can’t see the app',
    description:
      'Ask “Start the app and give me its address”, then open that address in your web browser.',
  },
  {
    title: 'Something looks wrong',
    description:
      'Say what you see, in your own words, or attach a screenshot. The agent can check its own screens at a phone’s width and a desktop’s.',
  },
] as const

const NEXT = [
  {
    href: '/guides/designing-with-an-agent',
    title: 'Designing with an agent',
    description:
      'Describe screens in your own words, change the look in one place, and rebuild a mock you already have.',
  },
  {
    href: '/systems',
    title: 'Pick a look',
    description: 'Every ready-made look on real components. Ask your agent for one by name.',
  },
  {
    href: INSTALL_PAGE.path,
    title: INSTALL_PAGE.title,
    description:
      'For developers: every framework, a plain HTML page, iOS, Android and the tools for agents.',
  },
] as const

export function StartPage() {
  useMeta({
    title: START_PAGE.title,
    description:
      'Build your first app with your AI agent and Polymorph: open Claude, Cursor, ChatGPT or Copilot, paste a prompt, and watch it build.',
  })
  return (
    <DocsLayout navLabel="Guides" nav={<GuideNav current={START_PAGE.path} />}>
      <Stack gap={8}>
        <PageHeader
          title={START_PAGE.title}
          description="You don’t need to be a developer. Tell your AI agent what you want, and it builds a real app from Polymorph’s components, in a look you can change whenever you like."
        />

        <Section
          id="open"
          title="1. Open your agent app"
          lede="Polymorph works in the agent apps you may already use. Pick yours."
        >
          <Tabs tabs={AGENT_APPS.map(({ value, label }) => ({ value, label }))}>
            {AGENT_APPS.map((app) => (
              <Tabs.Content key={app.value} value={app.value}>
                <Stack gap={4}>
                  <Stack gap={2}>
                    {app.steps.map((step, index) => (
                      <Text key={step}>{`${index + 1}. ${step}`}</Text>
                    ))}
                  </Stack>
                  <Text size="sm" tone="secondary">
                    {app.note}
                  </Text>
                  <Stack align="start">
                    <Link variant="standalone" href={app.download} external>
                      {app.downloadLabel}
                    </Link>
                  </Stack>
                </Stack>
              </Tabs.Content>
            ))}
          </Tabs>
        </Section>

        <Section
          id="prompt"
          title="2. Paste a prompt"
          lede="Pick what describes you, copy the prompt, and change its first line to your own idea."
        >
          <Tabs tabs={ROLES.map(({ value, label }) => ({ value, label }))}>
            {ROLES.map((role) => (
              <Tabs.Content key={role.value} value={role.value}>
                <Stack gap={4}>
                  <Text tone="secondary">{role.pitch}</Text>
                  <PromptCard prompt={promptFor(role)} label="Prompt for your agent" />
                </Stack>
              </Tabs.Content>
            ))}
          </Tabs>
        </Section>

        <Section
          id="watch"
          title="3. Say yes, and watch it build"
          lede="Your agent will ask before it runs commands on your computer. Allow them: they set up the app and start it."
        >
          <Stack gap={2}>
            <Text>
              It takes a few minutes. Your agent starts a new app with Polymorph, installs what it
              needs, builds the screens you asked for and checks each one. Then it opens the app so
              you can try it.
            </Text>
            <Text tone="secondary">
              If it asks you something, answer in your own words. There are no wrong answers.
            </Text>
          </Stack>
        </Section>

        <Section
          id="next"
          title="4. Keep going in your own words"
          lede="Ask for changes the way you’d ask a colleague. A few to try:"
        >
          <List label="Things to ask your agent">
            {NEXT_ASKS.map((ask) => (
              <List.Item key={ask} title={`“${ask}”`} />
            ))}
          </List>
        </Section>

        <Section id="trouble" title="If something goes wrong">
          <List label="Common problems">
            {TROUBLE.map((item) => (
              <List.Item key={item.title} title={item.title} description={item.description} />
            ))}
          </List>
        </Section>

        <Section id="where-next" title="Where next">
          <Grid columns={3} gap={4}>
            {NEXT.map((item) => (
              <Card key={item.href} href={item.href} label={item.title}>
                <Stack gap={2}>
                  <Heading level={3}>{item.title}</Heading>
                  <Text size="sm" tone="secondary">
                    {item.description}
                  </Text>
                </Stack>
              </Card>
            ))}
          </Grid>
        </Section>
      </Stack>
    </DocsLayout>
  )
}
