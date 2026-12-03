import { useState } from 'react'

import {
  Accordion,
  Badge,
  Button,
  Card,
  Code,
  ConfirmDialog,
  CopyButton,
  DescriptionList,
  DetailPage,
  FormField,
  Inline,
  List,
  Select,
  Stack,
  Text,
  Textarea,
  Timeline,
  toast,
} from '@polymorph/react-ui'

import type { IncidentStatus } from '../data/types'
import { ago, span } from '../format'
import { healthOf, sampleAt } from '../logic/metrics'
import { navigate, paths } from '../router'
import { useApp, useLive } from '../state/store'
import { ENV_LABEL, HEALTH_LABEL, INCIDENT, INCIDENT_STATUS, SEVERITY_LABEL, WORDS } from '../words'
import { NotFound } from './NotFound'
import { HEALTH_TONE, INCIDENT_TONE, SEVERITY_TONE, useClockText } from './parts'

const OPEN_STATUSES: readonly IncidentStatus[] = ['investigating', 'identified', 'monitoring']
const UPDATE_TONE = {
  investigating: 'danger',
  identified: 'warning',
  monitoring: 'info',
  resolved: 'success',
} as const

export interface IncidentPageProps {
  incidentId: string
}

/** One incident: its timeline, the update form while it is open, and its review once it is not. */
export function IncidentPage({ incidentId }: IncidentPageProps) {
  const app = useApp()
  const { state, dispatch, clock, nameOf } = app
  const { now, effects } = useLive()
  const text = useClockText()
  const incident = state.incidents.find((candidate) => candidate.id === incidentId)
  const [status, setStatus] = useState<IncidentStatus>(incident?.status ?? 'investigating')
  const [update, setUpdate] = useState('')
  const [tried, setTried] = useState(false)
  const [resolving, setResolving] = useState(false)
  const words = INCIDENT

  if (incident === undefined) {
    return (
      <NotFound
        title={words.missingTitle}
        body={words.missingBody}
        href={paths.incidents}
        action={words.missingAction}
      />
    )
  }

  const open = incident.resolvedAt === null
  const beat = Math.floor(now / 5000) * 5000
  const command = `nightjar incident follow ${incident.id}`

  const post = () => {
    setTried(true)
    if (update.trim() === '') return
    dispatch({ type: 'updateIncident', id: incident.id, status, text: update, at: clock.now() })
    setUpdate('')
    setTried(false)
    toast.success(words.posted)
  }

  const resolve = () => {
    setResolving(false)
    dispatch({
      type: 'updateIncident',
      id: incident.id,
      status: 'resolved',
      text: update.trim() === '' ? words.resolveDefault : update,
      at: clock.now(),
    })
    setUpdate('')
    setTried(false)
    toast.success(words.resolved(incident.id), {
      action: {
        label: WORDS.common.undo,
        onClick: () => {
          dispatch({ type: 'reopenIncident', id: incident.id, at: clock.now() })
          toast.info(words.reopened(incident.id))
        },
      },
    })
  }

  return (
    <>
      <DetailPage
        title={`${incident.id} · ${incident.title}`}
        backLabel={words.back}
        onBack={() => navigate(paths.incidents)}
        meta={
          <>
            <Badge tone={SEVERITY_TONE[incident.severity]}>
              {SEVERITY_LABEL[incident.severity]}
            </Badge>
            <Badge tone={INCIDENT_TONE[incident.status]}>{INCIDENT_STATUS[incident.status]}</Badge>
            <span>{words.meta(nameOf(incident.commanderId), ago(incident.startedAt, now))}</span>
          </>
        }
        actions={
          open ? (
            <Button variant="solid" label={words.resolve} onClick={() => setResolving(true)} />
          ) : undefined
        }
        aside={
          <>
            <Card title={words.facts.title}>
              <DescriptionList
                items={[
                  { term: words.facts.number, detail: <Code>{incident.id}</Code> },
                  { term: words.facts.severity, detail: SEVERITY_LABEL[incident.severity] },
                  { term: words.facts.status, detail: INCIDENT_STATUS[incident.status] },
                  { term: words.facts.environment, detail: ENV_LABEL[incident.env] },
                  { term: words.facts.commander, detail: nameOf(incident.commanderId) },
                  { term: words.facts.started, detail: text.day(incident.startedAt) },
                  ...(incident.resolvedAt === null
                    ? []
                    : [{ term: words.facts.resolved, detail: text.day(incident.resolvedAt) }]),
                ]}
              />
            </Card>
            <Card title={words.services}>
              <List label={words.servicesLabel(incident.id)}>
                {incident.serviceIds.map((id) => {
                  const service = app.service(id)
                  if (service === undefined) return null
                  const health = healthOf(service, sampleAt(service, incident.env, beat, effects))
                  return (
                    <List.Item
                      key={id}
                      title={service.name}
                      href={paths.service(id)}
                      trailing={<Badge tone={HEALTH_TONE[health]}>{HEALTH_LABEL[health]}</Badge>}
                    />
                  )
                })}
              </List>
            </Card>
            <Card title={words.command}>
              <Inline gap={2} align="center" wrap>
                <Code>{command}</Code>
                <CopyButton
                  size="sm"
                  value={command}
                  label={words.copyCommand}
                  copiedLabel={WORDS.common.copied}
                />
              </Inline>
            </Card>
          </>
        }
      >
        <Stack gap={5}>
          <Text tone="secondary">
            {incident.resolvedAt === null
              ? words.openFor(span(now - incident.startedAt))
              : words.lasted(span(incident.resolvedAt - incident.startedAt))}
          </Text>
          {open ? (
            <Card title={words.post}>
              <Stack gap={4}>
                <FormField label={words.status}>
                  <Select
                    options={OPEN_STATUSES.map((value) => ({
                      value,
                      label: INCIDENT_STATUS[value],
                    }))}
                    value={status}
                    onChange={(value) => {
                      if (value !== null) setStatus(value as IncidentStatus)
                    }}
                  />
                </FormField>
                <FormField
                  label={words.text}
                  required
                  error={tried && update.trim() === '' ? words.textError : undefined}
                >
                  <Textarea
                    value={update}
                    onChange={setUpdate}
                    placeholder={words.textPlaceholder}
                    rows={3}
                  />
                </FormField>
                <Inline justify="end">
                  <Button variant="soft" label={words.send} onClick={post} />
                </Inline>
              </Stack>
            </Card>
          ) : null}
          <Card title={words.timeline}>
            <Timeline
              label={words.timelineLabel(incident.id)}
              events={[...incident.updates].reverse().map((entry) => ({
                title: words.updateTitle(INCIDENT_STATUS[entry.status], nameOf(entry.byId)),
                time: text.day(entry.at),
                detail: entry.text,
                tone: UPDATE_TONE[entry.status],
              }))}
            />
          </Card>
          {open ? null : (
            <Card title={words.review}>
              {incident.review === null ? (
                <Text tone="secondary">{words.noReview}</Text>
              ) : (
                <Accordion
                  type="multiple"
                  headingLevel={3}
                  defaultValue={['summary']}
                  items={[
                    {
                      value: 'summary',
                      label: words.reviewParts.summary,
                      content: <Text>{incident.review.summary}</Text>,
                    },
                    {
                      value: 'impact',
                      label: words.reviewParts.impact,
                      content: <Text>{incident.review.impact}</Text>,
                    },
                    {
                      value: 'cause',
                      label: words.reviewParts.cause,
                      content: <Text>{incident.review.cause}</Text>,
                    },
                    {
                      value: 'followUps',
                      label: words.reviewParts.followUps,
                      content: (
                        <List label={words.reviewParts.followUps}>
                          {incident.review.followUps.map((item) => (
                            <List.Item key={item} title={item} />
                          ))}
                        </List>
                      ),
                    },
                  ]}
                />
              )}
            </Card>
          )}
        </Stack>
      </DetailPage>
      <ConfirmDialog
        open={resolving}
        onOpenChange={setResolving}
        tone="accent"
        title={words.resolveTitle(incident.id)}
        description={words.resolveBody}
        confirmLabel={words.resolveConfirm}
        cancelLabel={WORDS.common.cancel}
        onConfirm={resolve}
      />
    </>
  )
}
