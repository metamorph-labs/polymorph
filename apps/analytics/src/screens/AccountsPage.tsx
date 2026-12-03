import { useMemo, useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  Card,
  DescriptionList,
  EmptyState,
  FilterBar,
  Heading,
  Inline,
  Link,
  List,
  MasterDetailPage,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  Sparkline,
  Stack,
  Text,
  Timeline,
  type TimelineEvent,
} from '@polymorph/react-ui'

import { CHANNELS, COUNTRIES, DEVICES, FEATURES, PLANS } from '../data/catalog'
import type { Account } from '../data/types'
import { momentsOf, usesOf, weeklyUses, type Moment } from '../logic/account'
import { segmentAccounts } from '../logic/query'
import { dayOfMinute } from '../logic/time'
import { navigate, paths } from '../router'
import { useApp, useFirstLoad } from '../state/store'
import { ACCOUNTS } from '../words'

const PAGE_SIZE = 12
const FIRST_MOMENTS = 8
const SORTS = ['mrr', 'newest', 'name'] as const
type Sort = (typeof SORTS)[number]

const planOf = (index: number) => PLANS[index]?.label ?? ''

export interface AccountsPageProps {
  /** The account the address names, or `null` for the list alone. */
  accountId: string | null
}

/**
 * The accounts behind the numbers. The list is every account, or the ones behind a mark someone
 * chose on a chart, and one account opens beside it with what it has done.
 */
export function AccountsPage({ accountId }: AccountsPageProps) {
  const { state, dispatch, data, context, format } = useApp()
  const loading = useFirstLoad('accounts')
  const words = ACCOUNTS
  const [query, setQuery] = useState('')
  const [segmentId, setSegmentId] = useState<string | null>(null)
  const [plan, setPlan] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('mrr')
  const [page, setPage] = useState(1)
  const { drill } = state

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase()
    const behind = drill === null ? null : new Set(drill.accounts)
    const segment = segmentAccounts(context, segmentId)
    const planIndex = plan === null ? -1 : PLANS.findIndex((candidate) => candidate.key === plan)
    const rows = data.accounts.filter((account) => {
      if (behind !== null && !behind.has(account.index)) return false
      if (segment !== null && !segment.has(account.index)) return false
      if (planIndex >= 0 && account.plan !== planIndex) return false
      return text === '' || account.name.toLowerCase().includes(text) || account.id.includes(text)
    })
    return rows.sort((one, other) => {
      if (sort === 'name') return one.name.localeCompare(other.name)
      if (sort === 'newest') return other.signupMinute - one.signupMinute
      return other.mrr - one.mrr || one.name.localeCompare(other.name)
    })
  }, [data, context, drill, query, segmentId, plan, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const at = Math.min(page, pageCount)
  const shown = filtered.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE)
  const isFiltered = query !== '' || segmentId !== null || plan !== null
  const clear = () => {
    setQuery('')
    setSegmentId(null)
    setPlan(null)
    setPage(1)
  }
  const narrow =
    <Value,>(set: (value: Value) => void) =>
    (value: Value) => {
      set(value)
      setPage(1)
    }

  const account =
    accountId === null ? undefined : data.accounts.find((candidate) => candidate.id === accountId)

  const list = (
    <Stack gap={3}>
      {drill === null ? null : (
        <Alert
          tone="info"
          title={words.drillTitle(drill.accounts.length)}
          action={
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={words.drillClear}
              onClick={() => {
                dispatch({ type: 'drill', drill: null })
                setPage(1)
              }}
            />
          }
        >
          {words.drillBody(drill.label)}
        </Alert>
      )}
      <FilterBar
        fold="always"
        isFiltered={isFiltered}
        onClear={clear}
        resultCount={{ shown: filtered.length, total: data.accounts.length }}
        messages={{
          clear: words.clear,
          filters: words.filters,
          resultCount: ({ shown: some, total }) => words.results(some, total ?? some),
        }}
        search={
          <SearchInput
            size="sm"
            aria-label={words.search}
            placeholder={words.searchPlaceholder}
            value={query}
            onChange={narrow(setQuery)}
          />
        }
      >
        <Select
          size="sm"
          aria-label={words.segment}
          options={state.segments.map((segment) => ({ value: segment.id, label: segment.name }))}
          emptyOption={words.everyone}
          value={segmentId}
          onChange={narrow(setSegmentId)}
        />
        <Select
          size="sm"
          aria-label={words.plan}
          options={PLANS.map((option) => ({ value: option.key, label: option.label }))}
          emptyOption={words.anyPlan}
          value={plan}
          onChange={narrow(setPlan)}
        />
        <Select
          size="sm"
          aria-label={words.sort}
          options={SORTS.map((option) => ({ value: option, label: words.sorts[option] }))}
          value={sort}
          onChange={(value) => {
            if (value !== null) narrow(setSort)(value as Sort)
          }}
        />
      </FilterBar>
      {loading ? (
        <Stack gap={2}>
          <Skeleton shape="rect" size={10} width="full" label={words.loading} />
          <Skeleton shape="rect" size={10} width="full" />
          <Skeleton shape="rect" size={10} width="full" />
        </Stack>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="search"
          title={words.none.title}
          description={words.none.body}
          action={
            isFiltered ? (
              <Button variant="outline" tone="neutral" label={words.clear} onClick={clear} />
            ) : undefined
          }
        />
      ) : (
        <>
          <List label={words.list}>
            {shown.map((row) => (
              <List.Item
                key={row.id}
                title={row.name}
                description={words.row(planOf(row.plan), COUNTRIES[row.country]?.label ?? '')}
                meta={
                  row.mrr === 0 ? undefined : format.value((row.mrr / 100) * format.rate, 'money')
                }
                href={paths.account(row.id)}
                current={row.id === accountId}
              />
            ))}
          </List>
          {pageCount > 1 ? (
            <Pagination
              label={words.pages}
              page={at}
              pageCount={pageCount}
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}
    </Stack>
  )

  return (
    <MasterDetailPage
      title={words.title}
      description={words.description(data.accounts.length)}
      list={list}
      listLabel={words.list}
      detail={
        accountId === null ? undefined : account === undefined ? (
          <EmptyState
            icon="warning"
            title={words.missing.title}
            description={words.missing.body(accountId)}
            action={
              <Link href={paths.accounts} variant="button" buttonVariant="soft">
                {words.missing.action}
              </Link>
            }
          />
        ) : (
          <AccountDetail key={account.id} account={account} />
        )
      }
      emptyState={{ icon: 'team', title: words.pick.title, description: words.pick.body }}
      backLabel={words.back}
      onBack={() => navigate(paths.accounts)}
    />
  )
}

/** One account: who it is, how much it uses the product and what it has done. */
function AccountDetail({ account }: { account: Account }) {
  const { data, context, format } = useApp()
  const words = ACCOUNTS.detail
  const offset = context.workspace.zoneOffset
  const [all, setAll] = useState(false)
  const moments = useMemo(() => momentsOf(data, account, offset), [data, account, offset])
  const weekly = useMemo(() => weeklyUses(data, account, 26), [data, account])
  const uses = useMemo(() => usesOf(data, account), [data, account])
  const money = (cents: number) => format.value((cents / 100) * format.rate, 'money')
  const used = moments
    .filter((moment) => moment.kind === 'firstUse')
    .map((moment) => FEATURES[moment.feature]?.label ?? '')
    .reverse()

  const eventOf = (moment: Moment): TimelineEvent => {
    const time = format.day(moment.day)
    const said = ACCOUNTS.events
    switch (moment.kind) {
      case 'signup':
        return { title: said.signup(planOf(moment.plan)), time, icon: 'user' }
      case 'activate':
        return { title: said.activate, time, icon: 'confirm', tone: 'success' }
      case 'firstUse':
        return { title: said.firstUse(FEATURES[moment.feature]?.label ?? ''), time, icon: 'tool' }
      case 'upgrade':
        return {
          title: said.upgrade(planOf(moment.fromPlan), planOf(moment.plan)),
          detail: said.revenue(money(moment.mrr)),
          time,
          icon: 'up',
          tone: 'success',
        }
      case 'downgrade':
        return {
          title: said.downgrade(planOf(moment.fromPlan), planOf(moment.plan)),
          detail: said.revenue(money(moment.mrr)),
          time,
          icon: 'down',
          tone: 'warning',
        }
      case 'churn':
        return { title: said.churn(planOf(moment.fromPlan)), time, icon: 'close', tone: 'danger' }
    }
  }
  const visible = all ? moments : moments.slice(0, FIRST_MOMENTS)

  return (
    <Stack gap={5}>
      <Stack gap={2}>
        <Heading level={2}>{account.name}</Heading>
        <Inline gap={2} align="center" wrap>
          <Badge>{planOf(account.plan)}</Badge>
          {account.churned ? (
            <Badge tone="danger">{words.cancelled}</Badge>
          ) : account.activatedMinute === null ? (
            <Badge tone="warning">{words.notActivated}</Badge>
          ) : (
            <Badge tone="success">{words.active}</Badge>
          )}
        </Inline>
      </Stack>
      <DescriptionList
        orientation="horizontal"
        items={[
          { term: words.id, detail: account.id },
          { term: words.mrr, detail: money(account.mrr) },
          { term: words.seats, detail: format.value(account.seats, 'count') },
          { term: words.country, detail: COUNTRIES[account.country]?.label ?? '' },
          { term: words.channel, detail: CHANNELS[account.channel]?.label ?? '' },
          { term: words.device, detail: DEVICES[account.device]?.label ?? '' },
          { term: words.signedUp, detail: format.day(dayOfMinute(account.signupMinute, offset)) },
          {
            term: words.activated,
            detail:
              account.activatedMinute === null
                ? words.never
                : format.day(dayOfMinute(account.activatedMinute, offset)),
          },
          {
            term: words.features,
            detail:
              used.length === 0 ? (
                words.noFeatures
              ) : (
                <Inline gap={1} wrap>
                  {used.map((feature) => (
                    <Badge key={feature} variant="outline">
                      {feature}
                    </Badge>
                  ))}
                </Inline>
              ),
          },
        ]}
      />
      <Card title={words.uses}>
        <Stack gap={2}>
          <Sparkline data={weekly} label={words.usesSpark} size="md" />
          <Text size="sm" tone="secondary">
            {`${words.usesSpark}. ${words.usesTotal(uses)}.`}
          </Text>
        </Stack>
      </Card>
      <Stack gap={3}>
        <Heading level={3}>{words.timeline}</Heading>
        <Timeline label={words.timelineLabel(account.name)} events={visible.map(eventOf)} />
        {moments.length > visible.length ? (
          <Inline>
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={words.older(moments.length - visible.length)}
              onClick={() => setAll(true)}
            />
          </Inline>
        ) : null}
      </Stack>
    </Stack>
  )
}
