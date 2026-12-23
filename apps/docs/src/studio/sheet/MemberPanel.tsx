import {
  impact,
  removeMemberException,
  setMemberException,
  tokenTable,
  type Pairing,
  type Project,
} from '@polymorph/project'
import {
  Badge,
  Button,
  Code,
  Drawer,
  FormField,
  Heading,
  Inline,
  Input,
  List,
  Select,
  Stack,
  Table,
  Text,
} from '@polymorph/react-ui'
import { useMemo, useState } from 'react'

import { Swatch } from '../../harness/studio/Swatch'
import { REGISTRY } from '../../registry'
import { screenTitle, memberWords } from '../screen/names'
import type { Dispatch } from '../state/context'
import {
  decisionKey,
  decisionLabel,
  exceptionFor,
  exceptionsOf,
  familyLabel,
  impactWords,
  memberDecisions,
  memberTokens,
  SOURCE_WORDS,
  stepChoices,
  stepLabel,
  type SheetMember,
} from './members'

/**
 * One member's panel on the system sheet: the changes the system makes to that member alone, a
 * form to add one, with how far it reaches, and every token the member reads with its value in
 * light and in dark. A change is a member exception (the system's `overrides.exceptions`): one
 * member's own step for one decision, kept with the reason the person gives.
 */
export interface MemberPanelProps {
  member: SheetMember
  project: Project
  pairing: Pairing
  writable: boolean
  dispatch: Dispatch
  onClose: () => void
}

/** Whether a value is a colour a swatch can show. */
const isColour = (value: string) => /^(#|rgb|hsl|oklch|oklab|color\()/i.test(value)

/** A token's value, with a swatch when it is a colour, and the mode when the other's differs. */
function Value({ value, mode }: { value: string; mode?: 'Light' | 'Dark' }) {
  return (
    <Inline gap={2} align="center">
      {isColour(value) ? <Swatch color={value} /> : null}
      <Text size="sm">{value}</Text>
      {mode === undefined ? null : (
        <Text size="sm" tone="secondary">
          {mode}
        </Text>
      )}
    </Inline>
  )
}

export function MemberPanel({
  member,
  project,
  pairing,
  writable,
  dispatch,
  onClose,
}: MemberPanelProps) {
  const name = memberWords(member.name)
  const system = project.systems[pairing.system]
  const decisions = memberDecisions(member)
  const exceptions = exceptionsOf(system, member)
  const table = useMemo(() => tokenTable(project, pairing, REGISTRY), [project, pairing])
  const rows = table.ok ? table.table.light : []
  const tokens = table.ok ? memberTokens(member, table.table) : []

  const [chosen, setChosen] = useState<string>(() =>
    decisions[0] === undefined ? '' : decisionKey(decisions[0]),
  )
  const decision = decisions.find((each) => decisionKey(each) === chosen) ?? decisions[0]
  const steps = decision === undefined ? [] : stepChoices(decision.family, rows)
  const [step, setStep] = useState<string | null>(null)
  const [because, setBecause] = useState('')
  const [fault, setFault] = useState<string | undefined>()
  const [becauseFault, setBecauseFault] = useState<string | undefined>()

  const reach =
    decision === undefined
      ? null
      : impact(
          project,
          pairing.system,
          {
            kind: 'exception',
            component: member.slug,
            family: decision.family,
            class: decision.class,
          },
          REGISTRY,
        )

  function add() {
    if (decision === undefined || system === undefined) return
    if (step === null) {
      setFault('Choose how it looks.')
      return
    }
    if (because.trim() === '') {
      setBecauseFault('Say why this part differs, so the reason stays with your system.')
      return
    }
    const exception = exceptionFor(member, decision, step, because)
    const built = setMemberException(project, system.name, exception, REGISTRY)
    if (!built.ok) {
      setFault(built.faults.map((each) => each.message).join(' '))
      return
    }
    const done = dispatch(built.ops, {
      label: `${name}: ${decisionLabel(exception).toLowerCase()}, ${stepLabel(exception, rows).toLowerCase()}`,
    })
    if (!done.ok) {
      setFault(done.faults.map((each) => each.message).join(' '))
      return
    }
    setStep(null)
    setBecause('')
    setFault(undefined)
  }

  function remove(exception: (typeof exceptions)[number]) {
    if (system === undefined) return
    const built = removeMemberException(project, system.name, exception)
    if (!built.ok || built.ops.length === 0) return
    dispatch(built.ops, {
      label: `${name}: back to the system’s ${decisionLabel(exception).toLowerCase()}`,
    })
  }

  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      side="end"
      size="lg"
      title={name}
      description={member.purpose}
      closeLabel="Close"
    >
      <Stack gap={7}>
        <Stack gap={3}>
          <Heading level={3} size="md">
            {`Changes for ${name}`}
          </Heading>
          <Text size="sm" tone="secondary">
            {`A change here applies to ${name} alone, everywhere it appears. The rest of your system stays as it is.`}
          </Text>
          {exceptions.length === 0 ? (
            <Text size="sm">{`${name} follows your system in every way.`}</Text>
          ) : (
            <List label={`Changes for ${name}`}>
              {exceptions.map((exception) => (
                <List.Item
                  key={decisionKey(exception)}
                  title={`${decisionLabel(exception)}: ${stepLabel(exception, rows)}`}
                  description={exception.because}
                  trailingActions={[
                    {
                      id: 'remove',
                      label: 'Remove',
                      disabled: !writable,
                      onSelect: () => remove(exception),
                    },
                  ]}
                  actionsLabel={(title) => `Actions for ${title}`}
                />
              ))}
            </List>
          )}
        </Stack>

        {decisions.length === 0 ? (
          <Text size="sm" tone="secondary">
            {`${name} has no corners, shadow or padding of its own to change. It follows your whole system.`}
          </Text>
        ) : (
          <Stack gap={4}>
            <Heading level={3} size="md">
              Add a change
            </Heading>
            <FormField label="What to change">
              <Select
                options={decisions.map((each) => ({ value: decisionKey(each), label: each.label }))}
                value={decision === undefined ? null : decisionKey(decision)}
                disabled={!writable}
                onChange={(value) => {
                  setChosen(value ?? '')
                  setStep(null)
                  setFault(undefined)
                }}
              />
            </FormField>
            <FormField label="How it looks" error={fault}>
              <Select
                options={steps}
                placeholder="Choose one"
                value={step}
                disabled={!writable}
                onChange={(value) => {
                  setStep(value)
                  setFault(undefined)
                }}
              />
            </FormField>
            <FormField
              label="Why it differs"
              description="A short reason, kept with your system, such as “Cards sit flush in the sidebar”."
              error={becauseFault}
            >
              <Input
                value={because}
                maxLength={200}
                disabled={!writable}
                onChange={(value) => {
                  setBecause(value)
                  setBecauseFault(undefined)
                }}
              />
            </FormField>
            {reach === null ? null : (
              <Text size="sm" tone="secondary">
                {reach.screens.length === 0
                  ? impactWords(name, reach.screens, reach.wearing.length)
                  : `This changes ${impactWords(name, reach.screens, reach.wearing.length)}: ${reach.screens.map((screen) => screenTitle(screen.name)).join(', ')}.`}
              </Text>
            )}
            <Inline>
              <Button label="Make this change" disabled={!writable} onClick={add} />
            </Inline>
          </Stack>
        )}

        <Stack gap={3}>
          <Heading level={3} size="md">
            What it’s made of
          </Heading>
          <Text size="sm" tone="secondary">
            {`Every token ${name} reads, with its value in light and in dark.`}
          </Text>
          {!table.ok ? (
            <Text size="sm">{table.faults.map((each) => each.message).join(' ')}</Text>
          ) : tokens.length === 0 ? (
            <Text size="sm">{`${name} reads no token of its own.`}</Text>
          ) : (
            <Table caption={`Tokens ${name} reads`} label={`Tokens ${name} reads`}>
              <Table.Head>
                <Table.Row>
                  <Table.Header>Token</Table.Header>
                  <Table.Header>Value</Table.Header>
                </Table.Row>
              </Table.Head>
              <Table.Body>
                {tokens.map((token) => (
                  <Table.Row key={token.name}>
                    <Table.Cell>
                      <Stack gap={1} align="start">
                        <Inline gap={2} align="center">
                          <Text size="sm">{familyLabel(token.family)}</Text>
                          {token.source === 'derived' ? null : (
                            <Badge tone="accent" variant="soft">
                              {SOURCE_WORDS[token.source]}
                            </Badge>
                          )}
                        </Inline>
                        <Code>{token.name}</Code>
                      </Stack>
                    </Table.Cell>
                    <Table.Cell>
                      {token.light === token.dark ? (
                        <Value value={token.light} />
                      ) : (
                        <Stack gap={1}>
                          <Value value={token.light} mode="Light" />
                          <Value value={token.dark} mode="Dark" />
                        </Stack>
                      )}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
        </Stack>
      </Stack>
    </Drawer>
  )
}
