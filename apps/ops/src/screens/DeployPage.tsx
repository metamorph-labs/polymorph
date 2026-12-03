import { useMemo, useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  Card,
  Code,
  ConfirmDialog,
  DescriptionList,
  DetailPage,
  Diff,
  Inline,
  Link,
  LogView,
  Progress,
  SegmentedControl,
  Spinner,
  Stack,
  Text,
  Timeline,
  toast,
} from '@polymorph/react-ui'

import type { Deploy } from '../data/types'
import { ago, offset, percent, span } from '../format'
import { codeBetween, configAt, configText } from '../logic/config'
import { isActive, readDeploy } from '../logic/deploys'
import { deployOutput } from '../logic/logs'
import { sampleAt } from '../logic/metrics'
import { navigate, paths } from '../router'
import { useApp, useFirstLoad, useLive, useRefresh } from '../state/store'
import {
  DEPLOY,
  DEPLOY_STATUS,
  DEPLOY_STEPS,
  ENV_LABEL,
  LOGS,
  STEP_LABEL,
  STRATEGY_LABEL,
  WORDS,
} from '../words'
import { NotFound } from './NotFound'
import { DEPLOY_TONE, useClockText } from './parts'

/** The record of an archived deploy fails to load once in a session, then loads. */
const retried = new Set<string>()

function Record({ deploy }: { deploy: Deploy }) {
  const app = useApp()
  const { state, dispatch, clock, releases, nameOf, rollBack } = app
  const { now, effects } = useLive()
  const text = useClockText()
  const { refreshing, refresh } = useRefresh()
  const [confirming, setConfirming] = useState(false)
  const [what, setWhat] = useState<'code' | 'config'>('code')
  const words = DEPLOY
  const service = app.service(deploy.serviceId)
  const name = service?.name ?? deploy.serviceId
  const reading = readDeploy(deploy, now)
  const active = isActive(reading.status)
  const step = reading.steps[Math.min(reading.stepIndex, reading.steps.length - 1)]
  const total = reading.steps.reduce((sum, each) => sum + each.seconds, 0) * 1000

  const own = useMemo(
    () => releases.filter((release) => release.serviceId === deploy.serviceId),
    [releases, deploy.serviceId],
  )
  const output = useMemo(
    () => deployOutput(deploy, name, now),
    // The output grows a line at a time, so a second is as often as it can change.
    [deploy, name, now],
  )
  const lines = useMemo(
    () =>
      output.map((line) => ({
        id: line.id,
        text: line.text,
        level: line.level ?? undefined,
        time: offset(line.offsetMs),
      })),
    [output],
  )
  const sides = useMemo(() => {
    const from = deploy.previousVersion
    if (from === null || service === undefined) return null
    if (what === 'code') return codeBetween(own, from, deploy.version)
    return {
      before: configText(configAt(service, deploy.env, own, from)),
      after: configText(configAt(service, deploy.env, own, deploy.version)),
    }
  }, [what, own, deploy, service])

  // A release that is live and carries a fault reads worse than the hour before it took traffic.
  const beat = Math.floor(now / 5000) * 5000
  const worse =
    service !== undefined &&
    deploy.regression !== null &&
    reading.status === 'succeeded' &&
    reading.liveAt !== null
      ? {
          now: sampleAt(service, deploy.env, beat, effects).errorRate,
          before: sampleAt(service, deploy.env, reading.liveAt - 600_000, effects).errorRate,
        }
      : null

  const canRollBack =
    deploy.strategy !== 'rollback' &&
    deploy.previousVersion !== null &&
    deploy.rolledBackBy === null &&
    reading.status !== 'failed' &&
    reading.status !== 'rolled-back' &&
    // Only the deploy whose version runs, or is on its way, has something to roll back.
    !state.deploys.some(
      (other) =>
        other.id !== deploy.id &&
        other.serviceId === deploy.serviceId &&
        other.env === deploy.env &&
        other.startedAt > deploy.startedAt &&
        other.failsAt === null,
    )

  const events = reading.steps.map((each, index) => {
    const label = STEP_LABEL[each.kind](each.traffic)
    const failed = reading.status === 'failed' && index === reading.stepIndex
    const done = index < reading.stepIndex && !failed
    const current = index === reading.stepIndex && active
    return {
      title: label,
      time: done
        ? DEPLOY_STEPS.stepDone
        : failed
          ? DEPLOY_STEPS.stepFailed
          : current
            ? DEPLOY_STEPS.stepNow
            : DEPLOY_STEPS.stepWaiting,
      detail: done || failed ? undefined : DEPLOY_STEPS.stepTakes(span(each.seconds * 1000)),
      icon: done ? ('success' as const) : failed ? ('warning' as const) : undefined,
      tone: done
        ? ('success' as const)
        : failed
          ? ('danger' as const)
          : current
            ? ('accent' as const)
            : ('neutral' as const),
    }
  })

  return (
    <>
      <DetailPage
        title={words.title(name, deploy.version)}
        backLabel={words.back}
        onBack={() => navigate(paths.deploys)}
        onRefresh={refresh}
        refreshing={refreshing}
        refreshLabel={WORDS.common.refresh}
        meta={
          <>
            <Badge tone={DEPLOY_TONE[reading.status]}>{DEPLOY_STATUS[reading.status]}</Badge>
            <Badge variant="outline">{ENV_LABEL[deploy.env]}</Badge>
            <span>{words.by(nameOf(deploy.byId), ago(deploy.startedAt, now))}</span>
          </>
        }
        actions={
          <>
            {reading.status === 'running' ? (
              <Button
                variant="outline"
                tone="neutral"
                icon="pause"
                label={words.pause}
                onClick={() => {
                  dispatch({ type: 'pauseDeploy', id: deploy.id, at: clock.now() })
                  toast.info(words.paused)
                }}
              />
            ) : null}
            {reading.status === 'paused' ? (
              <Button
                variant="outline"
                tone="neutral"
                icon="run"
                label={words.resume}
                onClick={() => {
                  dispatch({ type: 'resumeDeploy', id: deploy.id, at: clock.now() })
                  toast.info(words.resumed)
                }}
              />
            ) : null}
            {canRollBack ? (
              <Button
                variant="outline"
                tone="danger"
                label={words.rollBack}
                onClick={() => setConfirming(true)}
              />
            ) : null}
          </>
        }
        aside={
          <Card title={words.facts.title}>
            <DescriptionList
              items={[
                { term: words.facts.number, detail: <Code>{deploy.id}</Code> },
                {
                  term: words.facts.service,
                  detail: <Link href={paths.service(deploy.serviceId)}>{name}</Link>,
                },
                { term: words.facts.environment, detail: ENV_LABEL[deploy.env] },
                { term: words.facts.version, detail: <Code>{deploy.version}</Code> },
                {
                  term: words.facts.previous,
                  detail:
                    deploy.previousVersion === null ? (
                      WORDS.common.none
                    ) : (
                      <Code>{deploy.previousVersion}</Code>
                    ),
                },
                { term: words.facts.strategy, detail: STRATEGY_LABEL[deploy.strategy] },
                ...(deploy.strategy === 'canary'
                  ? [{ term: words.facts.bake, detail: span(deploy.bakeSeconds * 1000) }]
                  : []),
                { term: words.facts.by, detail: nameOf(deploy.byId) },
                { term: words.facts.started, detail: text.day(deploy.startedAt) },
                ...(deploy.note === '' ? [] : [{ term: words.facts.note, detail: deploy.note }]),
              ]}
            />
          </Card>
        }
      >
        <Stack gap={5}>
          {worse !== null && worse.now > worse.before * 2 ? (
            <Alert
              tone="warning"
              title={words.worseTitle}
              action={
                canRollBack ? (
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    label={words.rollBack}
                    onClick={() => setConfirming(true)}
                  />
                ) : undefined
              }
            >
              {words.worse(percent(worse.now), percent(worse.before))}
            </Alert>
          ) : null}
          {deploy.rolledBackBy !== null ? (
            <Alert tone="info" title={words.rolledBackBy}>
              <Link href={paths.deploy(deploy.rolledBackBy)}>{words.seeRollback}</Link>
            </Alert>
          ) : null}
          {deploy.rollbackOf !== null ? (
            <Alert tone="info" title={words.rollbackOf}>
              <Link href={paths.deploy(deploy.rollbackOf)}>{words.seeOriginal}</Link>
            </Alert>
          ) : null}
          {reading.status === 'failed' && step !== undefined ? (
            <Alert tone="danger" title={DEPLOY_STATUS.failed}>
              {words.failedAt(STEP_LABEL[step.kind](step.traffic))}
            </Alert>
          ) : null}
          <Card title={words.steps}>
            <Stack gap={4}>
              <Stack gap={2}>
                <Inline justify="between" align="center" wrap>
                  <Inline gap={2} align="center">
                    {reading.status === 'running' ? (
                      <Spinner size="sm" label={words.working} />
                    ) : null}
                    <Text>
                      {active && step !== undefined
                        ? words.stepOf(
                            reading.stepIndex + 1,
                            reading.steps.length,
                            STEP_LABEL[step.kind](step.traffic),
                          )
                        : DEPLOY_STATUS[reading.status]}
                    </Text>
                  </Inline>
                  <Text size="sm" tone="secondary">
                    {active
                      ? `${words.elapsed(span(reading.elapsedMs))}, ${words.left(span(Math.max(1000, total - reading.elapsedMs)))}`
                      : words.took(span(reading.elapsedMs))}
                  </Text>
                </Inline>
                <Progress
                  value={reading.percent}
                  label={words.progress(name, deploy.version)}
                  tone={reading.status === 'failed' ? 'danger' : undefined}
                />
              </Stack>
              <Timeline label={DEPLOY_STEPS.stepsLabel(name, deploy.version)} events={events} />
            </Stack>
          </Card>
          <Card title={words.output}>
            <LogView
              label={words.outputLabel(name, deploy.version)}
              lines={lines}
              streaming={reading.status === 'running'}
              wrap={state.settings.wrapLogs}
              messages={{
                jumpToLatest: LOGS.jump,
                info: 'info',
                warning: 'warning',
                error: 'error',
              }}
            />
          </Card>
          <Card title={words.changes}>
            {sides === null || deploy.previousVersion === null ? (
              <Text tone="secondary">{words.noChanges}</Text>
            ) : (
              <Stack gap={4}>
                <Inline justify="between" align="center" wrap>
                  <Text tone="secondary">{words.changesFrom(deploy.previousVersion)}</Text>
                  <SegmentedControl
                    size="sm"
                    label={words.what}
                    options={[
                      { value: 'code', label: words.code },
                      { value: 'config', label: words.configuration },
                    ]}
                    value={what}
                    onChange={(value) => setWhat(value as 'code' | 'config')}
                  />
                </Inline>
                <Diff
                  display="lines"
                  before={sides.before}
                  after={sides.after}
                  label={
                    what === 'code'
                      ? words.diffCode(deploy.previousVersion, deploy.version)
                      : words.diffConfig(deploy.previousVersion, deploy.version)
                  }
                />
              </Stack>
            )}
          </Card>
        </Stack>
      </DetailPage>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        tone="danger"
        title={words.rollTitle(name, deploy.previousVersion ?? '')}
        description={words.rollBody(
          deploy.version,
          deploy.previousVersion ?? '',
          ENV_LABEL[deploy.env],
        )}
        confirmLabel={words.rollConfirm(deploy.previousVersion ?? '')}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          setConfirming(false)
          const id = rollBack(deploy.id)
          toast.info(words.rollStarted(deploy.previousVersion ?? ''))
          navigate(paths.deploy(id))
        }}
      />
    </>
  )
}

export interface DeployPageProps {
  deployId: string
}

/** One deploy: where it is, what it printed, what it changed, and the way back. */
export function DeployPage({ deployId }: DeployPageProps) {
  const { state, loadMs } = useApp()
  const deploy = state.deploys.find((candidate) => candidate.id === deployId)
  const loading = useFirstLoad(`deploy:${deployId}`)
  const [again, setAgain] = useState(0)
  const [retrying, setRetrying] = useState(false)
  const words = DEPLOY

  if (deploy === undefined) {
    return (
      <NotFound
        title={words.missingTitle}
        body={words.missingBody}
        href={paths.deploys}
        action={words.missingAction}
      />
    )
  }

  if (loading || retrying) {
    return (
      <DetailPage
        title={`${deploy.id} · ${deploy.version}`}
        backLabel={words.back}
        onBack={() => navigate(paths.deploys)}
      >
        <Inline gap={3} align="center">
          <Spinner label={words.loading} />
          <Text tone="secondary">{words.loading}</Text>
        </Inline>
      </DetailPage>
    )
  }

  if (deploy.archived === true && !retried.has(deploy.id)) {
    return (
      <DetailPage
        title={`${deploy.id} · ${deploy.version}`}
        backLabel={words.back}
        onBack={() => navigate(paths.deploys)}
      >
        <Alert
          key={again}
          tone="danger"
          title={words.failedTitle}
          action={
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={WORDS.common.retry}
              onClick={() => {
                setRetrying(true)
                window.setTimeout(() => {
                  retried.add(deploy.id)
                  setRetrying(false)
                  setAgain((value) => value + 1)
                }, loadMs)
              }}
            />
          }
        >
          {words.failedBody}
        </Alert>
      </DetailPage>
    )
  }

  return <Record deploy={deploy} />
}
