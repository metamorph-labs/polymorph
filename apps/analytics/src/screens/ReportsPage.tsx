import { useMemo, useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  FilterBar,
  Icon,
  Inline,
  Link,
  ListPage,
  Menu,
  MultiSelect,
  Pagination,
  RelativeTime,
  SearchInput,
  Select,
  Stack,
  Switch,
  Text,
  toast,
  TreeSelect,
  type DataTableColumn,
  type DataTableSort,
  type MenuEntry,
} from '@polymorph/react-ui'

import { PEOPLE } from '../data/catalog'
import { KINDS, type ReportKind } from '../logic/reports'
import { useUndo } from '../parts/actions'
import { folderTree } from '../parts/folders'
import { KIND_ICON } from '../parts/kinds'
import { ReportDetailsDialog } from '../parts/ReportDetailsDialog'
import { navigate, paths } from '../router'
import { folderPath, folderWithin, type SavedReport } from '../state/state'
import { useApp, useFirstLoad } from '../state/store'
import { DETAILS, KIND_LABEL, LIBRARY } from '../words'

const PAGE_SIZE = 10

const nameOf = (personId: string) =>
  PEOPLE.find((person) => person.id === personId)?.name ?? personId

/**
 * The library: every saved report, found by name, kind, folder, tag or maker, and from each row
 * what can be done with it.
 */
export function ReportsPage() {
  const { state, dispatch, clock, nextId } = useApp()
  const loading = useFirstLoad('reports')
  const undo = useUndo()
  const words = LIBRARY
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<ReportKind | null>(null)
  const [folderId, setFolderId] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [owner, setOwner] = useState<string | null>(null)
  const [pinnedOnly, setPinnedOnly] = useState(false)
  const [sort, setSort] = useState<DataTableSort>({ key: 'updated', direction: 'desc' })
  const [page, setPage] = useState(1)
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set())
  const [editing, setEditing] = useState<SavedReport | null>(null)
  const [deleting, setDeleting] = useState<readonly string[] | null>(null)

  const pinned = useMemo(() => new Set(state.pins.map((pin) => pin.reportId)), [state.pins])
  const allTags = useMemo(
    () => [...new Set(state.reports.flatMap((report) => report.tags))].sort(),
    [state.reports],
  )
  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase()
    const folders = folderId === null ? null : folderWithin(state.folders, folderId)
    const rows = state.reports.filter((report) => {
      if (kind !== null && report.def.kind !== kind) return false
      if (folders !== null && (report.folderId === null || !folders.has(report.folderId)))
        return false
      if (owner !== null && report.ownerId !== owner) return false
      if (pinnedOnly && !pinned.has(report.id)) return false
      if (tags.length > 0 && !tags.every((tag) => report.tags.includes(tag))) return false
      if (text === '') return true
      return [report.name, report.description, ...report.tags].some((part) =>
        part.toLowerCase().includes(text),
      )
    })
    const direction = sort.direction === 'asc' ? 1 : -1
    const key = (report: SavedReport): string | number => {
      if (sort.key === 'name') return report.name.toLowerCase()
      if (sort.key === 'kind') return KIND_LABEL[report.def.kind]
      if (sort.key === 'folder') return folderPath(state.folders, report.folderId)
      if (sort.key === 'owner') return nameOf(report.ownerId)
      return report.updatedAt
    }
    return rows.sort((one, other) => {
      const a = key(one)
      const b = key(other)
      return (a < b ? -1 : a > b ? 1 : 0) * direction
    })
  }, [state.reports, state.folders, query, kind, folderId, owner, pinnedOnly, pinned, tags, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const at = Math.min(page, pageCount)
  const shown = filtered.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE)
  const isFiltered =
    query !== '' ||
    kind !== null ||
    folderId !== null ||
    tags.length > 0 ||
    owner !== null ||
    pinnedOnly
  const clear = () => {
    setQuery('')
    setKind(null)
    setFolderId(null)
    setTags([])
    setOwner(null)
    setPinnedOnly(false)
    setPage(1)
  }
  const narrow =
    <Value,>(set: (value: Value) => void) =>
    (value: Value) => {
      set(value)
      setPage(1)
    }

  const remove = (ids: readonly string[]) => {
    const first = state.reports.find((report) => report.id === ids[0])
    dispatch({ type: 'deleteReports', ids })
    setSelection(new Set())
    undo(words.deleted(ids.length, first?.name ?? ''), {
      reports: state.reports,
      pins: state.pins,
      drafts: state.drafts,
    })
  }
  const duplicate = (report: SavedReport) => {
    let name = words.copyOf(report.name)
    while (state.reports.some((other) => other.name === name)) name = words.copyOf(name)
    const newId = nextId('r')
    dispatch({ type: 'duplicateReport', id: report.id, newId, name, at: clock.now() })
    toast.success(words.duplicated(name))
  }
  const togglePin = (report: SavedReport) => {
    if (pinned.has(report.id)) {
      dispatch({ type: 'unpin', reportId: report.id })
      toast.success(words.unpinnedToast(report.name))
    } else {
      dispatch({ type: 'pin', reportId: report.id })
      toast.success(words.pinnedToast(report.name))
    }
  }

  const entriesFor = (report: SavedReport): MenuEntry[] => [
    { label: words.open, icon: 'forward', onSelect: () => navigate(paths.report(report.id)) },
    { label: words.details, icon: 'edit', onSelect: () => setEditing(report) },
    { label: words.duplicate, icon: 'duplicate', onSelect: () => duplicate(report) },
    {
      label: pinned.has(report.id) ? words.unpin : words.pin,
      icon: 'pinned',
      onSelect: () => togglePin(report),
    },
    { kind: 'separator' },
    {
      label: words.delete,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => setDeleting([report.id]),
    },
  ]

  const columns: DataTableColumn<SavedReport>[] = [
    {
      key: 'name',
      header: words.columns.name,
      sortable: true,
      cell: (report) => (
        <Stack gap={1}>
          <Inline gap={2} align="center">
            <Link href={paths.report(report.id)} variant="standalone">
              {report.name}
            </Link>
            {pinned.has(report.id) ? <Icon name="pinned" size="sm" label={words.pinned} /> : null}
            {state.drafts[report.id] === undefined ? null : (
              <Badge tone="warning">{words.unsaved}</Badge>
            )}
          </Inline>
          <Text size="sm" tone="secondary" lines={1}>
            {report.description}
          </Text>
        </Stack>
      ),
    },
    {
      key: 'kind',
      header: words.columns.kind,
      sortable: true,
      cell: (report) => (
        <Badge icon={KIND_ICON[report.def.kind]}>{KIND_LABEL[report.def.kind]}</Badge>
      ),
    },
    {
      key: 'folder',
      header: words.columns.folder,
      sortable: true,
      cell: (report) => (
        <Text size="sm" tone="secondary">
          {report.folderId === null ? DETAILS.noFolder : folderPath(state.folders, report.folderId)}
        </Text>
      ),
    },
    {
      key: 'tags',
      header: words.columns.tags,
      cell: (report) => (
        <Inline gap={1} wrap>
          {report.tags.map((tag) => (
            <Badge key={tag} variant="outline">
              {tag}
            </Badge>
          ))}
        </Inline>
      ),
    },
    {
      key: 'owner',
      header: words.columns.owner,
      sortable: true,
      cell: (report) => (
        <Inline gap={2} align="center">
          <Avatar name={nameOf(report.ownerId)} size="sm" />
          <Text size="sm">{nameOf(report.ownerId).split(' ')[0]}</Text>
        </Inline>
      ),
    },
    {
      key: 'updated',
      header: words.columns.updated,
      sortable: true,
      cell: (report) => <RelativeTime value={new Date(report.updatedAt).toISOString()} />,
    },
    {
      key: 'actions',
      header: words.columns.actions,
      cell: (report) => (
        <Menu
          align="end"
          trigger={
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="overflow"
              label={words.actionsFor(report.name)}
            />
          }
          items={entriesFor(report)}
        />
      ),
    },
  ]

  const chosen = [...selection]
  const moveTo = (target: string | null) => {
    for (const id of chosen)
      dispatch({ type: 'describeReport', id, details: { folderId: target }, at: clock.now() })
    toast.success(
      words.moved(
        chosen.length,
        target === null ? DETAILS.noFolder : folderPath(state.folders, target),
      ),
    )
    setSelection(new Set())
  }

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description}
        actions={
          <Menu
            align="end"
            trigger={<Button icon="add" label={words.new} trailingIcon="down" />}
            items={KINDS.map((option) => ({
              label: KIND_LABEL[option],
              icon: KIND_ICON[option],
              onSelect: () => navigate(paths.newReport(option)),
            }))}
          />
        }
        filters={
          <FilterBar
            fold="narrow"
            isFiltered={isFiltered}
            onClear={clear}
            resultCount={{ shown: filtered.length, total: state.reports.length }}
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
              aria-label={words.kind}
              options={KINDS.map((option) => ({ value: option, label: KIND_LABEL[option] }))}
              emptyOption={words.anyKind}
              value={kind}
              onChange={(value) => narrow(setKind)(value as ReportKind | null)}
            />
            <TreeSelect
              size="sm"
              label={words.folderLabel}
              aria-label={words.folder}
              items={folderTree(state.folders)}
              emptyOption={words.anyFolder}
              placeholder={words.anyFolder}
              value={folderId}
              onChange={narrow(setFolderId)}
            />
            <MultiSelect
              size="sm"
              aria-label={words.tags}
              placeholder={words.anyTag}
              options={allTags.map((tag) => ({ value: tag, label: tag }))}
              value={tags}
              onChange={narrow(setTags)}
            />
            <Select
              size="sm"
              aria-label={words.owner}
              options={PEOPLE.map((person) => ({ value: person.id, label: person.name }))}
              emptyOption={words.anyone}
              value={owner}
              onChange={narrow(setOwner)}
            />
            <Switch
              label={words.pinnedOnly}
              checked={pinnedOnly}
              onCheckedChange={narrow(setPinnedOnly)}
            />
          </FilterBar>
        }
        empty={!loading && filtered.length === 0}
        emptyState={
          state.reports.length === 0
            ? {
                icon: 'document',
                title: words.empty.none,
                description: words.empty.noneBody,
                action: (
                  <Link href={paths.newReport('trend')} variant="button" buttonVariant="soft">
                    {words.new}
                  </Link>
                ),
              }
            : {
                icon: 'search',
                title: words.empty.title,
                description: words.empty.body,
                action: (
                  <Button variant="outline" tone="neutral" label={words.clear} onClick={clear} />
                ),
              }
        }
      >
        <DataTable
          label={words.table}
          columns={columns}
          data={shown}
          getRowId={(report) => report.id}
          getRowName={(report) => report.name}
          sort={sort}
          onSortChange={(next) => {
            setSort(next)
            setPage(1)
          }}
          selection={selection}
          onSelectionChange={setSelection}
          messages={{
            selected: words.selected,
            selectAll: words.selectAll,
            selectRow: words.selectRow,
          }}
          bulkActions={
            <>
              <Menu
                trigger={
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    icon="folder"
                    label={words.moveSelected}
                    trailingIcon="down"
                  />
                }
                items={[
                  { label: DETAILS.noFolder, onSelect: () => moveTo(null) },
                  ...state.folders.map((folder) => ({
                    label: folderPath(state.folders, folder.id),
                    icon: 'folder' as const,
                    onSelect: () => moveTo(folder.id),
                  })),
                ]}
              />
              <Button
                variant="outline"
                tone="neutral"
                size="sm"
                icon="pinned"
                label={words.pinSelected}
                onClick={() => {
                  for (const id of chosen) dispatch({ type: 'pin', reportId: id })
                  setSelection(new Set())
                }}
              />
              <Button
                variant="outline"
                tone="danger"
                size="sm"
                icon="delete"
                label={words.deleteSelected}
                onClick={() => setDeleting(chosen)}
              />
            </>
          }
          loading={loading}
          emptyState={{ title: words.empty.title, description: words.empty.body }}
          pagination={
            pageCount > 1 ? (
              <Pagination
                label={words.pages}
                page={at}
                pageCount={pageCount}
                onPageChange={setPage}
              />
            ) : undefined
          }
        />
      </ListPage>
      {editing === null ? null : (
        <ReportDetailsDialog
          title={DETAILS.editTitle}
          submitLabel={DETAILS.saveChanges}
          reportId={editing.id}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(details) => {
            dispatch({ type: 'describeReport', id: editing.id, details, at: clock.now() })
            toast.success(words.detailsSaved)
            setEditing(null)
          }}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        tone="danger"
        title={
          deleting === null || deleting.length !== 1
            ? words.deleteMany(deleting?.length ?? 0)
            : words.deleteTitle(
                state.reports.find((report) => report.id === deleting[0])?.name ?? '',
              )
        }
        description={words.deleteBody}
        confirmLabel={words.deleteConfirm}
        cancelLabel={DETAILS.cancel}
        onConfirm={() => {
          if (deleting !== null) remove(deleting)
          setDeleting(null)
        }}
      />
    </>
  )
}
