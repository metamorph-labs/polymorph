import { useMemo, useState } from 'react'

import {
  AreaChart,
  Badge,
  Button,
  Card,
  Code,
  CodeBlock,
  Collapsible,
  ConfirmDialog,
  CopyButton,
  DescriptionList,
  DetailPage,
  Diff,
  Drawer,
  Heading,
  Histogram,
  Inline,
  JsonTree,
  LineChart,
  Link,
  List,
  Menu,
  Meter,
  SegmentedControl,
  Select,
  Spinner,
  Stack,
  Table,
  Tabs,
  Text,
  toast,
  type ChartAnnotation,
} from '@polymorph/react-ui'

import type { Deploy, EnvId, Service, WindowId } from '../data/types'
import { ago, span } from '../format'
import { readRule } from '../logic/alerts'
import { codeBetween, configAt, configText, releasesBetween } from '../logic/config'
import { currentDeploy, readDeploy } from '../logic/deploys'
import {
  healthOf,
  instancesOf,
  latencySample,
  sampleAt,
  seriesOf,
  windowEnd,
  windowOf,
  WINDOWS,
  type Instance,
} from '../logic/metrics'
import { unit } from '../logic/random'
import { navigate, paths, SERVICE_TABS, type ServiceTab } from '../router'
import { useApp, useFirstLoad, useLive, useRefresh } from '../state/store'
import {
  DEPLOY_STATUS,
  ENV_LABEL,
  HEALTH_LABEL,
  RULE_STATE,
  SERVICE,
  TIER_LABEL,
  WINDOW_LABEL,
  WINDOW_SENTENCE,
  WORDS,
} from '../words'
import { NotFound } from './NotFound'
import { axisTime, DEPLOY_TONE, HEALTH_TONE, RULE_TONE, useClockText } from './parts'

interface TabProps {
  service: Service
  env: EnvId
  /** The deploy whose version runs here now, or null if none ever finished. */
  running: Deploy | null
}

/** The four charts of a service over the window the person chose. */
function OverviewTab({ service, env }: TabProps) {
  const { state, dispatch } = useApp()
  const { now, effects } = useLive()
  const clock = useClockText()
  const loading = useFirstLoad(`service:${service.id}`)
  const window = windowOf(state.settings.window)
  const end = windowEnd(window, now)
  const sentence = WINDOW_SENTENCE[window.id]
  const words = SERVICE

  const rows = useMemo(
    () => seriesOf(service, env, window, end, effects, axisTime(clock, window.stepMs)),
    [service, env, window, end, effects, clock],
  )
  const sample = useMemo(
    () => latencySample(service, env, Math.floor(now / 10_000) * 10_000, effects),
    [service, env, now, effects],
  )
  const data = loading ? [] : rows

  // Each deploy that took traffic inside the window is marked on the error chart at its moment.
  const marks = useMemo<ChartAnnotation[]>(() => {
    const first = rows[0]
    if (first === undefined) return []
    return state.deploys.flatMap((deploy) => {
      if (deploy.serviceId !== service.id || deploy.env !== env) return []
      const liveAt = readDeploy(deploy, end).liveAt
      if (liveAt === null || liveAt < first.at || liveAt > end) return []
      const row = rows.find((candidate) => candidate.at >= liveAt)
      return row === undefined
        ? []
        : [{ kind: 'point' as const, x: row.t, y: row.errorRate, label: deploy.version }]
    })
  }, [rows, state.deploys, service.id, env, end])
  const rule = state.rules.find(
    (candidate) =>
      candidate.serviceId === service.id &&
      candidate.env === env &&
      candidate.metric === 'errorRate' &&
      candidate.comparison === 'above',
  )

  return (
    <Stack gap={5}>
      <Inline justify="between" align="center" wrap>
        <Text tone="secondary">{`${ENV_LABEL[env]}, ${sentence}.`}</Text>
        <SegmentedControl
          label={words.window}
          size="sm"
          options={WINDOWS.map(({ id }) => ({ value: id, label: WINDOW_LABEL[id] }))}
          value={window.id}
          onChange={(value) => dispatch({ type: 'settings', patch: { window: value as WindowId } })}
        />
      </Inline>
      <Card title={words.errors.title}>
        <LineChart
          data={data}
          loading={loading}
          variant="area"
          series={[{ key: 'errorRate', label: words.errors.series, tone: 'danger' }]}
          x={{ key: 't', label: words.time }}
          y={{
            label: words.errors.measure,
            domain: 'zero',
            format: { style: 'percent', maximumFractionDigits: 2 },
          }}
          baseline={
            rule === undefined
              ? undefined
              : { value: rule.threshold / 100, label: words.errors.alertAt(rule.name) }
          }
          annotations={marks}
          size="sm"
          label={words.errors.label(service.name, sentence)}
        />
      </Card>
      <Card title={words.latency.title}>
        <LineChart
          data={data}
          loading={loading}
          series={[
            { key: 'p50', label: words.latency.p50 },
            { key: 'p95', label: words.latency.p95 },
            { key: 'p99', label: words.latency.p99 },
          ]}
          x={{ key: 't', label: words.time }}
          y={{ label: words.latency.measure, domain: 'zero' }}
          size="sm"
          label={words.latency.label(service.name, sentence)}
        />
      </Card>
      <Card title={words.traffic.title}>
        <AreaChart
          data={data}
          loading={loading}
          series={[
            { key: 'ok', label: words.traffic.ok },
            { key: 'client', label: words.traffic.client, tone: 'warning' },
            { key: 'server', label: words.traffic.server, tone: 'danger' },
          ]}
          x={{ key: 't', label: words.time }}
          y={{ label: words.traffic.measure, format: { style: 'compact' } }}
          size="sm"
          label={words.traffic.label(service.name, sentence)}
        />
      </Card>
      <Card title={words.distribution.title}>
        <Stack gap={3}>
          <Histogram
            data={loading ? [] : sample}
            loading={loading}
            bins={16}
            x={{ label: words.distribution.latency }}
            y={{ label: words.distribution.requests }}
            size="sm"
            label={words.distribution.label(service.name)}
          />
          <Text size="sm" tone="secondary">
            {words.distribution.note}
          </Text>
        </Stack>
      </Card>
    </Stack>
  )
}

/** The instances, each with its load, and what a person can do to one. */
function InstancesTab({ service, env, running }: TabProps) {
  const { state, dispatch, clock } = useApp()
  const { now, effects } = useLive()
  const text = useClockText()
  const [openSlot, setOpenSlot] = useState<string | null>(null)
  const [restartSlot, setRestartSlot] = useState<string | null>(null)
  const words = SERVICE.instances
  const beat = Math.floor(now / 2000) * 2000
  const deployedAt =
    running === null ? state.seededAt : (readDeploy(running, now).endedAt ?? state.seededAt)
  const instances = useMemo(
    () => instancesOf(service, env, beat, effects, deployedAt, state.restarts),
    [service, env, beat, effects, deployedAt, state.restarts],
  )
  const open = instances.find((instance) => instance.slot === openSlot)
  const restarting = instances.find((instance) => instance.slot === restartSlot)
  const shell = (instance: Instance) => `nightjar exec ${instance.id} --env ${env} -- sh`

  const restart = (instance: Instance) => {
    dispatch({
      type: 'restart',
      slot: instance.slot,
      instanceId: instance.id,
      serviceId: service.id,
      at: clock.now(),
    })
    toast.success(words.restarted(instance.id))
  }

  return (
    <>
      <Table label={words.label(service.name)} caption={words.label(service.name)}>
        <Table.Head>
          <Table.Row>
            <Table.Header>{words.id}</Table.Header>
            <Table.Header>{words.zone}</Table.Header>
            <Table.Header>{words.status}</Table.Header>
            <Table.Header>{words.cpu}</Table.Header>
            <Table.Header>{words.memory}</Table.Header>
            <Table.Header numeric>{words.uptime}</Table.Header>
            <Table.Header>{words.actions}</Table.Header>
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {instances.map((instance) => (
            <Table.Row key={instance.slot}>
              <Table.Cell>
                <Code>{instance.id}</Code>
              </Table.Cell>
              <Table.Cell>{instance.zone}</Table.Cell>
              <Table.Cell>
                {instance.status === 'restarting' ? (
                  <Inline gap={2} align="center">
                    <Spinner size="sm" label={words.restarting} />
                    <Text size="sm">{words.restarting}</Text>
                  </Inline>
                ) : (
                  <Badge tone="success">{words.healthy}</Badge>
                )}
              </Table.Cell>
              <Table.Cell>
                <Meter
                  label={words.cpuLabel(instance.id)}
                  value={instance.cpu}
                  warning={75}
                  danger={90}
                  valueText={`${instance.cpu}%`}
                  messages={{ warning: words.high, danger: words.critical }}
                />
              </Table.Cell>
              <Table.Cell>
                <Meter
                  label={words.memoryLabel(instance.id)}
                  value={instance.memory}
                  warning={80}
                  danger={92}
                  valueText={`${instance.memory}%`}
                  messages={{ warning: words.high, danger: words.critical }}
                />
              </Table.Cell>
              <Table.Cell numeric>{span(now - instance.startedAt)}</Table.Cell>
              <Table.Cell>
                <Menu
                  align="end"
                  trigger={
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="overflow"
                      label={words.menu(instance.id)}
                    />
                  }
                  items={[
                    {
                      label: words.details,
                      icon: 'info',
                      onSelect: () => setOpenSlot(instance.slot),
                    },
                    {
                      label: SERVICE.viewLogs,
                      icon: 'terminal',
                      onSelect: () => navigate(paths.stream(service.id)),
                    },
                    { kind: 'separator' },
                    {
                      label: words.restart,
                      icon: 'refresh',
                      disabled: instance.status === 'restarting',
                      onSelect: () => setRestartSlot(instance.slot),
                    },
                  ]}
                />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      <Drawer
        open={open !== undefined}
        onOpenChange={(on) => {
          if (!on) setOpenSlot(null)
        }}
        title={open?.id ?? ''}
        description={words.drawerDescription(service.name, ENV_LABEL[env])}
        closeLabel={WORDS.common.close}
        footer={
          open === undefined ? undefined : (
            <Button
              variant="outline"
              tone="neutral"
              icon="refresh"
              label={words.restart}
              disabled={open.status === 'restarting'}
              onClick={() => {
                setRestartSlot(open.slot)
                setOpenSlot(null)
              }}
            />
          )
        }
      >
        {open === undefined ? null : (
          <Stack gap={5}>
            <DescriptionList
              items={[
                {
                  term: words.status,
                  detail:
                    open.status === 'restarting' ? (
                      <Badge tone="warning">{words.restarting}</Badge>
                    ) : (
                      <Badge tone="success">{words.healthy}</Badge>
                    ),
                },
                { term: words.zone, detail: open.zone },
                {
                  term: words.version,
                  detail: <Code>{running?.version ?? WORDS.common.none}</Code>,
                },
                {
                  term: words.started,
                  detail: `${text.day(open.startedAt)} · ${ago(open.startedAt, now)}`,
                },
                { term: words.cpu, detail: `${open.cpu}%` },
                { term: words.memory, detail: `${open.memory}%` },
              ]}
            />
            <Stack gap={2}>
              <Heading level={3}>{words.shell}</Heading>
              <CodeBlock
                label={words.shell}
                copyLabel={words.copyShell}
                copiedLabel={WORDS.common.copied}
              >
                {shell(open)}
              </CodeBlock>
            </Stack>
          </Stack>
        )}
      </Drawer>
      <ConfirmDialog
        open={restarting !== undefined}
        onOpenChange={(on) => {
          if (!on) setRestartSlot(null)
        }}
        tone="accent"
        title={words.restartTitle(restarting?.id ?? '')}
        description={words.restartBody}
        confirmLabel={words.restartConfirm}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          if (restarting !== undefined) restart(restarting)
          setRestartSlot(null)
        }}
      />
    </>
  )
}

/** The running version's configuration, as a tree, as text and as a command. */
function ConfigTab({ service, env, running }: TabProps) {
  const { releases } = useApp()
  const words = SERVICE.config
  const own = useMemo(
    () => releases.filter((release) => release.serviceId === service.id),
    [releases, service.id],
  )
  const version = running?.version ?? own[0]?.version ?? ''
  const config = useMemo(() => configAt(service, env, own, version), [service, env, own, version])
  const command = `nightjar config get ${service.name} --env ${env} --version ${version}`

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={2}>{words.heading(version, ENV_LABEL[env])}</Heading>
        <Text tone="secondary">{words.note}</Text>
      </Stack>
      <JsonTree data={config} label={words.tree(service.name)} defaultDepth={2} />
      <Collapsible label={words.raw}>
        <CodeBlock label={words.rawLabel} copyLabel={words.copy} copiedLabel={WORDS.common.copied}>
          {configText(config)}
        </CodeBlock>
      </Collapsible>
      <Stack gap={2}>
        <Heading level={3}>{words.cli}</Heading>
        <Inline gap={2} align="center" wrap>
          <Code>{command}</Code>
          <CopyButton
            size="sm"
            value={command}
            label={words.copyCli}
            copiedLabel={WORDS.common.copied}
          />
        </Inline>
      </Stack>
    </Stack>
  )
}

/** Two releases compared, and the deploys of this service here. */
function ReleasesTab({ service, env, running }: TabProps) {
  const { state, releases, nameOf } = useApp()
  const { now } = useLive()
  const clock = useClockText()
  const words = SERVICE.releases
  const own = useMemo(
    () => releases.filter((release) => release.serviceId === service.id),
    [releases, service.id],
  )
  const last = own[own.length - 1]?.version ?? ''
  const [to, setTo] = useState(running?.version ?? last)
  const [from, setFrom] = useState(running?.previousVersion ?? own[own.length - 2]?.version ?? last)
  const [what, setWhat] = useState<'config' | 'code'>('code')

  const options = [...own].reverse().map((release) => ({
    value: release.version,
    label:
      release.version === running?.version
        ? `${release.version} (${words.running})`
        : release.version,
    description: release.message,
  }))
  const between = useMemo(() => releasesBetween(own, from, to), [own, from, to])
  const sides = useMemo(() => {
    if (what === 'code') return codeBetween(own, from, to)
    return {
      before: configText(configAt(service, env, own, from)),
      after: configText(configAt(service, env, own, to)),
    }
  }, [what, own, from, to, service, env])
  const deploys = state.deploys
    .filter((deploy) => deploy.serviceId === service.id && deploy.env === env)
    .sort((one, other) => other.startedAt - one.startedAt)
    .slice(0, 8)

  return (
    <Stack gap={6}>
      <Stack gap={4}>
        <Heading level={2}>{words.compare}</Heading>
        <Inline gap={3} align="end" wrap>
          <Stack gap={1}>
            <Text size="sm" tone="secondary">
              {words.from}
            </Text>
            <Select
              size="sm"
              aria-label={words.from}
              options={options}
              value={from}
              onChange={(value) => {
                if (value !== null) setFrom(value)
              }}
            />
          </Stack>
          <Stack gap={1}>
            <Text size="sm" tone="secondary">
              {words.to}
            </Text>
            <Select
              size="sm"
              aria-label={words.to}
              options={options}
              value={to}
              onChange={(value) => {
                if (value !== null) setTo(value)
              }}
            />
          </Stack>
          <SegmentedControl
            size="sm"
            label={words.what}
            options={[
              { value: 'code', label: words.code },
              { value: 'config', label: words.configuration },
            ]}
            value={what}
            onChange={(value) => setWhat(value as 'config' | 'code')}
          />
        </Inline>
        {from === to ? (
          <Text tone="secondary">{words.same}</Text>
        ) : (
          <>
            <Diff
              display="lines"
              before={sides.before}
              after={sides.after}
              label={what === 'code' ? words.diffCode(from, to) : words.diffConfig(from, to)}
            />
            <Stack gap={2}>
              <Heading level={3}>{words.between(between.length)}</Heading>
              <List label={words.betweenLabel}>
                {[...between].reverse().map((release) => (
                  <List.Item
                    key={release.version}
                    title={`${release.version} · ${release.message}`}
                    description={words.by(nameOf(release.authorId), clock.day(release.builtAt))}
                    meta={release.commit}
                  />
                ))}
              </List>
            </Stack>
          </>
        )}
      </Stack>
      <Stack gap={3}>
        <Heading level={2}>{words.deploys}</Heading>
        {deploys.length === 0 ? (
          <Text tone="secondary">{words.noDeploys}</Text>
        ) : (
          <Table
            label={words.deploysLabel(service.name, ENV_LABEL[env])}
            caption={words.deploysLabel(service.name, ENV_LABEL[env])}
          >
            <Table.Head>
              <Table.Row>
                <Table.Header>{words.version}</Table.Header>
                <Table.Header>{words.status}</Table.Header>
                <Table.Header>{words.who}</Table.Header>
                <Table.Header numeric>{words.when}</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {deploys.map((deploy) => {
                const status = readDeploy(deploy, now).status
                return (
                  <Table.Row key={deploy.id}>
                    <Table.Cell>
                      <Link href={paths.deploy(deploy.id)}>{deploy.version}</Link>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge tone={DEPLOY_TONE[status]}>{DEPLOY_STATUS[status]}</Badge>
                    </Table.Cell>
                    <Table.Cell>{nameOf(deploy.byId)}</Table.Cell>
                    <Table.Cell numeric>{ago(deploy.startedAt, now)}</Table.Cell>
                  </Table.Row>
                )
              })}
            </Table.Body>
          </Table>
        )}
      </Stack>
    </Stack>
  )
}

export interface ServicePageProps {
  serviceId: string
  tab: ServiceTab
}

/**
 * One service in the environment the frame names. The tab is part of the address, so a link can
 * point at a service's instances or its releases.
 */
export function ServicePage({ serviceId, tab }: ServicePageProps) {
  const app = useApp()
  const { state } = app
  const { now, effects } = useLive()
  const { refreshing, refresh } = useRefresh()
  const service = app.service(serviceId)
  const env = state.env
  const beat = Math.floor(now / 5000) * 5000

  if (service === undefined) {
    return (
      <NotFound
        title={SERVICE.missingTitle}
        body={SERVICE.missingBody}
        href={paths.services}
        action={SERVICE.missingAction}
      />
    )
  }

  const running = currentDeploy(state.deploys, service.id, env, now)
  const runningEnd = running === null ? null : readDeploy(running, now).endedAt
  const sample = sampleAt(service, env, beat, effects)
  const health = healthOf(service, sample)
  const rules = state.rules.filter((rule) => rule.serviceId === service.id && rule.env === env)
  // What the month's incidents and this fault have spent of the budget: a figure for the page,
  // steady for a service and higher while an effect is on it.
  const faulty = effects.some(
    (effect) => effect.serviceId === service.id && effect.env === env && effect.to > now,
  )
  const budget = Math.round(12 + unit(`${service.id}:${env}:budget`) * 46 + (faulty ? 31 : 0))
  const tabProps = { service, env, running }
  const words = SERVICE

  return (
    <DetailPage
      title={service.name}
      backLabel={words.back}
      onBack={() => navigate(paths.services)}
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={WORDS.common.refresh}
      meta={
        <>
          <Badge tone={HEALTH_TONE[health]}>{HEALTH_LABEL[health]}</Badge>
          <Badge variant="outline">{ENV_LABEL[env]}</Badge>
          <span>
            {running === null || runningEnd === null
              ? words.neverDeployed
              : words.running(running.version, ago(runningEnd, now))}
          </span>
        </>
      }
      actions={
        <>
          <Menu
            align="end"
            trigger={
              <Button variant="ghost" tone="neutral" iconOnly icon="overflow" label={words.more} />
            }
            items={[
              {
                label: words.viewLogs,
                icon: 'terminal',
                onSelect: () => navigate(paths.stream(service.id)),
              },
              {
                label: words.newRule,
                icon: 'notification',
                onSelect: () => navigate(`${paths.newRule}?service=${service.id}`),
              },
              {
                label: words.declare,
                icon: 'warning',
                onSelect: () => navigate(`${paths.newIncident}?service=${service.id}`),
              },
            ]}
          />
          <Link href={paths.newDeploy(service.id)} variant="button" buttonVariant="solid">
            {words.deploy}
          </Link>
        </>
      }
      tabs={
        <Tabs
          tabs={SERVICE_TABS.map((value) => ({ value, label: words.tabs[value] }))}
          value={tab}
          onChange={(value) => navigate(paths.service(service.id, value as ServiceTab))}
        >
          <Tabs.Content value="overview">
            <OverviewTab {...tabProps} />
          </Tabs.Content>
          <Tabs.Content value="instances">
            <InstancesTab {...tabProps} />
          </Tabs.Content>
          <Tabs.Content value="config">
            <ConfigTab {...tabProps} />
          </Tabs.Content>
          <Tabs.Content value="releases">
            <ReleasesTab {...tabProps} />
          </Tabs.Content>
        </Tabs>
      }
      aside={
        <>
          <Card title={words.aside.about}>
            <Stack gap={4}>
              <Text>{service.summary}</Text>
              <DescriptionList
                items={[
                  { term: words.aside.team, detail: service.team },
                  { term: words.aside.tier, detail: TIER_LABEL[service.tier] },
                  { term: words.aside.language, detail: service.language },
                  { term: words.aside.repository, detail: <Code>{service.repository}</Code> },
                ]}
              />
            </Stack>
          </Card>
          <Card title={words.aside.budgetTitle}>
            <Meter
              label={words.aside.budget}
              value={budget}
              warning={70}
              danger={90}
              valueText={words.aside.budgetText(budget)}
              messages={{ warning: words.aside.budgetHigh, danger: words.aside.budgetCritical }}
            />
          </Card>
          <Card title={words.aside.rules}>
            {rules.length === 0 ? (
              <Text tone="secondary">{words.aside.noRules}</Text>
            ) : (
              <List label={words.aside.rulesLabel(service.name)}>
                {rules.map((rule) => {
                  const reading = readRule(rule, service, beat, effects)
                  return (
                    <List.Item
                      key={rule.id}
                      title={rule.name}
                      href={paths.rule(rule.id)}
                      trailing={
                        <Badge tone={RULE_TONE[reading.state]}>{RULE_STATE[reading.state]}</Badge>
                      }
                    />
                  )
                })}
              </List>
            )}
          </Card>
        </>
      }
    />
  )
}
