import { CodeBlock, Inline, Link, Stack, Tabs, Text } from '@polymorph/react-ui'

import { AGENT_SETUP, QUICK_START } from '../reference/install'
import { PromptCard } from '../start/PromptCard'
import { promptFor, ROLES } from '../start/prompts'

/**
 * The home page's Get started: one tab for each kind of reader. Every tab but the last holds one
 * prompt to paste into an agent app, because most readers are not developers and an agent can do
 * the setup for them. The last tab is the developer's: the command that starts an app, the
 * Claude Code plugin, and the install reference for everything else.
 */

const CLAUDE_PLUGIN = AGENT_SETUP[1]?.code ?? ''

export function RoleStart() {
  return (
    <Tabs
      tabs={[
        ...ROLES.map(({ value, label }) => ({ value, label })),
        { value: 'developer', label: 'Developer' },
      ]}
      defaultValue={ROLES[0]?.value}
    >
      {ROLES.map((role) => (
        <Tabs.Content key={role.value} value={role.value}>
          <Stack gap={4}>
            <Text tone="secondary">{role.pitch}</Text>
            <PromptCard prompt={promptFor(role)} label="Prompt for your agent" />
            <Text size="sm" tone="secondary">
              Paste it into Claude, Cursor, ChatGPT or Copilot, and change the first line to your
              own idea. Your agent sets everything up and shows you the app.
            </Text>
            <Inline gap={5} wrap>
              <Link variant="standalone" href="/start">
                Step-by-step guide
              </Link>
              {role.value === 'designer' ? (
                <Link variant="standalone" href="/guides/designing-with-an-agent">
                  Designing with an agent
                </Link>
              ) : null}
            </Inline>
          </Stack>
        </Tabs.Content>
      ))}
      <Tabs.Content value="developer">
        <Stack gap={4}>
          <Text tone="secondary">
            Start a new web app with the components, a theme, the lint rules and your agent’s files.
          </Text>
          <CodeBlock copyable copyLabel="Copy" label="Start a new app" language="bash">
            {QUICK_START}
          </CodeBlock>
          <Text tone="secondary">Using Claude Code? Add the plugin.</Text>
          <CodeBlock copyable copyLabel="Copy" label="Add the Claude Code plugin" language="bash">
            {CLAUDE_PLUGIN}
          </CodeBlock>
          <Inline gap={5} wrap>
            <Link variant="standalone" href="/install">
              Install reference
            </Link>
          </Inline>
        </Stack>
      </Tabs.Content>
    </Tabs>
  )
}
