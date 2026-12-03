import { useMemo, useState } from 'react'

import {
  Accordion,
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CodeBlock,
  Collapsible,
  ConfirmDialog,
  DescriptionList,
  DetailPage,
  EmptyState,
  Grid,
  Inline,
  InlineEdit,
  Kbd,
  Link,
  Menu,
  PageHeader,
  RelativeTime,
  Stack,
  Stat,
  Text,
  Timeline,
  toast,
  type MenuEntry,
} from '@polymorph/react-ui'

import { PEOPLE } from '../data/catalog'
import { blank, describe, fault, run, type ReportDef, type ReportKind } from '../logic/reports'
import { dayOfIso, isoOfDay } from '../logic/time'
import { useDrill, useUndo } from '../parts/actions'
import { AnnotationDialog } from '../parts/AnnotationDialog'
import { KIND_ICON } from '../parts/kinds'
import { ReportChart } from '../parts/ReportChart'
import { ReportDetailsDialog } from '../parts/ReportDetailsDialog'
import { navigate, paths } from '../router'
import { folderPath, type ReportDetails } from '../state/state'
import { useApp, useFirstLoad, useRefresh } from '../state/store'
import { ANNOTATION_KIND, DETAILS, KIND_HELP, KIND_LABEL, LIBRARY, REPORT } from '../words'
import { Controls } from './report/Controls'
import { Filters } from './report/Filters'
import { ResultTable } from './report/ResultTable'

export interface ReportPageProps {
  /** The saved report to open, or `null` for a new one. */
  reportId: string | null
  /** The kind of a new report. */
  kind: ReportKind | null
}

const nameOf = (personId: string) =>
  PEOPLE.find((person) => person.id === personId)?.name ?? personId

/**
 * One report: its definition, and under it the chart and the same numbers as a table. A change to
 * the definition is kept as a draft and runs at once. Saving makes the draft the report.
 */
export function ReportPage({ reportId, kind }: ReportPageProps) {
  const { state, dispatch, clock, data, context, format, nextId } = useApp()
  const loading = useFirstLoad('report')
  const { refreshing, refresh } = useRefresh()
  const drill = useDrill()
  const undo = useUndo()
  const [dialog, setDialog] = useState<'save' | 'copy' | 'details' | 'delete' | 'annotate' | null>(
    null,
  )
  const [renameError, setRenameError] = useState<string | undefined>(undefined)
  // The page holds the name field open, so a refused name stays in it with the reason under it.
  const [renaming, setRenaming] = useState(false)

  const saved = reportId === null ? undefined : state.reports.find((r) => r.id === reportId)
  const key = reportId ?? `new:${kind ?? 'trend'}`
  const draft = state.drafts[key]
  const def = useMemo<ReportDef>(
    () => draft ?? saved?.def ?? blank(kind ?? 'trend', data.lastDay),
    [draft, saved, kind, data.lastDay],
  )
  const problem = fault(def)
  const result = useMemo(
    () => (problem === null ? run(def, context) : null),
    [problem, def, context],
  )

  if (reportId !== null && saved === undefined) {
    return (
      <Stack gap={6}>
        <PageHeader
          title={REPORT.missing.title}
          backLabel={REPORT.back}
          onBack={() => navigate(paths.reports)}
        />
        <EmptyState
          icon="document"
          title={REPORT.missing.title}
          description={REPORT.missing.body}
          action={
            <Link href={paths.reports} variant="button" buttonVariant="soft">
              {REPORT.missing.action}
            </Link>
          }
        />
      </Stack>
    )
  }

  const set = (next: ReportDef) => dispatch({ type: 'draft', key, def: next })
  const dirty = draft !== undefined
  const title = saved?.name ?? REPORT.newTitle(KIND_LABEL[def.kind])
  const pinned = saved !== undefined && state.pins.some((pin) => pin.reportId === saved.id)
  const busy = loading || refreshing

  const create = (details: ReportDetails) => {
    const id = nextId('r')
    dispatch({ type: 'createReport', id, details, def, from: key, at: clock.now() })
    setDialog(null)
    toast.success(REPORT.saved(details.name))
    navigate(paths.report(id), { replace: saved === undefined })
  }
  const rename = (name: string) => {
    if (saved === undefined) return
    const trimmed = name.trim()
    const taken = state.reports.some(
      (other) => other.id !== saved.id && other.name.toLowerCase() === trimmed.toLowerCase(),
    )
    if (trimmed === '' || taken) {
      setRenameError(trimmed === '' ? REPORT.renameError : REPORT.renameTaken)
      return
    }
    setRenameError(undefined)
    setRenaming(false)
    if (trimmed !== saved.name)
      dispatch({
        type: 'describeReport',
        id: saved.id,
        details: { name: trimmed },
        at: clock.now(),
      })
  }
  const remove = () => {
    if (saved === undefined) return
    dispatch({ type: 'deleteReports', ids: [saved.id] })
    undo(REPORT.deleted(saved.name), {
      reports: state.reports,
      pins: state.pins,
      drafts: state.drafts,
    })
    navigate(paths.reports)
  }
  const togglePin = () => {
    if (saved === undefined) return
    dispatch({ type: pinned ? 'unpin' : 'pin', reportId: saved.id })
    toast.success(pinned ? REPORT.unpinned : REPORT.pinned)
  }

  const more: MenuEntry[] =
    saved === undefined
      ? []
      : [
          { label: REPORT.saveCopy, icon: 'duplicate', onSelect: () => setDialog('copy') },
          { label: REPORT.details, icon: 'edit', onSelect: () => setDialog('details') },
          { kind: 'separator' },
          {
            label: REPORT.delete,
            icon: 'delete',
            tone: 'danger',
            onSelect: () => setDialog('delete'),
          },
        ]

  const inRange =
    result === null
      ? []
      : state.annotations
          .filter((annotation) => {
            const day = dayOfIso(annotation.date)
            return day !== null && day >= result.range.start && day <= result.range.end
          })
          .sort((one, other) => (one.date < other.date ? 1 : -1))

  const about =
    saved === undefined ? (
      <Card title={REPORT.about.title}>
        <Stack gap={3}>
          <Text tone="secondary">{KIND_HELP[def.kind]}</Text>
          <Text size="sm" tone="secondary">
            {REPORT.about.notSavedBody}
          </Text>
        </Stack>
      </Card>
    ) : (
      <Card title={REPORT.about.title}>
        <Stack gap={4}>
          {saved.description === '' ? null : <Text>{saved.description}</Text>}
          <DescriptionList
            items={[
              {
                term: REPORT.about.folder,
                detail:
                  saved.folderId === null
                    ? REPORT.about.noFolder
                    : folderPath(state.folders, saved.folderId),
              },
              {
                term: REPORT.about.tags,
                detail:
                  saved.tags.length === 0 ? (
                    REPORT.about.noTags
                  ) : (
                    <Inline gap={1} wrap>
                      {saved.tags.map((tag) => (
                        <Badge key={tag} variant="outline">
                          {tag}
                        </Badge>
                      ))}
                    </Inline>
                  ),
              },
              {
                term: REPORT.about.owner,
                detail: (
                  <Inline gap={2} align="center">
                    <Avatar name={nameOf(saved.ownerId)} size="sm" />
                    <Text size="sm">{nameOf(saved.ownerId)}</Text>
                  </Inline>
                ),
              },
              {
                term: REPORT.about.changed,
                detail: <RelativeTime value={new Date(saved.updatedAt).toISOString()} />,
              },
              ...(result === null
                ? []
                : [
                    {
                      term: REPORT.about.covers,
                      detail: format.range(result.range.start, result.range.end),
                    },
                  ]),
            ]}
          />
        </Stack>
      </Card>
    )

  const aside = (
    <Stack gap={4}>
      {about}
      <Accordion
        type="multiple"
        defaultValue={['definition']}
        items={[
          {
            value: 'definition',
            label: REPORT.reading.definition,
            content: (
              <CodeBlock
                label={REPORT.reading.definitionLabel}
                copyable
                copyLabel={REPORT.reading.copy}
                copiedLabel={REPORT.reading.copied}
              >
                {describe(def, context)}
              </CodeBlock>
            ),
          },
          {
            value: 'method',
            label: REPORT.reading.method,
            content: <Text size="sm">{REPORT.method[def.kind]}</Text>,
          },
          {
            value: 'annotations',
            label: REPORT.reading.annotations,
            content:
              inRange.length === 0 ? (
                <Text size="sm" tone="secondary">
                  {REPORT.reading.noAnnotations}
                </Text>
              ) : (
                <Timeline
                  label={REPORT.reading.annotations}
                  events={inRange.map((annotation) => ({
                    title: annotation.label,
                    time: format.day(dayOfIso(annotation.date) ?? 0),
                    detail: ANNOTATION_KIND[annotation.kind],
                  }))}
                />
              ),
          },
        ]}
      />
    </Stack>
  )

  const brushes =
    result !== null && !result.empty && (result.view.type === 'line' || result.view.type === 'area')
  const drills = result !== null && !result.empty && result.view.type !== 'radar'

  return (
    <>
      <DetailPage
        title={title}
        backLabel={REPORT.back}
        onBack={() => navigate(paths.reports)}
        {...(saved === undefined
          ? {}
          : {
              titleEdit: (
                <InlineEdit
                  value={saved.name}
                  onCommit={rename}
                  editing={renaming}
                  onEditingChange={(next) => {
                    setRenaming(next)
                    setRenameError(undefined)
                  }}
                  label={REPORT.rename}
                  error={renameError}
                  required
                  maxLength={80}
                />
              ),
            })}
        meta={
          <Inline gap={2} align="center" wrap>
            <Badge icon={KIND_ICON[def.kind]}>{KIND_LABEL[def.kind]}</Badge>
            {saved === undefined ? (
              <Badge tone="warning">{REPORT.notSaved}</Badge>
            ) : dirty ? (
              <Badge tone="warning">{REPORT.unsaved}</Badge>
            ) : null}
            {pinned ? <Badge icon="pinned">{LIBRARY.pinned}</Badge> : null}
          </Inline>
        }
        actions={
          <>
            {saved !== undefined && dirty ? (
              <Button
                variant="ghost"
                tone="neutral"
                label={REPORT.discard}
                onClick={() => {
                  dispatch({ type: 'draft', key, def: null })
                  toast({ title: REPORT.discarded })
                }}
              />
            ) : null}
            {saved === undefined ? (
              <Button
                icon="confirm"
                label={REPORT.save}
                disabled={problem !== null}
                onClick={() => setDialog('save')}
              />
            ) : (
              <>
                <Button
                  variant="outline"
                  tone="neutral"
                  icon="pinned"
                  label={pinned ? REPORT.unpin : REPORT.pin}
                  pressed={pinned}
                  onClick={togglePin}
                />
                <Button
                  icon="confirm"
                  label={REPORT.saveChanges}
                  disabled={!dirty || problem !== null}
                  onClick={() => {
                    dispatch({ type: 'updateReport', id: saved.id, def, at: clock.now() })
                    toast.success(REPORT.changesSaved)
                  }}
                />
                <Menu
                  align="end"
                  trigger={
                    <Button
                      variant="ghost"
                      tone="neutral"
                      iconOnly
                      icon="overflow"
                      label={REPORT.more}
                    />
                  }
                  items={more}
                />
              </>
            )}
          </>
        }
        aside={aside}
        onRefresh={refresh}
        refreshing={refreshing}
        refreshLabel={REPORT.refresh}
      >
        <Stack gap={5}>
          {problem === null ? null : (
            <Alert
              tone="danger"
              title={REPORT.broken.title}
              {...(def.kind === 'trend' || def.kind === 'breakdown'
                ? {
                    action: (
                      <Button
                        size="sm"
                        label={REPORT.broken.fix}
                        onClick={() => {
                          set({ ...def, measure: 'signups' })
                          toast.success(REPORT.broken.fixed)
                        }}
                      />
                    ),
                  }
                : {})}
              {...(saved === undefined
                ? {}
                : {
                    secondaryAction: (
                      <Button
                        variant="ghost"
                        tone="danger"
                        size="sm"
                        label={REPORT.broken.delete}
                        onClick={() => setDialog('delete')}
                      />
                    ),
                  })}
            >
              {problem}
            </Alert>
          )}
          <Card title={REPORT.define.title}>
            <Stack gap={5}>
              <Controls def={def} set={set} onAnnotate={() => setDialog('annotate')} />
              <Filters def={def} set={set} />
            </Stack>
          </Card>
          {result === null ? (
            <Card title={REPORT.result.chart}>
              <EmptyState
                icon="warning"
                title={REPORT.broken.chart}
                description={REPORT.broken.chartBody}
              />
            </Card>
          ) : (
            <>
              <Grid columns={4} gap={4}>
                {result.headlines.map((headline) => (
                  <Card key={headline.label}>
                    <Stat
                      label={headline.label}
                      value={
                        headline.unit === 'text'
                          ? (headline.text ?? '')
                          : format.short(headline.value, headline.unit)
                      }
                      numeric={headline.unit !== 'text'}
                      loading={busy}
                      loadingLabel={REPORT.result.loading}
                      {...(headline.change === undefined || headline.change === null
                        ? {}
                        : {
                            delta: {
                              value: format.change(headline.change),
                              direction: headline.change >= 0 ? ('up' as const) : ('down' as const),
                              positive:
                                headline.lowerIsBetter === true
                                  ? headline.change <= 0
                                  : headline.change >= 0,
                            },
                          })}
                    />
                  </Card>
                ))}
              </Grid>
              <Card title={REPORT.result.chart}>
                <Stack gap={3}>
                  <ReportChart
                    result={result}
                    label={title}
                    size="lg"
                    format={format}
                    loading={busy}
                    onDrill={drill}
                    onAccount={(accountId) => navigate(paths.account(accountId))}
                    onRange={(start, end) => {
                      const [from, to] = start <= end ? [start, end] : [end, start]
                      set({ ...def, range: { start: from, end: to } })
                      toast({
                        title: REPORT.result.zoomed(
                          format.range(
                            dayOfIso(from) ?? result.range.start,
                            dayOfIso(to) ?? result.range.end,
                          ),
                        ),
                      })
                    }}
                  />
                  {result.notes.map((note) => (
                    <Text key={note} size="sm" tone="secondary">
                      {note}
                    </Text>
                  ))}
                  {drills ? (
                    <Inline gap={1} align="center" wrap>
                      <Text size="sm" tone="secondary">
                        {result.view.type === 'scatter'
                          ? REPORT.result.pointHint
                          : REPORT.result.drillHint}
                      </Text>
                      {brushes ? (
                        <>
                          <Kbd>Shift</Kbd>
                          <Kbd>→</Kbd>
                          <Text size="sm" tone="secondary">
                            {REPORT.result.brushHint}
                          </Text>
                          <Kbd>Enter</Kbd>
                          <Text size="sm" tone="secondary">
                            {REPORT.result.brushHintEnd}
                          </Text>
                        </>
                      ) : null}
                    </Inline>
                  ) : null}
                </Stack>
              </Card>
              <Collapsible label={REPORT.result.table} defaultOpen>
                <ResultTable
                  table={result.empty ? { ...result.table, rows: [] } : result.table}
                  name={title}
                  loading={busy}
                  onDrill={drill}
                  onAccount={(accountId) => navigate(paths.account(accountId))}
                />
              </Collapsible>
            </>
          )}
        </Stack>
      </DetailPage>
      {dialog === 'save' || dialog === 'copy' ? (
        <ReportDetailsDialog
          title={dialog === 'save' ? DETAILS.saveTitle : DETAILS.copyTitle}
          submitLabel={DETAILS.save}
          reportId={null}
          initial={
            saved === undefined
              ? { name: '', description: '', folderId: null, tags: [] }
              : {
                  name: LIBRARY.copyOf(saved.name),
                  description: saved.description,
                  folderId: saved.folderId,
                  tags: saved.tags,
                }
          }
          onClose={() => setDialog(null)}
          onSave={create}
        />
      ) : null}
      {dialog === 'details' && saved !== undefined ? (
        <ReportDetailsDialog
          title={DETAILS.editTitle}
          submitLabel={DETAILS.saveChanges}
          reportId={saved.id}
          initial={saved}
          onClose={() => setDialog(null)}
          onSave={(details) => {
            dispatch({ type: 'describeReport', id: saved.id, details, at: clock.now() })
            toast.success(LIBRARY.detailsSaved)
            setDialog(null)
          }}
        />
      ) : null}
      {dialog === 'annotate' ? (
        <AnnotationDialog
          annotation={null}
          date={isoOfDay(result?.range.end ?? data.lastDay)}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        tone="danger"
        title={REPORT.deleteTitle(saved?.name ?? '')}
        description={REPORT.deleteBody}
        confirmLabel={LIBRARY.deleteConfirm}
        cancelLabel={DETAILS.cancel}
        onConfirm={() => {
          setDialog(null)
          remove()
        }}
      />
    </>
  )
}
