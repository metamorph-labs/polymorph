import {
  Badge,
  Button,
  Card,
  FormField,
  Grid,
  Inline,
  Input,
  LogView,
  Select,
  Stack,
  Switch,
} from '@polymorph/react-ui'
import type { AgentStep } from '@polymorph/engine/agent'
import { useEffect, useRef, useState } from 'react'

import { Transcript } from '../harness/Transcript'
import { Watched } from '../harness/Watched'

/**
 * A support ticket that an agent fills in, over and over, while a reader watches. The agent is
 * the real bridge (`@polymorph/engine/agent`), limited by its policy to the members inside this
 * demo: what the transcript shows is what `snapshot()` and `act()` returned. The bridge is
 * loaded the first time the demo comes into view, so the page does not ship it to every visit.
 *
 * The loop runs only while the demo is in view. With reduced motion it runs once, with no pauses,
 * and stops.
 */

type Step = AgentStep

const STEPS: Step[] = [
  {
    target: { member: 'Input', name: 'Subject' },
    action: 'fill',
    value: 'Refund for a damaged order',
  },
  { target: { member: 'Select', name: 'Priority' }, action: 'choose', value: 'urgent' },
  { target: { member: 'Switch', name: 'Email the customer' }, action: 'check' },
  { target: { member: 'Button', name: 'Save' }, action: 'press' },
]

const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'urgent', label: 'Urgent' },
]

/** States the transcript leaves out, because every member in the demo holds them at rest. */
const QUIET = new Set(['disabled', 'readonly', 'invalid', 'open', 'loading'])

/** A state as the transcript shows it: a list of choices by their labels, anything else as JSON. */
function shown(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (Array.isArray(value)) {
    return value
      .map((item: unknown) =>
        typeof item === 'object' && item !== null && 'label' in item
          ? String((item as { label: unknown }).label)
          : JSON.stringify(item),
      )
      .join(' | ')
  }
  return JSON.stringify(value)
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function AgentAccessible() {
  const [round, setRound] = useState(0)
  const [saved, setSaved] = useState(false)
  const [log, setLog] = useState<string[]>([])
  const view = useRef<{ element: HTMLElement | null; inView: boolean }>({
    element: null,
    inView: false,
  })
  const running = useRef(false)

  const run = async () => {
    if (running.current) return
    running.current = true
    const calm = reducedMotion()
    const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, calm ? 0 : ms))
    const { createAgentBridge } = await import('@polymorph/engine/agent')
    const bridge = createAgentBridge({
      policy: { hide: (member) => !(view.current.element?.contains(member.element) ?? false) },
    })
    try {
      do {
        setRound((current) => current + 1)
        setSaved(false)
        setLog([])
        await wait(900)

        const { members } = bridge.snapshot()
        const lines = ['→ polymorph_snapshot']
        for (const member of members) {
          const state = Object.entries(member.state)
            .filter(([key, value]) => !QUIET.has(key) && value !== null && value !== undefined)
            .map(([key, value]) => `${key}: ${shown(value)}`)
            .join(', ')
          const can = member.actions.map((action) => action.name).join(', ')
          lines.push(
            `  ${member.member} "${member.name}"${state === '' ? '' : `  ${state}`}${can === '' ? '' : `  · ${can}`}`,
          )
        }
        setLog([...lines])
        await wait(1800)

        for (const step of STEPS) {
          if (!view.current.inView && !calm) break
          const target = 'target' in step ? step.target?.name : step.id
          lines.push(
            '',
            `→ polymorph_act  ${step.action} "${target}"${'value' in step && step.value !== undefined ? ` ${JSON.stringify(step.value)}` : ''}`,
          )
          setLog([...lines])
          const { results } = await bridge.act([step])
          const result = results[0]
          if (result?.ok === true) {
            const changed = Object.entries(result.changed ?? {})
              .map(([key, change]) => `${key}: ${shown(change.from)} → ${shown(change.to)}`)
              .join(', ')
            lines.push(`  ✓ ${changed === '' ? 'done' : changed}`)
          } else {
            lines.push(`  ✗ ${result?.error?.code ?? 'failed'}`)
          }
          setLog([...lines])
          await wait(1200)
        }
        await wait(3500)
      } while (!calm && view.current.inView)
    } finally {
      bridge.dispose()
      running.current = false
    }
  }

  // The loop is started when the demo comes into view, and stops at the end of a round once it
  // has left.
  const onView = (element: HTMLElement, inView: boolean) => {
    view.current = { element, inView }
    if (inView) void run()
  }

  useEffect(
    () => () => {
      view.current.inView = false
    },
    [],
  )

  return (
    <Watched onView={onView}>
      <Grid columns={2} gap={5} align="start">
        <Card title="Ticket 1182" headingLevel={3}>
          <Stack key={round} gap={4}>
            <FormField label="Subject">
              <Input placeholder="What is the ticket about?" />
            </FormField>
            <FormField label="Priority">
              <Select options={PRIORITIES} defaultValue="normal" />
            </FormField>
            <Switch label="Email the customer" />
            <Inline justify="end" gap={3} align="center">
              {saved ? <Badge tone="success">Saved</Badge> : null}
              <Button
                label="Save"
                onClick={() => {
                  setSaved(true)
                }}
              />
            </Inline>
          </Stack>
        </Card>
        {/* A LogView in a box of one height: long lines wrap and the log follows its newest
            line, so the demo keeps its size while the transcript grows. */}
        <Transcript>
          <LogView
            label="What the agent reads and does"
            lines={log.map((text, index) => ({ id: `${round}-${index}`, text }))}
          />
        </Transcript>
      </Grid>
    </Watched>
  )
}
