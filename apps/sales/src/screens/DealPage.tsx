import { useMemo, useState } from 'react'

import {
  Alert,
  Avatar,
  Button,
  Card,
  DatePicker,
  DescriptionList,
  DetailPage,
  FormField,
  Inline,
  InlineEdit,
  Link,
  List,
  Menu,
  Meter,
  SegmentedControl,
  Stack,
  Stepper,
  Text,
  Textarea,
  Timeline,
  toast,
  type IconRole,
  type TimelineEvent,
} from '@polymorph/react-ui'

import {
  ACTIVITY_KINDS,
  isOpen,
  OPEN_STAGES,
  type ActivityKind,
  type Deal,
  type OpenStage,
} from '../data/types'
import { FORMAT } from '../format'
import { ForecastBadge, Owner, StageBadge } from '../parts/badges'
import { calendarOf, dayOfCalendar } from '../parts/dates'
import { useDealActions } from '../parts/DealActions'
import { dealEntries } from '../parts/dealMenu'
import { navigate, paths } from '../router'
import { FAILING_DEAL_ID } from '../state/seed'
import { useApp, useFirstLoad } from '../state/store'
import {
  COMMON,
  DEAL,
  FORECAST_LABEL,
  KIND_LABEL,
  REASON_LABEL,
  SOURCE_LABEL,
  STAGE_LABEL,
} from '../words'
import { NotFound } from './NotFound'

const FIRST_EVENTS = 8
/** The days in one stage from which a deal has sat longer than usual, and from which it is stalled. */
const STAGE_LONG = 21
const STAGE_STALLED = 45

const KIND_ICON: Record<ActivityKind, IconRole> = {
  call: 'device',
  email: 'mail',
  meeting: 'team',
  note: 'comment',
}

export interface DealPageProps {
  dealId: string
}

/**
 * One deal: where it stands, what happens next, everything that has happened, and who it is
 * with. The header wins, loses, edits or deletes it, and the stage steps move it.
 */
export function DealPage({ dealId }: DealPageProps) {
  const { state } = useApp()
  const deal = state.deals.find((candidate) => candidate.id === dealId)
  if (deal === undefined) {
    return (
      <NotFound
        title={DEAL.notFound.title}
        body={DEAL.notFound.body}
        href={paths.pipeline}
        action={DEAL.notFound.action}
      />
    )
  }
  return <DealView deal={deal} />
}

function DealView({ deal }: { deal: Deal }) {
  const { state, dispatch, today, me, person, account, loaded } = useApp()
  const actions = useDealActions()
  const loading = useFirstLoad(`deal:${deal.id}`)
  const words = DEAL
  const open = isOpen(deal)
  const owner = person(deal.ownerId)
  const company = account(deal.accountId)
  const [kind, setKind] = useState<ActivityKind>('call')
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const [all, setAll] = useState(false)
  // The seeded deal whose history fails once: the retry is remembered for the session.
  const [failed, setFailed] = useState(
    deal.id === FAILING_DEAL_ID && !loaded.has('activity:retried'),
  )

  const events = useMemo(() => {
    const dated: { day: number; order: number; event: TimelineEvent }[] = []
    deal.history.forEach((entry, index) => {
      const title =
        index === 0
          ? words.activity.created
          : entry.stage === 'won'
            ? words.activity.won
            : entry.stage === 'lost'
              ? words.activity.lost(
                  deal.lostReason === null ? STAGE_LABEL.lost : REASON_LABEL[deal.lostReason],
                )
              : words.activity.moved(STAGE_LABEL[entry.stage])
      dated.push({
        day: entry.day,
        order: index,
        event: {
          title,
          time: FORMAT.day(entry.day),
          icon: entry.stage === 'won' ? 'confirm' : entry.stage === 'lost' ? 'close' : 'next',
          tone: entry.stage === 'won' ? 'success' : entry.stage === 'lost' ? 'danger' : 'accent',
        },
      })
    })
    state.activities
      .filter((activity) => activity.dealId === deal.id)
      .forEach((activity, index) => {
        dated.push({
          day: activity.day,
          order: 100 + index,
          event: {
            title: activity.text,
            time: FORMAT.day(activity.day),
            detail: words.activity.by(KIND_LABEL[activity.kind], person(activity.byId)?.name ?? ''),
            icon: KIND_ICON[activity.kind],
          },
        })
      })
    return dated
      .sort((one, other) => other.day - one.day || other.order - one.order)
      .map((entry) => entry.event)
  }, [deal, state.activities, person, words])

  const contacts = state.contacts.filter((contact) => deal.contactIds.includes(contact.id))
  const inStage = today - (deal.history.at(-1)?.day ?? deal.created)
  const stageIndex = open ? OPEN_STAGES.indexOf(deal.stage as OpenStage) : OPEN_STAGES.length
  const visible = all ? events : events.slice(0, FIRST_EVENTS)

  const log = () => {
    setTried(true)
    if (text.trim() === '') return
    dispatch({ type: 'log', dealId: deal.id, kind, text: text.trim(), day: today, byId: me.id })
    setText('')
    setTried(false)
    toast.success(words.activity.added)
  }

  return (
    <DetailPage
      title={deal.name}
      backLabel={words.back}
      onBack={() => navigate(paths.pipeline)}
      meta={
        <>
          <StageBadge stage={deal.stage} />
          {open ? <ForecastBadge forecast={deal.forecast} /> : null}
          <Text size="sm" tone="secondary">
            {FORMAT.money(deal.value)}
          </Text>
          <Owner person={owner} />
        </>
      }
      actions={
        <>
          {open ? (
            <>
              <Button icon="confirm" label={words.win} onClick={() => actions.win(deal.id)} />
              <Button
                variant="outline"
                tone="neutral"
                label={words.lose}
                onClick={() => actions.lose(deal.id)}
              />
            </>
          ) : (
            <Button
              variant="outline"
              tone="neutral"
              icon="undo"
              label={words.reopen}
              onClick={() => actions.move([deal.id], 'negotiation')}
            />
          )}
          <Menu
            align="end"
            trigger={
              <Button variant="ghost" tone="neutral" iconOnly icon="overflow" label={words.more} />
            }
            items={dealEntries(deal, actions, {
              brief: true,
              afterDelete: () => navigate(paths.pipeline),
            })}
          />
        </>
      }
      aside={
        <Stack gap={5}>
          <Card title={words.facts.title}>
            <DescriptionList
              items={[
                {
                  term: words.facts.account,
                  detail:
                    company === undefined ? (
                      ''
                    ) : (
                      <Link href={paths.account(company.id)}>{company.name}</Link>
                    ),
                },
                { term: words.facts.owner, detail: owner?.name ?? '' },
                { term: words.facts.value, detail: FORMAT.money(deal.value) },
                ...(open
                  ? [{ term: words.facts.weighted, detail: FORECAST_LABEL[deal.forecast] }]
                  : []),
                {
                  term: open ? words.facts.close : words.facts.closedOn,
                  detail: open
                    ? `${FORMAT.day(deal.close)} (${COMMON.fromToday(deal.close - today)})`
                    : FORMAT.day(deal.close),
                },
                ...(deal.lostReason === null
                  ? []
                  : [{ term: words.facts.reason, detail: REASON_LABEL[deal.lostReason] }]),
                { term: words.facts.created, detail: FORMAT.day(deal.created) },
                { term: words.facts.source, detail: SOURCE_LABEL[deal.source] },
                { term: words.facts.id, detail: COMMON.dealId(deal.id) },
              ]}
            />
          </Card>
          <Card title={words.age.title}>
            {open ? (
              <Meter
                label={words.age.label}
                value={inStage}
                max={60}
                warning={STAGE_LONG}
                danger={STAGE_STALLED}
                valueText={words.age.text(inStage, STAGE_LABEL[deal.stage])}
                messages={{ warning: words.age.high, danger: words.age.over }}
              />
            ) : (
              <Text>{words.age.cycle(deal.close - deal.created)}</Text>
            )}
          </Card>
        </Stack>
      }
    >
      <Stack gap={5}>
        <Card title={words.progress}>
          <Stepper
            activeIndex={stageIndex}
            steps={[
              ...OPEN_STAGES.map((stage) => ({ label: STAGE_LABEL[stage] })),
              {
                label: open ? words.closedStep : STAGE_LABEL[deal.stage],
                error: deal.stage === 'lost',
              },
            ]}
            onStepSelect={
              open
                ? (index) => {
                    const stage = OPEN_STAGES[index]
                    if (stage === undefined) actions.win(deal.id)
                    else if (stage !== deal.stage) actions.move([deal.id], stage)
                  }
                : undefined
            }
          />
        </Card>
        <Card title={words.nextStep.title}>
          {open ? (
            <Stack gap={3}>
              <InlineEdit
                label={words.nextStep.label}
                value={deal.nextStep}
                placeholder={words.nextStep.placeholder}
                onCommit={(next) => {
                  dispatch({ type: 'nextStep', id: deal.id, text: next, day: deal.nextStepDay })
                  toast.success(words.said.nextStep)
                }}
              />
              <FormField label={words.nextStep.dueLabel}>
                <DatePicker
                  size="sm"
                  clearable
                  value={deal.nextStepDay === null ? null : calendarOf(deal.nextStepDay)}
                  onChange={(next) =>
                    dispatch({
                      type: 'nextStep',
                      id: deal.id,
                      text: deal.nextStep,
                      day: next === null ? null : dayOfCalendar(next),
                    })
                  }
                />
              </FormField>
            </Stack>
          ) : (
            <Text tone="secondary">{words.nextStep.closed}</Text>
          )}
        </Card>
        <Card title={words.activity.title}>
          <Stack gap={5}>
            <Stack gap={3}>
              <SegmentedControl
                size="sm"
                label={words.activity.kind}
                options={ACTIVITY_KINDS.map((value) => ({ value, label: KIND_LABEL[value] }))}
                value={kind}
                onChange={(value) => setKind(value as ActivityKind)}
              />
              <FormField
                label={words.activity.text}
                error={tried && text.trim() === '' ? words.activity.required : undefined}
              >
                <Textarea
                  value={text}
                  onChange={setText}
                  rows={2}
                  placeholder={words.activity.placeholder}
                />
              </FormField>
              <Inline>
                <Button variant="soft" icon="add" label={words.activity.add} onClick={log} />
              </Inline>
            </Stack>
            {failed ? (
              <Alert
                tone="danger"
                title={words.activity.failed.title}
                action={
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    icon="refresh"
                    label={words.activity.failed.retry}
                    onClick={() => {
                      loaded.add('activity:retried')
                      setFailed(false)
                    }}
                  />
                }
              >
                {words.activity.failed.body}
              </Alert>
            ) : loading ? (
              <Text tone="secondary">{COMMON.loading}…</Text>
            ) : (
              <>
                <Timeline label={words.activity.label(deal.name)} events={visible} />
                {events.length > visible.length ? (
                  <Inline>
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      label={words.activity.older(events.length - visible.length)}
                      onClick={() => setAll(true)}
                    />
                  </Inline>
                ) : null}
              </>
            )}
          </Stack>
        </Card>
        <Card title={words.contacts.title}>
          {contacts.length === 0 ? (
            <Text tone="secondary">{words.contacts.none}</Text>
          ) : (
            <List label={words.contacts.label}>
              {contacts.map((contact) => (
                <List.Item
                  key={contact.id}
                  title={contact.name}
                  description={contact.title}
                  leading={<Avatar name={contact.name} size="sm" />}
                  meta={contact.email}
                />
              ))}
            </List>
          )}
        </Card>
      </Stack>
    </DetailPage>
  )
}
