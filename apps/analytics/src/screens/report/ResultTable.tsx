import { useMemo, useState } from 'react'

import {
  Button,
  CopyButton,
  DataTable,
  Inline,
  Pagination,
  Stack,
  Text,
  toast,
  Tooltip,
  type DataTableColumn,
  type DataTableSort,
} from '@polymorph/react-ui'

import {
  tableText,
  unitOf,
  type Column,
  type Drill,
  type Row,
  type Table,
} from '../../logic/reports'
import { download } from '../../parts/actions'
import { useApp } from '../../state/store'
import { REPORT } from '../../words'

const PAGE_SIZE = 12

export interface ResultTableProps {
  table: Table
  /** The report's name: the table's, and the file's. */
  name: string
  loading: boolean
  onDrill: (drill: Drill) => void
  onAccount: (accountId: string) => void
}

const fileName = (name: string) =>
  `${
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'report'
  }.csv`

/**
 * A report's numbers as a table: sorted by any column, a page at a time, copied as tab-separated
 * text or downloaded as a file. A row that stands for accounts opens them.
 */
export function ResultTable({ table, name, loading, onDrill, onAccount }: ResultTableProps) {
  const { format } = useApp()
  const words = REPORT.result
  const [sort, setSort] = useState<DataTableSort | undefined>(undefined)
  const [page, setPage] = useState(1)

  const rows = useMemo(() => {
    if (sort === undefined) return table.rows
    const direction = sort.direction === 'asc' ? 1 : -1
    return [...table.rows].sort((one, other) => {
      const a = one.cells[sort.key] ?? null
      const b = other.cells[sort.key] ?? null
      // A row with no value stays last whichever way the column is sorted.
      if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
      return (a < b ? -1 : a > b ? 1 : 0) * direction
    })
  }, [table.rows, sort])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const at = Math.min(page, pageCount)
  const shown = rows.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE)
  const first = table.columns[0]
  const nameOf = (row: Row) => String(row.cells[first?.key ?? ''] ?? row.id)

  const write = (row: Row, column: Column): string => {
    const value = row.cells[column.key] ?? null
    if (typeof value === 'string') return value
    const unit = unitOf(row, column)
    return unit === 'text' ? String(value ?? '') : format.value(value, unit)
  }

  const opens = table.rows.some((row) => row.drill !== undefined || row.accountId !== undefined)
  const columns: DataTableColumn<Row>[] = [
    // The first column names the row, so it takes the spare room. Every other column is a
    // number the chart also draws, so none leaves: a table too wide for its place pans.
    ...table.columns.map((column, index): DataTableColumn<Row> => ({
      key: column.key,
      header: column.header,
      ...(index === 0 ? { width: 'fill' as const } : {}),
      sortable: true,
      numeric: column.unit !== 'text',
      cell: (row) => write(row, column),
    })),
    ...(opens
      ? [
          {
            key: 'open',
            header: words.rowActions,
            cell: (row: Row) =>
              row.drill === undefined && row.accountId === undefined ? null : (
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="team"
                  label={words.viewAccountsFor(nameOf(row))}
                  onClick={() => {
                    if (row.accountId !== undefined) onAccount(row.accountId)
                    else if (row.drill !== undefined) onDrill(row.drill())
                  }}
                />
              ),
          },
        ]
      : []),
  ]

  const file = fileName(name)
  return (
    <Stack gap={3}>
      <Inline gap={2} align="center" wrap>
        <CopyButton
          size="sm"
          value={tableText(table, '\t')}
          label={REPORT.copyTable}
          copiedLabel={REPORT.tableCopied}
          disabled={table.rows.length === 0}
        />
        <Tooltip content={`${file}, ${words.rows(table.rows.length)}`}>
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            icon="download"
            label={REPORT.download}
            disabled={table.rows.length === 0}
            onClick={() => {
              download(file, tableText(table, ','), 'text/csv')
              toast.success(REPORT.downloaded(file))
            }}
          />
        </Tooltip>
        <Text size="sm" tone="secondary">
          {words.rows(table.rows.length)}
        </Text>
      </Inline>
      <DataTable
        label={`${name}: ${words.table.toLowerCase()}`}
        columns={columns}
        data={shown}
        getRowId={(row) => row.id}
        getRowName={nameOf}
        sort={sort}
        onSortChange={(next) => {
          setSort(next)
          setPage(1)
        }}
        loading={loading}
        emptyState={{ icon: 'table', title: words.emptyTitle, description: words.emptyBody }}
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
    </Stack>
  )
}
