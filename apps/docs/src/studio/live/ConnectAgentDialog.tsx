import {
  Alert,
  Button,
  CodeBlock,
  Collapsible,
  Dialog,
  FormField,
  Input,
  Stack,
  Tabs,
  Text,
} from '@polymorph/react-ui'
import { useState, type FormEvent } from 'react'

import type { ConnectFailure } from './connection'
import { clearFailure, closeConnectDialog, connectAgent, disconnectAgent, useLive } from './store'

/**
 * Connect an agent: the designer types the code their agent gave them, and Studio opens the small
 * window that joins the two. While an agent is connected the dialog says so, and ends the
 * connection when the designer asks.
 *
 * Nothing connects without this dialog: Studio opens the window only from the designer's press of
 * Connect, with the code they typed.
 */

/** The agents the dialog says how to set up; any other takes the MCP server from its own settings. */
const AGENTS = [
  { value: 'claude', label: 'Claude Code' },
  { value: 'codex', label: 'Codex' },
]

/** What gives each agent the tools, as `docs/harnesses.md` has it. */
const SETUP: Record<string, string> = {
  claude: [
    'claude plugin marketplace add metamorph-labs/polymorph',
    'claude plugin install polymorph@metamorph-labs',
  ].join('\n'),
  codex: 'codex mcp add polymorph -- npx -y @metamorph-labs/polymorph@latest mcp',
}

/** What the designer says to their agent. */
const ASK = 'Connect to Polymorph Studio with connect_studio and give me the code to type there.'

/** What each failure tells the designer, and whether it is about the code they typed. */
const FAILURES: Record<ConnectFailure, { words: string; code: boolean }> = {
  format: {
    words: 'That code doesn’t look right. It should look like 52814-K7QM-3XRP.',
    code: true,
  },
  code: {
    words: 'That code didn’t work. Check it and try again.',
    code: true,
  },
  expired: { words: 'That code has expired. Ask your agent for a new one.', code: true },
  spent: { words: 'That code was already used. Ask your agent for a new one.', code: true },
  blocked: {
    words: 'Your browser blocked the pop-up. Allow pop-ups here and try again.',
    code: false,
  },
  unreachable: {
    words: 'Couldn’t reach your agent. Check the code and that your agent is running.',
    code: false,
  },
  version: {
    words: 'Your agent’s Polymorph tools are out of date. Update them and ask for a new code.',
    code: false,
  },
  closed: {
    words: 'The pop-up closed too early. Try again and keep it open.',
    code: false,
  },
  connected: {
    words: 'Your agent is connected in another tab. Disconnect it there first.',
    code: false,
  },
  origin: {
    words: 'Your agent only connects at polymorph.dev.',
    code: false,
  },
}

export interface ConnectAgentDialogProps {
  /** Whether the dialog is open; the live store's own state when left out. */
  open?: boolean
  /** Hears the dialog close or open; the live store's own when left out. */
  onOpenChange?: (open: boolean) => void
}

export function ConnectAgentDialog({ open, onOpenChange }: ConnectAgentDialogProps) {
  const live = useLive()
  const [code, setCode] = useState('')
  const [agent, setAgent] = useState('claude')
  const shown = open ?? live.dialog
  const { status } = live

  function close() {
    setCode('')
    if (onOpenChange === undefined) closeConnectDialog()
    else onOpenChange(false)
  }

  if (status.kind === 'connected') {
    return (
      <Dialog
        open={shown}
        onOpenChange={(next) => (next ? onOpenChange?.(true) : close())}
        title={`${status.agent} is connected`}
        description="It can see and change this project."
        footer={
          <>
            <Button variant="outline" tone="neutral" label="Done" onClick={close} />
            <Button
              variant="soft"
              tone="danger"
              label="Disconnect"
              onClick={() => {
                disconnectAgent()
                close()
              }}
            />
          </>
        }
      >
        <Stack gap={3}>
          <Text>{'Its changes show in History. You can undo any of them.'}</Text>
          <Text tone="secondary">
            Keep the small pop-up open. Closing it disconnects your agent.
          </Text>
        </Stack>
      </Dialog>
    )
  }

  const connecting = status.kind === 'connecting'
  const failure = status.kind === 'failed' ? FAILURES[status.reason] : null

  function submit() {
    // The window opens here, in the press, or the browser blocks it.
    connectAgent(code)
  }

  return (
    <Dialog
      open={shown}
      onOpenChange={(next) => {
        if (next) onOpenChange?.(true)
        else {
          if (connecting) disconnectAgent()
          close()
        }
      }}
      title="Connect an agent"
      description="Work on this project with Claude Code, Codex or another agent. You can undo anything it does."
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label="Cancel"
            onClick={() => {
              if (connecting) disconnectAgent()
              close()
            }}
          />
          <Button
            variant="solid"
            label="Connect"
            icon="connect"
            loading={connecting}
            disabled={code.trim() === ''}
            onClick={submit}
          />
        </>
      }
    >
      <Stack gap={4}>
        <Collapsible label="First time? Set up your agent">
          <Stack gap={3}>
            <Text size="sm" tone="secondary">
              Run this in a terminal, then restart your agent.
            </Text>
            <Tabs tabs={AGENTS} value={agent} onChange={setAgent}>
              {AGENTS.map(({ value }) => (
                <Tabs.Content key={value} value={value}>
                  <CodeBlock language="sh" copyable wrap>
                    {SETUP[value] ?? ''}
                  </CodeBlock>
                </Tabs.Content>
              ))}
            </Tabs>
          </Stack>
        </Collapsible>
        <Stack gap={2}>
          <Text>1. Send this to your agent</Text>
          <CodeBlock copyable wrap>
            {ASK}
          </CodeBlock>
        </Stack>
        {/* A form, so Enter in the field does what the button does. */}
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            if (!connecting && code.trim() !== '') submit()
          }}
        >
          <FormField
            label="2. Paste the code it gives you"
            description="Looks like 52814-K7QM-3XRP."
            {...(failure?.code === true ? { error: failure.words } : {})}
          >
            <Input
              value={code}
              autoComplete="off"
              maxLength={32}
              disabled={connecting}
              onChange={(value) => {
                setCode(value)
                // Typing a new code clears the last failure.
                if (status.kind === 'failed') clearFailure()
              }}
            />
          </FormField>
        </form>
        {failure !== null && !failure.code ? <Alert tone="danger">{failure.words}</Alert> : null}
        <Text tone="secondary">
          {connecting
            ? 'Connecting. Keep the pop-up open.'
            : 'A small pop-up will open. Keep it open while your agent works.'}
        </Text>
      </Stack>
    </Dialog>
  )
}
