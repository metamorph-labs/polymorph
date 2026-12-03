import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Code,
  ConfirmDialog,
  FilterBar,
  Link,
  ListPage,
  Menu,
  SearchInput,
  Select,
  Switch,
  Table,
  toast,
  Tooltip,
} from '@polymorph/react-ui'

import type { AlertRule } from '../data/types'
import { span } from '../format'
import { METRIC_UNIT, readRule, type RuleState } from '../logic/alerts'
import { HOUR } from '../data/seed'
import { navigate, paths } from '../router'
import { useApp, useLive, useRefresh } from '../state/store'
import {
  ALERTS,
  COMPARISON_LABEL,
  conditionText,
  ENV_LABEL,
  METRIC_LABEL,
  RULE_SEVERITY,
  RULE_STATE,
  WORDS,
} from '../words'
import { RULE_TONE } from './parts'

const STATES: readonly RuleState[] = ['firing', 'pending', 'ok', 'muted', 'off']

/** A value of a rule's metric with its unit, as the table and the form's preview write it. */
export function metricText(metric: AlertRule['metric'], value: number): string {
  const digits = metric === 'errorRate' ? 2 : 0
  const unit = METRIC_UNIT[metric]
  return `${value.toFixed(digits)}${unit === '%' ? '%' : ` ${unit}`}`
}

export const ruleCondition = (
  rule: Pick<AlertRule, 'metric' | 'comparison' | 'threshold' | 'forSeconds'>,
) =>
  conditionText(
    METRIC_LABEL[rule.metric],
    COMPARISON_LABEL[rule.comparison],
    metricText(rule.metric, rule.threshold),
    span(rule.forSeconds * 1000),
  )

/** The alert rules of the environment the frame names, each read against the metrics now. */
export function AlertsPage() {
  const { state, dispatch, clock, service } = useApp()
  const { now, effects } = useLive()
  const { refreshing, refresh } = useRefresh()
  const [query, setQuery] = useState('')
  const [only, setOnly] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const env = state.env
  const beat = Math.floor(now / 5000) * 5000
  const words = ALERTS

  const all = useMemo(
    () =>
      state.rules
        .filter((rule) => rule.env === env)
        .flatMap((rule) => {
          const watched = service(rule.serviceId)
          return watched === undefined
            ? []
            : [{ rule, watched, reading: readRule(rule, watched, beat, effects) }]
        }),
    [state.rules, env, service, beat, effects],
  )
  const text = query.trim().toLowerCase()
  const rows = all.filter(
    ({ rule, watched, reading }) =>
      (only === null || reading.state === only) &&
      (text === '' ||
        rule.name.toLowerCase().includes(text) ||
        watched.name.toLowerCase().includes(text)),
  )
  const firing = all.filter(({ reading }) => reading.state === 'firing').length
  const filtered = query !== '' || only !== null
  const clear = () => {
    setQuery('')
    setOnly(null)
  }
  const deleting = state.rules.find((rule) => rule.id === deletingId)

  const remove = (rule: AlertRule) => {
    const index = state.rules.findIndex((held) => held.id === rule.id)
    dispatch({ type: 'deleteRule', id: rule.id, at: clock.now() })
    toast.success(words.deleted(rule.name), {
      action: {
        label: WORDS.common.undo,
        onClick: () => {
          dispatch({ type: 'restoreRule', rule, index, at: clock.now() })
          toast.info(words.restored(rule.name))
        },
      },
    })
  }

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description(all.length, firing, ENV_LABEL[env])}
        onRefresh={refresh}
        refreshing={refreshing}
        refreshLabel={WORDS.common.refresh}
        actions={
          <Link href={paths.newRule} variant="button" buttonVariant="solid">
            {words.create}
          </Link>
        }
        filters={
          <FilterBar
            search={
              <SearchInput
                size="sm"
                aria-label={words.search}
                placeholder={words.searchPlaceholder}
                value={query}
                onChange={setQuery}
              />
            }
            isFiltered={filtered}
            onClear={clear}
            resultCount={{ shown: rows.length, total: all.length }}
            messages={{
              clear: words.clear,
              resultCount: ({ shown, total }) => words.results(shown, total ?? shown),
            }}
          >
            <Select
              size="sm"
              aria-label={words.state}
              emptyOption={words.anyState}
              options={STATES.map((value) => ({ value, label: RULE_STATE[value] }))}
              value={only}
              onChange={setOnly}
            />
          </FilterBar>
        }
        empty={rows.length === 0}
        emptyState={
          all.length === 0
            ? {
                icon: 'notification',
                title: words.noneTitle,
                description: words.noneBody,
                action: (
                  <Link href={paths.newRule} variant="button">
                    {words.create}
                  </Link>
                ),
              }
            : {
                icon: 'notification',
                title: words.emptyTitle,
                description: words.emptyBody,
                action: <Button variant="soft" label={words.clear} onClick={clear} />,
              }
        }
      >
        <Table label={words.title} caption={words.title}>
          <Table.Head>
            <Table.Row>
              <Table.Header>{words.columns.rule}</Table.Header>
              <Table.Header>{words.columns.service}</Table.Header>
              <Table.Header>{words.columns.condition}</Table.Header>
              <Table.Header numeric>{words.columns.now}</Table.Header>
              <Table.Header>{words.columns.state}</Table.Header>
              <Table.Header>{words.columns.severity}</Table.Header>
              <Table.Header>{words.columns.on}</Table.Header>
              <Table.Header>{words.columns.actions}</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {rows.map(({ rule, watched, reading }) => {
              const muted = rule.mutedUntil !== null && rule.mutedUntil > now
              return (
                <Table.Row key={rule.id}>
                  <Table.Cell>
                    <Link href={paths.rule(rule.id)}>{rule.name}</Link>
                  </Table.Cell>
                  <Table.Cell>
                    <Link href={paths.service(watched.id)}>{watched.name}</Link>
                  </Table.Cell>
                  <Table.Cell>
                    <Code>{ruleCondition(rule)}</Code>
                  </Table.Cell>
                  <Table.Cell numeric>{metricText(rule.metric, reading.value)}</Table.Cell>
                  <Table.Cell>
                    <Badge tone={RULE_TONE[reading.state]}>{RULE_STATE[reading.state]}</Badge>
                  </Table.Cell>
                  <Table.Cell>{RULE_SEVERITY[rule.severity]}</Table.Cell>
                  <Table.Cell>
                    <Tooltip content={words.onTip}>
                      <Switch
                        aria-label={words.onLabel(rule.name)}
                        checked={rule.enabled}
                        onCheckedChange={(on) =>
                          dispatch({ type: 'toggleRule', id: rule.id, on, at: clock.now() })
                        }
                      />
                    </Tooltip>
                  </Table.Cell>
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
                          label={words.menu(rule.name)}
                        />
                      }
                      items={[
                        {
                          label: words.edit,
                          icon: 'edit',
                          onSelect: () => navigate(paths.rule(rule.id)),
                        },
                        {
                          label: words.duplicate,
                          icon: 'copy',
                          onSelect: () => navigate(`${paths.newRule}?from=${rule.id}`),
                        },
                        {
                          label: muted ? words.unmute : words.mute,
                          icon: 'time',
                          onSelect: () => {
                            dispatch({
                              type: 'muteRule',
                              id: rule.id,
                              until: muted ? null : clock.now() + HOUR,
                              at: clock.now(),
                            })
                            toast.info(muted ? words.unmuted(rule.name) : words.muted(rule.name))
                          },
                        },
                        { kind: 'separator' },
                        {
                          label: words.delete,
                          icon: 'delete',
                          tone: 'danger',
                          onSelect: () => setDeletingId(rule.id),
                        },
                      ]}
                    />
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      </ListPage>
      <ConfirmDialog
        open={deleting !== undefined}
        onOpenChange={(on) => {
          if (!on) setDeletingId(null)
        }}
        tone="danger"
        title={words.deleteTitle(deleting?.name ?? '')}
        description={words.deleteBody}
        confirmLabel={words.deleteConfirm}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          if (deleting !== undefined) remove(deleting)
          setDeletingId(null)
        }}
      />
    </>
  )
}
