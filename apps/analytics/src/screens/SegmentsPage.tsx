import { useState } from 'react'

import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  HoverCard,
  Link,
  ListPage,
  Menu,
  Meter,
  Skeleton,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { segmentAccounts, type Segment } from '../logic/query'
import { blank } from '../logic/reports'
import { useDrill, useUndo } from '../parts/actions'
import { ruleText } from '../parts/rules'
import { navigate, paths } from '../router'
import { useApp, useFirstLoad } from '../state/store'
import { DETAILS, SEGMENTS_WORDS } from '../words'

/** Every segment, how many accounts each holds, and what can be done with it. */
export function SegmentsPage() {
  const { state, dispatch, data, context, format } = useApp()
  const loading = useFirstLoad('segments')
  const drill = useDrill()
  const undo = useUndo()
  const words = SEGMENTS_WORDS
  const [deleting, setDeleting] = useState<Segment | null>(null)
  const total = data.accounts.length

  const usedBy = (segment: Segment) =>
    state.reports.filter(
      (report) =>
        report.def.segmentId === segment.id ||
        (report.def.kind === 'profile' &&
          report.def.by === 'segment' &&
          report.def.groups.includes(segment.id)),
    ).length
  const sizeOf = (segment: Segment) => segmentAccounts(context, segment.id)?.size ?? 0

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description}
        actions={
          <Link href={paths.newSegment} variant="button">
            {words.new}
          </Link>
        }
        empty={!loading && state.segments.length === 0}
        emptyState={{
          icon: 'filter',
          title: words.empty.title,
          description: words.empty.body,
          action: (
            <Link href={paths.newSegment} variant="button" buttonVariant="soft">
              {words.new}
            </Link>
          ),
        }}
      >
        {loading ? (
          <Stack gap={3}>
            <Skeleton textStep="md" width="half" label={words.loading} />
            <Skeleton textStep="sm" width="full" />
            <Skeleton textStep="sm" width="twoThirds" />
          </Stack>
        ) : (
          <DataTable
            label={words.table}
            data={state.segments}
            getRowId={(segment) => segment.id}
            getRowName={(segment) => segment.name}
            emptyState={{ icon: 'filter', title: words.empty.title, description: words.empty.body }}
            columns={[
              {
                key: 'name',
                header: words.columns.name,
                width: 'fill',
                cell: (segment) => {
                  const reports = usedBy(segment)
                  return (
                    <Stack gap={1}>
                      <Link href={paths.segment(segment.id)} variant="standalone">
                        {segment.name}
                      </Link>
                      <Text size="sm" tone="secondary">
                        {segment.description}
                      </Text>
                      {reports === 0 ? null : (
                        <Text size="sm" tone="secondary">
                          {words.usedBy(reports)}
                        </Text>
                      )}
                    </Stack>
                  )
                },
              },
              {
                key: 'rules',
                header: words.columns.rules,
                hideOrder: 2,
                cell: (segment) => (
                  <HoverCard
                    content={
                      <Stack gap={1}>
                        {segment.rules.map((rule) => (
                          <Text key={`${rule.field}-${rule.op}-${rule.value}`} size="sm">
                            {ruleText(rule)}
                          </Text>
                        ))}
                      </Stack>
                    }
                  >
                    <Link href={paths.segment(segment.id)}>
                      {words.rules(segment.rules.length, segment.match)}
                    </Link>
                  </HoverCard>
                ),
              },
              {
                key: 'accounts',
                header: words.columns.accounts,
                numeric: true,
                hideOrder: 3,
                cell: (segment) => format.value(sizeOf(segment), 'count'),
              },
              {
                key: 'share',
                header: words.columns.share,
                width: 'sm',
                hideOrder: 1,
                cell: (segment) => {
                  const size = sizeOf(segment)
                  return size === 0 ? (
                    <Badge tone="warning">{words.nobody}</Badge>
                  ) : (
                    <Meter
                      label={words.share(segment.name)}
                      value={size}
                      max={total}
                      valueText={words.shareText(format.percent(size / total), size)}
                    />
                  )
                },
              },
              {
                key: 'actions',
                header: words.columns.actions,
                cell: (segment) => (
                  <Menu
                    align="end"
                    trigger={
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon="overflow"
                        label={words.actionsFor(segment.name)}
                      />
                    }
                    items={[
                      {
                        label: words.edit,
                        icon: 'edit',
                        onSelect: () => navigate(paths.segment(segment.id)),
                      },
                      {
                        label: words.accounts,
                        icon: 'team',
                        onSelect: () =>
                          drill({
                            label: segment.name,
                            accounts: [...(segmentAccounts(context, segment.id) ?? [])],
                          }),
                      },
                      {
                        label: words.trend,
                        icon: 'add',
                        onSelect: () => {
                          dispatch({
                            type: 'draft',
                            key: 'new:trend',
                            def: { ...blank('trend', data.lastDay), segmentId: segment.id },
                          })
                          navigate(paths.newReport('trend'))
                        },
                      },
                      { kind: 'separator' },
                      {
                        label: words.delete,
                        icon: 'delete',
                        tone: 'danger',
                        onSelect: () => setDeleting(segment),
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
        )}
      </ListPage>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        tone="danger"
        title={words.deleteTitle(deleting?.name ?? '')}
        description={words.deleteBody(deleting === null ? 0 : usedBy(deleting))}
        confirmLabel={words.deleteConfirm}
        cancelLabel={DETAILS.cancel}
        onConfirm={() => {
          if (deleting !== null) {
            dispatch({ type: 'deleteSegment', id: deleting.id })
            undo(words.deleted(deleting.name), { segments: state.segments })
          }
          setDeleting(null)
        }}
      />
    </>
  )
}
