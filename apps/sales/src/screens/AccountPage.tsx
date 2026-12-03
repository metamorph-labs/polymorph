import { useMemo, useState } from 'react'

import {
  Avatar,
  Badge,
  BarChart,
  Button,
  Card,
  DataTable,
  DescriptionList,
  DetailPage,
  Grid,
  Inline,
  Link,
  List,
  Stack,
  Stat,
  Text,
  Timeline,
  type DataTableColumn as Column,
  type TimelineEvent,
} from '@polymorph/react-ui'

import { isOpen, type Deal } from '../data/types'
import { FORMAT, MONEY_FORMAT } from '../format'
import { quarterlyRevenue } from '../logic/metrics'
import { quarterName, quarterOf } from '../logic/period'
import { Owner, StageBadge } from '../parts/badges'
import { useDealActions } from '../parts/DealActions'
import { navigate, paths } from '../router'
import { useApp, useFirstLoad } from '../state/store'
import { ACCOUNTS, COMMON, DEAL, KIND_LABEL, REGION_LABEL, STAGE_LABEL } from '../words'
import { NotFound } from './NotFound'

const FIRST_EVENTS = 8

export interface AccountPageProps {
  accountId: string
}

/** One account: what it is worth, every deal with it, and everything that has happened. */
export function AccountPage({ accountId }: AccountPageProps) {
  const { state, today, person, account: accountOf } = useApp()
  const actions = useDealActions()
  const loading = useFirstLoad(`account:${accountId}`)
  const [all, setAll] = useState(false)
  const words = ACCOUNTS.detail
  const account = accountOf(accountId)
  const { deals: everyDeal, activities, contacts, settings } = state

  const deals = useMemo(
    () =>
      everyDeal
        .filter((deal) => deal.accountId === accountId)
        .sort(
          (one, other) => Number(isOpen(other)) - Number(isOpen(one)) || other.close - one.close,
        ),
    [everyDeal, accountId],
  )
  const events = useMemo(() => {
    const names = new Map(deals.map((deal) => [deal.id, deal]))
    const dated: { day: number; event: TimelineEvent }[] = []
    for (const deal of deals) {
      deal.history.forEach((entry, index) => {
        if (index !== 0 && entry.stage !== 'won' && entry.stage !== 'lost') return
        dated.push({
          day: entry.day,
          event: {
            title:
              index === 0
                ? `${DEAL.activity.created}: ${deal.name}`
                : `${STAGE_LABEL[entry.stage]}: ${deal.name}`,
            time: FORMAT.day(entry.day),
            detail: FORMAT.money(deal.value),
            icon: entry.stage === 'won' ? 'confirm' : entry.stage === 'lost' ? 'close' : 'add',
            tone: entry.stage === 'won' ? 'success' : entry.stage === 'lost' ? 'danger' : 'accent',
            href: paths.deal(deal.id),
          },
        })
      })
    }
    for (const activity of activities) {
      const deal = names.get(activity.dealId)
      if (deal === undefined) continue
      dated.push({
        day: activity.day,
        event: {
          title: activity.text,
          time: FORMAT.day(activity.day),
          detail: `${KIND_LABEL[activity.kind]} · ${deal.name}`,
        },
      })
    }
    return dated.sort((one, other) => other.day - one.day).map((entry) => entry.event)
  }, [deals, activities])

  if (account === undefined) {
    return (
      <NotFound
        title={words.notFound.title}
        body={words.notFound.body}
        href={paths.accounts}
        action={words.notFound.action}
      />
    )
  }

  const open = deals.filter(isOpen)
  const won = deals.filter((deal) => deal.stage === 'won')
  const lost = deals.filter((deal) => deal.stage === 'lost')
  const sum = (list: readonly Deal[]) => list.reduce((total, deal) => total + deal.value, 0)
  const closed = won.length + lost.length
  const quarters = quarterlyRevenue(deals, quarterOf(today, settings.fiscalStart), 8)
  const people = contacts.filter((contact) => contact.accountId === account.id)
  const visible = all ? events : events.slice(0, FIRST_EVENTS)

  const columns: Column<Deal>[] = [
    {
      key: 'deal',
      header: words.deals.deal,
      width: 'fill',
      cell: (deal) => (
        <Link href={paths.deal(deal.id)} variant="standalone">
          {deal.name}
        </Link>
      ),
    },
    { key: 'stage', header: words.deals.stage, cell: (deal) => <StageBadge stage={deal.stage} /> },
    {
      key: 'owner',
      header: words.deals.owner,
      hideOrder: 1,
      cell: (deal) => person(deal.ownerId)?.name ?? '',
    },
    {
      key: 'close',
      header: words.deals.close,
      hideOrder: 2,
      cell: (deal) => FORMAT.day(deal.close),
    },
    {
      key: 'value',
      header: words.deals.value,
      numeric: true,
      cell: (deal) => FORMAT.money(deal.value),
    },
  ]

  return (
    <DetailPage
      title={account.name}
      backLabel={words.back}
      onBack={() => navigate(paths.accounts)}
      meta={
        <>
          <Badge>{REGION_LABEL[account.region]}</Badge>
          <Text size="sm" tone="secondary">
            {words.meta(account.industry, account.city)}
          </Text>
          <Owner person={person(account.ownerId)} />
        </>
      }
      actions={
        <Button
          icon="add"
          label={words.newDeal}
          onClick={() => actions.edit(null, { accountId: account.id, name: `${account.name}: ` })}
        />
      }
      aside={
        <Stack gap={5}>
          <Card title={words.facts.title}>
            <DescriptionList
              items={[
                { term: words.facts.owner, detail: person(account.ownerId)?.name ?? '' },
                { term: words.facts.region, detail: REGION_LABEL[account.region] },
                { term: words.facts.industry, detail: account.industry },
                { term: words.facts.city, detail: account.city },
                { term: words.facts.employees, detail: FORMAT.count(account.employees) },
                { term: words.facts.since, detail: FORMAT.day(account.since) },
              ]}
            />
          </Card>
          <Card title={words.contacts.title}>
            <List label={words.contacts.label}>
              {people.map((contact) => (
                <List.Item
                  key={contact.id}
                  title={contact.name}
                  description={contact.title}
                  leading={<Avatar name={contact.name} size="sm" />}
                />
              ))}
            </List>
          </Card>
        </Stack>
      }
    >
      <Stack gap={5}>
        <Grid columns={3} gap={5}>
          <Card>
            <Stat
              label={words.stats.won}
              value={FORMAT.short(sum(won))}
              description={words.stats.deals(won.length, lost.length)}
              loading={loading}
            />
          </Card>
          <Card>
            <Stat
              label={words.stats.pipeline}
              value={FORMAT.short(sum(open))}
              description={words.stats.open(open.length)}
              loading={loading}
            />
          </Card>
          <Card>
            <Stat
              label={words.stats.winRate}
              value={FORMAT.percent(closed === 0 ? null : won.length / closed)}
              description={words.stats.deals(won.length, lost.length)}
              loading={loading}
            />
          </Card>
        </Grid>
        <Card title={words.revenue.title}>
          <BarChart
            label={words.revenue.label}
            size="sm"
            loading={loading}
            data={
              won.length === 0
                ? []
                : quarters.map((entry) => {
                    const named = quarterName(
                      { start: entry.start, end: entry.start },
                      settings.fiscalStart,
                    )
                    return {
                      quarter: COMMON.quarter(
                        named.quarter,
                        named.year,
                        settings.fiscalStart !== 0,
                      ),
                      revenue: entry.revenue,
                    }
                  })
            }
            x={{ key: 'quarter', label: words.revenue.x }}
            y={{ label: words.revenue.measure, format: MONEY_FORMAT }}
            series={[{ key: 'revenue', label: words.revenue.series }]}
          />
        </Card>
        <Card title={words.deals.title}>
          <DataTable
            label={words.deals.label}
            columns={columns}
            data={deals}
            getRowId={(deal) => deal.id}
            loading={loading}
            emptyState={{
              icon: 'document',
              title: words.deals.empty.title,
              description: words.deals.empty.body,
            }}
          />
        </Card>
        <Card title={words.history.title}>
          {events.length === 0 ? (
            <Text tone="secondary">{words.history.none}</Text>
          ) : (
            <Stack gap={3}>
              <Timeline label={words.history.label(account.name)} events={visible} />
              {events.length > visible.length ? (
                <Inline>
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    label={words.history.older(events.length - visible.length)}
                    onClick={() => setAll(true)}
                  />
                </Inline>
              ) : null}
            </Stack>
          )}
        </Card>
      </Stack>
    </DetailPage>
  )
}
