import { useEffect, useState } from 'react'

import { Icon } from '@polymorph/react'
import {
  BarChart,
  Button,
  Dashboard,
  EmptyState,
  Inline,
  Link,
  Meter,
  Progress,
  Skeleton,
  Stack,
  Table,
  Text,
  Tour,
  toast,
  type StatProps,
} from '@polymorph/react-ui'

import { planOf } from '../data/plans'
import { sampleFor } from '../data/seed'
import { dayOf, daysBetween, longDay, money, monthShort } from '../format'
import { renewsOn } from '../logic/billing'
import { doneCount, tasksOf, type TaskId } from '../logic/checklist'
import { allowance, clientOf, incomeByMonth, stateOf, summarise, totalOf } from '../logic/invoices'
import { StatusBadge } from '../parts/StatusBadge'
import { useProduct } from '../product/ProductShell'
import { paths } from '../router'
import { useAccount, useSitting, useStore } from '../state/store'
import { DASHBOARD } from '../words/app'

function partOfDay(now: string): 'morning' | 'afternoon' | 'evening' {
  const hour = new Date(now).getHours()
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
}

/**
 * The dashboard: what is owed, what came in, what is late, and the first tasks of a new account.
 * Every number follows the invoices, so an invoice marked as paid on another page changes it at
 * once. The tour opens on a first visit and can be replayed.
 */
export function DashboardPage() {
  const words = DASHBOARD
  const { dispatch, now, loaded, pace } = useStore()
  const account = useAccount()
  const product = useProduct()
  const [tourOpen, setTourOpen] = useSitting<boolean>('tour:open', false)
  const [hidden, setHidden] = useSitting<boolean>('tasks:hidden', false)
  const [refreshing, setRefreshing] = useState(false)
  const at = now()
  const today = dayOf(at)
  const currency = account.business.currency
  const summary = summarise(account.invoices, at)
  const income = incomeByMonth(account.invoices, at, 12)
  const tasks = tasksOf(account)
  const done = doneCount(tasks)
  const waiting = account.invoices
    .filter((invoice) => invoice.status === 'sent')
    .sort((a, b) => a.due.localeCompare(b.due))
  const left = allowance(account, at)
  const renews = renewsOn(account)
  const empty = account.invoices.length === 0

  // A first visit opens the tour once the page has its numbers.
  const first = loaded && account.tour === 'new' && !empty
  useEffect(() => {
    if (first) setTourOpen(true)
  }, [first, setTourOpen])

  const change =
    summary.paidLastMonth === 0
      ? undefined
      : Math.round(((summary.paidThisMonth - summary.paidLastMonth) / summary.paidLastMonth) * 100)

  const figures: StatProps[] = [
    {
      label: words.stats.outstanding,
      value: money(summary.outstanding, currency, true),
      description: words.stats.outstandingNote(summary.outstandingCount),
    },
    {
      label: words.stats.paid,
      value: money(summary.paidThisMonth, currency, true),
      delta:
        change === undefined
          ? undefined
          : { value: `${Math.abs(change)}%`, direction: change >= 0 ? 'up' : 'down' },
      deltaLabel: ({ value, direction }) =>
        words.stats.paidDelta(`${direction === 'up' ? 'Up' : 'Down'} ${value}`),
      spark: income.slice(-6).map((month) => month.paid),
      sparkLabel: words.stats.spark,
    },
    {
      label: words.stats.overdue,
      value: money(summary.overdue, currency, true),
      description: words.stats.overdueNote(summary.overdueCount),
    },
    {
      label: words.stats.days,
      value: summary.daysToPay === null ? '–' : String(summary.daysToPay),
      description: summary.daysToPay === null ? words.stats.daysNone : words.stats.daysNote,
    },
  ]
  const stats = figures.map((stat) => ({
    ...stat,
    loading: !loaded,
    loadingLabel: words.stats.loading,
  }))

  const taskAction = (id: TaskId) => {
    const copy = words.tasks.items[id]
    if (id === 'tour') {
      return (
        <Button variant="ghost" size="sm" label={copy.action} onClick={() => setTourOpen(true)} />
      )
    }
    const href = id === 'setup' ? paths.setup : id === 'invite' ? paths.account() : paths.invoices()
    return (
      <Link variant="button" buttonVariant="ghost" size="sm" href={href}>
        {copy.action}
      </Link>
    )
  }

  return (
    <>
      <Dashboard
        title={words.greeting(partOfDay(at), account.name.split(' ')[0] ?? account.name)}
        description={words.description(account.business.name, longDay(today))}
        onRefresh={() => {
          setRefreshing(true)
          window.setTimeout(() => {
            setRefreshing(false)
            toast({ title: words.refreshed, durationMs: 3000 })
          }, pace.workMs)
        }}
        refreshing={refreshing}
        refreshLabel={words.refresh}
        stats={stats}
        primary={
          empty ? (
            <Dashboard.Panel>
              <EmptyState
                icon="document"
                title={words.empty.title}
                headingLevel={2}
                description={words.empty.description}
                action={<Button label={words.empty.action} onClick={() => product.edit(null)} />}
                secondaryAction={
                  <Button
                    variant="outline"
                    tone="neutral"
                    label={words.empty.sample}
                    onClick={() => {
                      dispatch({ type: 'account/patch', patch: sampleFor(account, at) })
                      toast.success(words.empty.loaded, { durationMs: 4000 })
                    }}
                  />
                }
              />
            </Dashboard.Panel>
          ) : (
            <>
              <Tour.Target name="income">
                <Dashboard.Panel title={words.income.title}>
                  {loaded && income.every((month) => month.paid + month.waiting === 0) ? (
                    <EmptyState
                      icon="time"
                      title={words.income.none.title}
                      headingLevel={3}
                      description={words.income.none.description}
                    />
                  ) : (
                    <BarChart
                      label={words.income.label}
                      loading={!loaded}
                      mode="stacked"
                      data={income.map((month) => ({
                        month: monthShort(`${month.month}-01`),
                        paid: month.paid,
                        waiting: month.waiting,
                      }))}
                      series={[
                        { key: 'paid', label: words.income.paid },
                        { key: 'waiting', label: words.income.waiting },
                      ]}
                      x={{ key: 'month', label: words.income.month }}
                      y={{
                        label: words.income.amount,
                        format: { style: 'currency', currency, maximumFractionDigits: 0 },
                      }}
                    />
                  )}
                </Dashboard.Panel>
              </Tour.Target>
              <Tour.Target name="waiting">
                <Dashboard.Panel title={words.waiting.title}>
                  {!loaded ? (
                    <Stack gap={3}>
                      <Skeleton shape="text" label={words.stats.loading} width="twoThirds" />
                      <Skeleton shape="text" />
                      <Skeleton shape="text" width="half" />
                    </Stack>
                  ) : waiting.length === 0 ? (
                    <EmptyState
                      icon="success"
                      title={words.waiting.none.title}
                      headingLevel={3}
                      description={words.waiting.none.description}
                    />
                  ) : (
                    <Stack gap={3}>
                      <Table label={words.waiting.caption} caption={words.waiting.caption}>
                        <Table.Head>
                          <Table.Row>
                            <Table.Header>{words.waiting.number}</Table.Header>
                            <Table.Header>{words.waiting.client}</Table.Header>
                            <Table.Header>{words.waiting.due}</Table.Header>
                            <Table.Header numeric>{words.waiting.amount}</Table.Header>
                          </Table.Row>
                        </Table.Head>
                        <Table.Body>
                          {waiting.slice(0, 6).map((invoice) => {
                            const days = daysBetween(today, invoice.due)
                            return (
                              <Table.Row key={invoice.id}>
                                <Table.Cell>
                                  <Link href={paths.invoice(invoice.id)}>{invoice.number}</Link>
                                </Table.Cell>
                                <Table.Cell>
                                  {clientOf(account, invoice.clientId)?.name ?? ''}
                                </Table.Cell>
                                <Table.Cell>
                                  <Inline gap={2} align="center" wrap>
                                    {stateOf(invoice, today) === 'overdue' ? (
                                      <StatusBadge state="overdue" />
                                    ) : null}
                                    <Text size="sm">
                                      {days < 0
                                        ? words.waiting.late(-days)
                                        : words.waiting.dueIn(days)}
                                    </Text>
                                  </Inline>
                                </Table.Cell>
                                <Table.Cell numeric>{money(totalOf(invoice), currency)}</Table.Cell>
                              </Table.Row>
                            )
                          })}
                        </Table.Body>
                      </Table>
                      <Inline>
                        <Link variant="standalone" href={paths.invoices('open')}>
                          {words.waiting.all}
                        </Link>
                      </Inline>
                    </Stack>
                  )}
                </Dashboard.Panel>
              </Tour.Target>
            </>
          )
        }
        secondary={
          <>
            {hidden ? null : (
              <Tour.Target name="tasks">
                <Dashboard.Panel title={words.tasks.title}>
                  <Stack gap={4}>
                    <Progress
                      value={(done / tasks.length) * 100}
                      label={words.tasks.progress(done, tasks.length)}
                    />
                    <Text size="sm" tone="secondary">
                      {words.tasks.progress(done, tasks.length)}
                    </Text>
                    <Stack as="ul" gap={3}>
                      {tasks.map((task) => (
                        <li key={task.id}>
                          <Inline gap={3} align="start" justify="between">
                            <Inline gap={2} align="start">
                              <Icon
                                name={task.done ? 'success' : 'indeterminate'}
                                label={task.done ? words.tasks.done : words.tasks.open}
                              />
                              <Text size="sm" tone={task.done ? 'secondary' : 'primary'}>
                                {words.tasks.items[task.id].label}
                              </Text>
                            </Inline>
                            {task.done ? null : taskAction(task.id)}
                          </Inline>
                        </li>
                      ))}
                    </Stack>
                    {done === tasks.length ? (
                      <Stack gap={3}>
                        <Text size="sm">{words.tasks.allDone}</Text>
                        <Inline>
                          <Button
                            variant="outline"
                            tone="neutral"
                            size="sm"
                            label={words.tasks.hide}
                            onClick={() => setHidden(true)}
                          />
                        </Inline>
                      </Stack>
                    ) : null}
                  </Stack>
                </Dashboard.Panel>
              </Tour.Target>
            )}
            <Dashboard.Panel title={words.allowance.title}>
              {left === null ? (
                <Stack gap={3}>
                  <Text size="sm">{words.allowance.unlimited(planOf(account.plan).name)}</Text>
                  {renews === null ? null : (
                    <Text size="sm" tone="secondary">
                      {words.allowance.renews(longDay(renews))}
                    </Text>
                  )}
                  <Inline>
                    <Link variant="standalone" href={paths.account('plan')}>
                      {words.allowance.manage}
                    </Link>
                  </Inline>
                </Stack>
              ) : (
                <Stack gap={3}>
                  <Meter
                    label={words.allowance.label}
                    value={left.used}
                    max={left.limit}
                    warning={left.limit - 1}
                    danger={left.limit}
                    valueText={words.allowance.text(left.used, left.limit)}
                    messages={{ warning: words.allowance.warning, danger: words.allowance.danger }}
                  />
                  <Text size="sm" tone="secondary">
                    {words.allowance.note}
                  </Text>
                  <Inline>
                    <Link variant="standalone" href={paths.account('plan')}>
                      {words.allowance.upgrade}
                    </Link>
                  </Inline>
                </Stack>
              )}
            </Dashboard.Panel>
          </>
        }
      />
      <Tour
        open={tourOpen && loaded}
        steps={words.tour.steps}
        messages={words.tour.messages}
        onEnd={(reason) => {
          setTourOpen(false)
          const finished = reason === 'finished'
          if (finished || account.tour === 'new') {
            dispatch({
              type: 'account/patch',
              patch: { tour: finished ? 'finished' : 'skipped' },
            })
          }
          toast({ title: finished ? words.tour.finished : words.tour.skipped, durationMs: 4000 })
        }}
      />
    </>
  )
}
