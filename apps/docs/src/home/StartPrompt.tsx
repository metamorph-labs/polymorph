import { Inline, Link, Stack } from '@polymorph/react-ui'

import { INSTALL_PAGE, START_PAGE } from '../shell/GuideNav'
import { PromptCard } from '../start/PromptCard'
import { START_PROMPT } from '../start/prompts'

/**
 * The home page's Get started: the start prompt, which a reader pastes into an agent app as it
 * is, then the way to the Get started page, which also shows how to add Polymorph to each app,
 * and to the install reference for a developer. The prompt comes from `src/start/prompts.ts`, as
 * the Get started page's does.
 */
export function StartPrompt() {
  return (
    <Stack gap={4}>
      <PromptCard prompt={START_PROMPT} label="Start prompt" />
      <Inline gap={5} wrap>
        <Link variant="standalone" href={START_PAGE.path}>
          Step-by-step guide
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
