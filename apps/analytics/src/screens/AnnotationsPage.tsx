import { useState } from 'react'

import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  FilterBar,
  ListPage,
  Menu,
  Select,
  Skeleton,
  Stack,
} from '@polymorph/react-ui'

import { blank, type Annotation } from '../logic/reports'
import { dayOfIso, isoOfDay } from '../logic/time'
import { useUndo } from '../parts/actions'
import { AnnotationDialog } from '../parts/AnnotationDialog'
import { navigate, paths, useQuery } from '../router'
import { useApp, useFirstLoad } from '../state/store'
import { ANNOTATION_KIND, ANNOTATIONS, DETAILS } from '../words'

const KINDS = Object.keys(ANNOTATION_KIND) as Annotation['kind'][]
const TONE = { launch: 'success', incident: 'danger', campaign: 'info', note: 'neutral' } as const

/** The dates the team has annotated. Each one shows on every trend that covers it. */
export function AnnotationsPage() {
  const { state, dispatch, data, format } = useApp()
  const loading = useFirstLoad('annotations')
  const undo = useUndo()
  const words = ANNOTATIONS
  const asked = useQuery('new') !== null
  const [kind, setKind] = useState<Annotation['kind'] | null>(null)
  const [editing, setEditing] = useState<Annotation | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Annotation | null>(null)

  // The command palette opens the dialog through the address, so the address is part of what
  // decides whether it is open, and closing it takes the address back.
  const open = editing ?? (asked ? 'new' : null)
  const close = () => {
    setEditing(null)
    if (asked) navigate(paths.annotations, { replace: true })
  }

  const rows = state.annotations
    .filter((annotation) => kind === null || annotation.kind === kind)
    .sort((one, other) => (one.date < other.date ? 1 : -1))

  const around = (annotation: Annotation) => {
    const day = dayOfIso(annotation.date) ?? data.lastDay
    const def = blank('trend', data.lastDay)
    if (def.kind !== 'trend') return
    dispatch({
      type: 'draft',
      key: 'new:trend',
      def: {
        ...def,
        grain: 'day',
        compare: false,
        range: {
          start: isoOfDay(Math.max(data.firstDay, day - 30)),
          end: isoOfDay(Math.min(data.lastDay, day + 30)),
        },
      },
    })
    navigate(paths.newReport('trend'))
  }

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description}
        actions={<Button icon="add" label={words.new} onClick={() => setEditing('new')} />}
        filters={
          <FilterBar
            isFiltered={kind !== null}
            onClear={() => setKind(null)}
            resultCount={{ shown: rows.length, total: state.annotations.length }}
            messages={{
              clear: words.clear,
              filters: words.filters,
              resultCount: ({ shown, total }) => words.results(shown, total ?? shown),
            }}
          >
            <Select
              size="sm"
              aria-label={words.kind}
              options={KINDS.map((value) => ({ value, label: ANNOTATION_KIND[value] }))}
              emptyOption={words.anyKind}
              value={kind}
              onChange={(value) => setKind(value as Annotation['kind'] | null)}
            />
          </FilterBar>
        }
        empty={!loading && rows.length === 0}
        emptyState={
          state.annotations.length === 0
            ? {
                icon: 'calendar',
                title: words.empty.title,
                description: words.empty.body,
                action: (
                  <Button variant="soft" label={words.new} onClick={() => setEditing('new')} />
                ),
              }
            : {
                icon: 'search',
                title: words.empty.filtered,
                description: words.empty.filteredBody,
                action: (
                  <Button
                    variant="outline"
                    tone="neutral"
                    label={words.clear}
                    onClick={() => setKind(null)}
                  />
                ),
              }
        }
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
            data={rows}
            getRowId={(annotation) => annotation.id}
            getRowName={(annotation) => annotation.label}
            emptyState={{
              icon: 'search',
              title: words.empty.filtered,
              description: words.empty.filteredBody,
            }}
            columns={[
              {
                key: 'date',
                header: words.columns.date,
                cell: (annotation) => format.day(dayOfIso(annotation.date) ?? 0),
              },
              { key: 'label', header: words.columns.label, width: 'fill' },
              {
                key: 'kind',
                header: words.columns.kind,
                hideOrder: 1,
                cell: (annotation) => (
                  <Badge tone={TONE[annotation.kind]}>{ANNOTATION_KIND[annotation.kind]}</Badge>
                ),
              },
              {
                key: 'actions',
                header: words.columns.actions,
                cell: (annotation) => (
                  <Menu
                    align="end"
                    trigger={
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon="overflow"
                        label={words.actionsFor(annotation.label)}
                      />
                    }
                    items={[
                      { label: words.edit, icon: 'edit', onSelect: () => setEditing(annotation) },
                      { label: words.see, icon: 'forward', onSelect: () => around(annotation) },
                      { kind: 'separator' },
                      {
                        label: words.delete,
                        icon: 'delete',
                        tone: 'danger',
                        onSelect: () => setDeleting(annotation),
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
        )}
      </ListPage>
      {open === null ? null : (
        <AnnotationDialog annotation={open === 'new' ? null : open} onClose={close} />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        tone="danger"
        title={words.deleteTitle(deleting?.label ?? '')}
        description={words.deleteBody}
        confirmLabel={words.deleteConfirm}
        cancelLabel={DETAILS.cancel}
        onConfirm={() => {
          if (deleting !== null) {
            dispatch({ type: 'deleteAnnotation', id: deleting.id })
            undo(words.deleted(deleting.label), { annotations: state.annotations })
          }
          setDeleting(null)
        }}
      />
    </>
  )
}
