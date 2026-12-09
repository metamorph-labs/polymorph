import { Inline, Link, Stack, Tabs, Text } from '@polymorph/react-ui'

import { INSTALL_PAGE, START_PAGE } from '../shell/GuideNav'
import { PromptCard } from '../start/PromptCard'
import { MOVE_PROMPT, START_PROMPT } from '../start/prompts'

/**
 * The home page's Get started: two prompts a reader pastes into an agent app as they are, one
 * for a new app and one for an app that exists, then the way to the Get started page, which also
 * shows how to add Polymorph to each agent app, and to the install reference for a developer.
 * The prompts come from `src/start/prompts.ts`, as the Get started page's do.
 *
 * The two are tabs and not two cards in a column, because a reader has one of the two needs, and
 * each prompt is a screen tall on a phone. The new app is first: it needs nothing the reader does
 * not have yet.
 */
const WAYS = [
  {
    value: 'new',
    label: 'Start a new app',
    lede: 'Paste this into your agent in an empty folder. It asks what you want to make, then builds it with Polymorph.',
    prompt: START_PROMPT,
    name: 'Start prompt',
  },
  {
    value: 'move',
    label: 'Shift your app to Polymorph',
    lede: 'Shift your app to Polymorph today. Paste this into your agent in your app’s folder. It studies the design you have, turns it into a design system of your own, and moves one screen at a time, so your app keeps working and keeps its look.',
    prompt: MOVE_PROMPT,
    name: 'Move prompt',
  },
] as const

export function StartPrompt() {
  return (
    <Stack gap={4}>
      <Tabs tabs={WAYS.map(({ value, label }) => ({ value, label }))}>
        {WAYS.map((way) => (
          <Tabs.Content key={way.value} value={way.value}>
            <Stack gap={4}>
              <Text tone="secondary">{way.lede}</Text>
              <PromptCard prompt={way.prompt} label={way.name} />
            </Stack>
          </Tabs.Content>
        ))}
      </Tabs>
      <Inline gap={5} wrap>
        <Link variant="standalone" href={START_PAGE.path}>
          Step-by-step guide
        </Link>
        <Link variant="standalone" href={`${START_PAGE.path}#move`}>
          Moving an app, step by step
        </Link>
        <Link variant="standalone" href="/guides/designing-with-an-agent">
          Designing with an agent
        </Link>
        <Link variant="standalone" href={INSTALL_PAGE.path}>
          {`${INSTALL_PAGE.title} for developers`}
        </Link>
      </Inline>
    </Stack>
  )
}
