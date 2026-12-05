import { CodeBlock, Stack, Tabs, Text } from '@polymorph/react-ui'

import { AGENT_SETUP, MCP_CONFIG, QUICK_START, TARGETS, TOOLS } from '../reference/install'

/**
 * How each coding agent gets Polymorph, one tab each, from `docs/harnesses.md`, then how a new
 * app starts on the web and on each phone platform. The Claude Code
 * commands and the MCP entry are the install page's own (`src/reference/install.ts`), which tests
 * hold to the CLI.
 */

const CLAUDE_PLUGIN = AGENT_SETUP[1]?.code ?? ''

/** A platform's command to start a new app, from the install page's own list. */
function startCommand(value: string): string {
  return TARGETS.find((target) => target.value === value)?.create?.code ?? ''
}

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
    help: 'Start a new web app with the components, a theme, the lint rules and your agent’s files. Every tool is a command too.',
    code: `${QUICK_START}\n${TOOLS} search "confirm before deleting"`,
  },
  {
    value: 'ios',
    label: 'iOS',
    help: 'A small SwiftUI app you can open in Xcode and run right away.',
    code: startCommand('ios'),
  },
  {
    value: 'android',
    label: 'Android',
    help: 'A small Jetpack Compose app you can open in Android Studio.',
    code: startCommand('android'),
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
