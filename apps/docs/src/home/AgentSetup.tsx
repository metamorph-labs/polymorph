import { CodeBlock, Stack, Tabs, Text } from '@polymorph/react-ui'

import { AGENT_SETUP, MCP_CONFIG, TOOLS } from '../reference/install'

/**
 * How each coding agent gets Polymorph, one tab each, from `docs/harnesses.md`. The Claude Code
 * commands and the MCP entry are the install page's own (`src/reference/install.ts`), which tests
 * hold to the CLI.
 */

const CLAUDE_PLUGIN = AGENT_SETUP[1]?.code ?? ''

const SETUPS = [
  {
    value: 'claude',
    label: 'Claude Code',
    help: 'Adds the plugin: the skills and the tools, with nothing to put in your project.',
    code: CLAUDE_PLUGIN,
  },
  {
    value: 'codex',
    label: 'Codex',
    help: 'Adds the same plugin from the same place.',
    code: 'codex plugin marketplace add metamorph-labs/polymorph\ncodex plugin add polymorph@metamorph-labs',
  },
  {
    value: 'cursor',
    label: 'Cursor',
    help: 'Writes the skills, a short section in AGENTS.md and the tools’ entry into your project.',
    code: `${TOOLS} agents --harness cursor`,
  },
  {
    value: 'mcp',
    label: 'Any MCP client',
    help: 'Paste this where your client keeps its servers.',
    code: MCP_CONFIG,
  },
  {
    value: 'cli',
    label: 'CLI',
    help: 'Every tool is also a command, for you, a script or an agent with a shell.',
    code: `${TOOLS} search "confirm before deleting"\n${TOOLS} validate src\n${TOOLS} render inbox.screen.json --system plain`,
  },
] as const

export function AgentSetup() {
  return (
    <Tabs tabs={SETUPS.map(({ value, label }) => ({ value, label }))} defaultValue="claude">
      {SETUPS.map((setup) => (
        <Tabs.Content key={setup.value} value={setup.value}>
          <Stack gap={3}>
            <Text tone="secondary">{setup.help}</Text>
            <CodeBlock copyable copyLabel="Copy" label={`Set up ${setup.label}`}>
              {setup.code}
            </CodeBlock>
          </Stack>
        </Tabs.Content>
      ))}
    </Tabs>
  )
}
