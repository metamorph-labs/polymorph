import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  ContextMenu,
  DataTable,
  Dialog,
  FilterBar,
  FormField,
  Heading,
  Inline,
  Input,
  Kbd,
  Link,
  ListPage,
  Menu,
  Pagination,
  Popover,
  RelativeTime,
  SearchInput,
  SegmentedControl,
  Select,
  Stack,
  Text,
  toast,
  type DataTableColumn,
  type MenuEntry,
} from '@polymorph/react-ui'

import { PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import {
  PRIORITIES,
  STATUSES,
  type DueFilter,
  type Filters,
  type Issue,
  type Priority,
  type SortKey,
  type Status,
} from '../data/types'
import { phaseOf } from '../logic/cycles'
import {
  filterIssues,
  isFiltered,
  labelsInUse,
  NO_FILTERS,
  pageOf,
  sortIssues,
} from '../logic/issues'
import { navigate, paths } from '../router'
import { DueBadge, issueEntries, PersonLink, PriorityBadge, StatusBadge } from '../shell/parts'
import { useUi } from '../shell/ui'
import { COLUMN_KEYS, PER_PAGE, viewChanged, type ColumnKey, type PerPage } from '../state/reduce'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

type NameDialog = { kind: 'save' } | { kind: 'rename'; viewId: string } | null

/**
 * Every issue: searched, filtered, sorted, paged and changed several at a time. The filters, the
 * sort and the page are the app's state, so they are as they were left on the way back from an
 * issue.
 */
export function IssuesPage() {
  const app = useApp()
  const ui = useUi()
  const { data, state, dispatch, me, project } = app
  const words = WORDS.issues
  const loaded = useLoaded('issues')
  const { filters, sort, prefs } = state
  const [naming, setNaming] = useState<NameDialog>(null)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string>()
  const [deletingView, setDeletingView] = useState(false)

  const listed = useMemo(
    () =>
      sortIssues(
        filterIssues(state.issues, filters, { meId: me.id, today: data.today }),
        sort,
        state.people,
      ),
    [state.issues, filters, sort, state.people, me.id, data.today],
  )
  const { rows, page, pageCount } = pageOf(listed, state.page, prefs.perPage)
  const labels = useMemo(() => labelsInUse(state.issues), [state.issues])
  const childCount = useMemo(() => {
    const counts = new Map<string, number>()
    for (const issue of state.issues) {
      if (issue.parentId !== null) counts.set(issue.parentId, (counts.get(issue.parentId) ?? 0) + 1)
    }
    return counts
  }, [state.issues])

  const view = state.views.find((candidate) => candidate.id === state.viewId)
  const changed = viewChanged(state)
  const setFilters = (patch: Partial<Filters>) =>
    dispatch({ type: 'filters', filters: { ...filters, ...patch } })
  const clear = () => dispatch({ type: 'filters', filters: NO_FILTERS })

  const optional: Record<ColumnKey, DataTableColumn<Issue>> = {
    status: {
      key: 'status',
      hideOrder: 7,
      header: words.columns.status,
      sortable: true,
      cell: (issue) => <StatusBadge status={issue.status} />,
    },
    priority: {
      key: 'priority',
      hideOrder: 6,
      header: words.columns.priority,
      sortable: true,
      cell: (issue) => <PriorityBadge priority={issue.priority} />,
    },
    assignee: {
      key: 'assignee',
      hideOrder: 4,
      header: words.columns.assignee,
      sortable: true,
      cell: (issue) => <PersonLink personId={issue.assigneeId} short />,
    },
    labels: {
      key: 'labels',
      hideOrder: 1,
      header: words.columns.labels,
      cell: (issue) => (
        <Inline gap={1}>
          {issue.labels.slice(0, 2).map((label) => (
            <Badge key={label} variant="outline">
              {label}
            </Badge>
          ))}
          {issue.labels.length > 2 ? (
            <Badge variant="outline">{`+${issue.labels.length - 2}`}</Badge>
          ) : null}
        </Inline>
      ),
    },
    estimate: {
      key: 'estimate',
      hideOrder: 3,
      header: words.columns.estimate,
      sortable: true,
      numeric: true,
      cell: (issue) => (issue.estimate === null ? '' : String(issue.estimate)),
    },
    due: {
      key: 'due',
      hideOrder: 5,
      header: words.columns.due,
      sortable: true,
      cell: (issue) => <DueBadge issue={issue} />,
    },
    updated: {
      key: 'updated',
      hideOrder: 2,
      header: words.columns.updated,
      sortable: true,
      cell: (issue) => <RelativeTime value={issue.updatedAt} />,
    },
  }

  const columns: DataTableColumn<Issue>[] = [
    {
      key: 'id',
      hideOrder: 8,
      header: words.columns.id,
      sortable: true,
      cell: (issue) => (
        <Text size="sm" tone="secondary">
          {issue.id}
        </Text>
      ),
    },
    {
      key: 'title',
      width: 'fill',
      header: words.columns.title,
      sortable: true,
      cell: (issue) => {
        const children = childCount.get(issue.id) ?? 0
        return (
          // The row's commands at the pointer. They are also in the row's own menu.
          <ContextMenu entries={issueEntries(app, ui, [issue.id])}>
            <Inline gap={2} align="center">
              <Link href={paths.issue(issue.id)} variant="standalone">
                {issue.title}
              </Link>
              {children > 0 ? <Badge variant="outline">{words.subIssues(children)}</Badge> : null}
            </Inline>
          </ContextMenu>
        )
      },
    },
    ...COLUMN_KEYS.filter((key) => prefs.columns.includes(key)).map((key) => optional[key]),
    {
      key: 'actions',
      header: words.columns.actions,
      cell: (issue) => (
        <Menu
          align="end"
          trigger={
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="overflow"
              label={WORDS.issueMenu.actionsFor(issue.id)}
            />
          }
          items={issueEntries(app, ui, [issue.id], () => navigate(paths.issue(issue.id)))}
        />
      ),
    },
  ]

  const selection = state.selection
  const bulk = issueEntries(app, ui, selection).filter(
    (entry): entry is Extract<MenuEntry, { kind: 'submenu' }> =>
      'kind' in entry && entry.kind === 'submenu',
  )

  const submitName = () => {
    const trimmed = name.trim()
    if (trimmed === '') {
      setNameError(words.view.nameRequired)
      return
    }
    const taken = state.views.some(
      (candidate) =>
        candidate.name.toLowerCase() === trimmed.toLowerCase() &&
        (naming?.kind !== 'rename' || candidate.id !== naming.viewId),
    )
    if (taken) {
      setNameError(words.view.nameTaken)
      return
    }
    if (naming?.kind === 'rename') {
      dispatch({ type: 'renameView', viewId: naming.viewId, name: trimmed })
    } else {
      dispatch({ type: 'saveView', id: `view-${app.now()}`, name: trimmed })
      toast.success(WORDS.said.viewSaved(trimmed))
    }
    setNaming(null)
  }

  const viewEntries: MenuEntry[] = [
    ...state.views.map((candidate): MenuEntry => ({
      kind: 'checkbox',
      label: candidate.name,
      checked: candidate.id === view?.id && !changed,
      onCheckedChange: () => dispatch({ type: 'applyView', viewId: candidate.id }),
    })),
    { kind: 'separator' },
    {
      label: words.view.save,
      icon: 'add',
      disabled: !isFiltered(filters),
      onSelect: () => {
        setName('')
        setNameError(undefined)
        setNaming({ kind: 'save' })
      },
    },
    ...(view === undefined
      ? []
      : ([
          {
            label: words.view.update(view.name),
            icon: 'refresh',
            disabled: !changed,
            onSelect: () => {
              dispatch({ type: 'updateView', viewId: view.id })
              toast.success(WORDS.said.viewUpdated(view.name))
            },
          },
          {
            label: words.view.rename,
            icon: 'edit',
            onSelect: () => {
              setName(view.name)
              setNameError(undefined)
              setNaming({ kind: 'rename', viewId: view.id })
            },
          },
          {
            label: words.view.delete,
            icon: 'delete',
            tone: 'danger',
            onSelect: () => setDeletingView(true),
          },
        ] satisfies MenuEntry[])),
  ]

  const from = (page - 1) * prefs.perPage + 1
  const scope = project(filters.projectId)

  return (
    <ListPage
      title={view === undefined ? words.title : view.name}
      description={
        view === undefined
          ? words.description(scope?.name ?? null)
          : changed
            ? words.view.changed
            : words.description(scope?.name ?? null)
      }
      empty={state.issues.length === 0}
      emptyState={{
        icon: 'inbox',
        title: words.noneTitle,
        description: words.noneBody,
        action: <Button label={WORDS.create.button} onClick={() => ui.create('blank')} />,
      }}
      actions={
        <>
          <Menu
            align="end"
            trigger={
              <Button
                variant="outline"
                tone="neutral"
                icon="filter"
                label={words.view.menu}
                trailingIcon="down"
              />
            }
            items={viewEntries}
          />
          <Popover
            label={words.displayLabel}
            align="end"
            trigger={
              <Button
                variant="outline"
                tone="neutral"
                icon="settings"
                label={words.display}
                trailingIcon="down"
              />
            }
          >
            <Stack gap={5}>
              <Stack gap={3}>
                <Heading level={3}>{words.columnsHeading}</Heading>
                <Stack gap={2}>
                  {COLUMN_KEYS.map((key) => (
                    <Checkbox
                      key={key}
                      label={words.columns[key]}
                      checked={prefs.columns.includes(key)}
                      onCheckedChange={(checked) =>
                        dispatch({
                          type: 'pref',
                          prefs: {
                            columns:
                              checked === true
                                ? [...prefs.columns, key]
                                : prefs.columns.filter((held) => held !== key),
                          },
                        })
                      }
                    />
                  ))}
                </Stack>
              </Stack>
              <Stack gap={3}>
                <Heading level={3}>{words.perPage}</Heading>
                <SegmentedControl
                  label={words.perPage}
                  size="sm"
                  options={PER_PAGE.map((count) => ({
                    value: String(count),
                    label: String(count),
                  }))}
                  value={String(prefs.perPage)}
                  onChange={(value) =>
                    dispatch({ type: 'pref', prefs: { perPage: Number(value) as PerPage } })
                  }
                />
              </Stack>
            </Stack>
          </Popover>
        </>
      }
      summary={
        prefs.shortcuts ? (
          <Inline gap={2} align="center" wrap>
            <Kbd>X</Kbd>
            <Text size="sm" tone="secondary">
              {words.keysHint}
            </Text>
            <Kbd>S</Kbd>
            <Text size="sm" tone="secondary">
              {words.keysHintStatus}
            </Text>
            <Kbd>?</Kbd>
            <Text size="sm" tone="secondary">
              {words.keysHintAll}
            </Text>
          </Inline>
        ) : undefined
      }
      filters={
        <FilterBar
          fold="narrow"
          isFiltered={isFiltered(filters)}
          onClear={clear}
          resultCount={{ shown: listed.length, total: state.issues.length }}
          messages={{
            clear: words.filters.clear,
            filters: words.filters.fold,
            resultCount: words.filters.count,
          }}
          search={
            <SearchInput
              size="sm"
              aria-label={words.searchLabel}
              placeholder={words.search}
              shortcut="/"
              value={filters.query}
              onChange={(query) => setFilters({ query })}
            />
          }
        >
          <Select
            size="sm"
            aria-label={words.filters.project}
            emptyOption={words.filters.anyProject}
            options={data.projects.map((entry) => ({ value: entry.id, label: entry.name }))}
            value={filters.projectId}
            onChange={(projectId) => setFilters({ projectId })}
          />
          <Select
            size="sm"
            aria-label={words.filters.status}
            emptyOption={words.filters.anyStatus}
            options={[
              { value: 'open', label: words.filters.open },
              ...STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
            ]}
            value={filters.status}
            onChange={(status) => setFilters({ status: status as Status | 'open' | null })}
          />
          <Select
            size="sm"
            aria-label={words.filters.assignee}
            emptyOption={words.filters.anyone}
            options={[
              { value: 'me', label: words.filters.me },
              { value: 'unassigned', label: words.filters.unassigned },
              ...state.people
                .filter((person) => person.id !== me.id)
                .map((person) => ({ value: person.id, label: person.name })),
            ]}
            value={filters.assigneeId}
            onChange={(assigneeId) => setFilters({ assigneeId })}
          />
          <Select
            size="sm"
            aria-label={words.filters.priority}
            emptyOption={words.filters.anyPriority}
            options={PRIORITIES.map((priority) => ({
              value: priority,
              label: PRIORITY_LABEL[priority],
            }))}
            value={filters.priority}
            onChange={(priority) => setFilters({ priority: priority as Priority | null })}
          />
          <Select
            size="sm"
            aria-label={words.filters.label}
            emptyOption={words.filters.anyLabel}
            options={labels.map((label) => ({ value: label, label }))}
            value={filters.label}
            onChange={(label) => setFilters({ label })}
          />
          <Select
            size="sm"
            aria-label={words.filters.cycle}
            emptyOption={words.filters.anyCycle}
            options={data.cycles.toReversed().map((cycle) => ({
              value: cycle.id,
              label: cycle.name,
              description: WORDS.cycles.phase[phaseOf(cycle, data.today)],
            }))}
            value={filters.cycleId}
            onChange={(cycleId) => setFilters({ cycleId })}
          />
          <Select
            size="sm"
            aria-label={words.filters.due}
            emptyOption={words.filters.anyDue}
            options={[
              { value: 'overdue', label: words.filters.overdue },
              { value: 'week', label: words.filters.week },
              { value: 'none', label: words.filters.noDue },
            ]}
            value={filters.due}
            onChange={(due) => setFilters({ due: due as DueFilter | null })}
          />
        </FilterBar>
      }
    >
      <DataTable
        label={words.table}
        columns={columns}
        data={rows}
        loading={!loaded}
        stickyHeader
        getRowId={(issue) => issue.id}
        getRowLabel={(issue) => words.selectRow(issue.id)}
        getRowName={(issue) => `${issue.id} ${issue.title}`}
        sort={sort}
        onSortChange={(next) =>
          dispatch({ type: 'sort', sort: { key: next.key as SortKey, direction: next.direction } })
        }
        selection={new Set(selection)}
        onSelectionChange={(next) => dispatch({ type: 'select', ids: [...next] })}
        messages={{
          selected: words.selected,
          selectAll: words.selectAll,
          selectRow: words.selectOne,
        }}
        bulkActions={
          <>
            {bulk.map((entry) => (
              <Menu
                key={entry.label}
                trigger={
                  <Button
                    variant="ghost"
                    tone="accent"
                    size="sm"
                    label={entry.label}
                    trailingIcon="down"
                  />
                }
                items={entry.items}
              />
            ))}
            <Button
              variant="ghost"
              tone="accent"
              size="sm"
              icon="tag"
              label={words.bulk.labels}
              onClick={() => ui.addLabels(selection)}
            />
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={words.bulk.clear}
              onClick={() => dispatch({ type: 'select', ids: [] })}
            />
            <Button
              variant="soft"
              tone="danger"
              size="sm"
              icon="delete"
              label={words.bulk.delete}
              onClick={() => ui.confirmDelete(selection)}
            />
          </>
        }
        emptyState={{
          icon: 'search',
          title: words.emptyTitle,
          description: words.emptyBody,
          action: <Button variant="soft" label={words.emptyAction} icon="clear" onClick={clear} />,
        }}
        pagination={
          listed.length === 0 ? undefined : (
            <Inline gap={4} align="center" justify="between" wrap>
              <Text size="sm" tone="secondary">
                {words.range(from, from + rows.length - 1, listed.length)}
              </Text>
              {pageCount > 1 ? (
                <Pagination
                  page={page}
                  pageCount={pageCount}
                  onPageChange={(next) => dispatch({ type: 'page', page: next })}
                  label={words.pagination.label}
                  messages={{
                    previous: words.pagination.previous,
                    next: words.pagination.next,
                    page: words.pagination.page,
                  }}
                />
              ) : null}
            </Inline>
          )
        }
      />
      <Dialog
        open={naming !== null}
        onOpenChange={(open) => {
          if (!open) setNaming(null)
        }}
        title={naming?.kind === 'rename' ? words.view.renameTitle : words.view.saveTitle}
        description={naming?.kind === 'rename' ? undefined : words.view.saveBody}
        size="sm"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submitName()
          }}
        >
          <Stack gap={5}>
            <FormField label={words.view.name} error={nameError} required>
              <Input
                value={name}
                onChange={(value) => {
                  setName(value)
                  setNameError(undefined)
                }}
                placeholder={words.view.namePlaceholder}
                maxLength={40}
                autoFocus
              />
            </FormField>
            <Inline gap={3} justify="end">
              <Button
                variant="ghost"
                tone="neutral"
                label={words.view.cancel}
                onClick={() => setNaming(null)}
              />
              <Button
                type="submit"
                label={naming?.kind === 'rename' ? words.view.renameAction : words.view.saveAction}
              />
            </Inline>
          </Stack>
        </form>
      </Dialog>
      {view === undefined ? null : (
        <ConfirmDialog
          open={deletingView}
          onOpenChange={setDeletingView}
          title={words.view.deleteTitle(view.name)}
          description={words.view.deleteBody}
          confirmLabel={words.view.deleteConfirm}
          cancelLabel={words.view.cancel}
          tone="danger"
          onConfirm={() =>
            app.undoable(
              { type: 'deleteView', viewId: view.id, label: WORDS.said.viewDeleted(view.name) },
              WORDS.said.viewDeleted(view.name),
            )
          }
        />
      )}
    </ListPage>
  )
}
