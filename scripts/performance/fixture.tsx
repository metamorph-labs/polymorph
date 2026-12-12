import 'virtual:polymorph/theme'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { DataTable, VirtualList, type DataTableColumn } from '@polymorph/react-ui'

type Operation = () => Promise<number>

interface PerformanceFixture {
  settled: boolean
  ready: number
  update?: Operation
  scroll?: Operation
}

declare global {
  var __pmPerformance: PerformanceFixture
}

const fixture: PerformanceFixture = { settled: false, ready: 0 }
globalThis.__pmPerformance = fixture

const frames = async () => {
  await document.fonts.ready
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
}

const operation = async (change: () => void) => {
  const started = performance.now()
  change()
  await frames()
  return performance.now() - started
}

function useReady(update: Operation, scroll?: Operation) {
  useEffect(() => {
    Object.assign(fixture, { update, scroll })
    void frames().then(() => {
      fixture.ready = performance.now()
      fixture.settled = true
    })
  }, [scroll, update])
}

interface TableRow {
  id: string
  subject: string
  owner: string
  age: string
}

const TABLE_ROWS: TableRow[] = Array.from({ length: 250 }, (_, index) => ({
  id: `T-${index + 1}`,
  subject: `Customer request ${index + 1}`,
  owner: `Team ${(index % 12) + 1}`,
  age: `${(index % 48) + 1}m`,
}))

const TABLE_COLUMNS: DataTableColumn<TableRow>[] = [
  { key: 'id', header: 'Ticket', width: 'sm' },
  { key: 'subject', header: 'Subject', width: 'fill' },
  { key: 'owner', header: 'Owner', width: 'md' },
  { key: 'age', header: 'Age', numeric: true, width: 'sm' },
]

function DataTableFixture() {
  const [revision, setRevision] = useState(0)
  const data = useMemo(
    () =>
      TABLE_ROWS.map((row) => ({
        ...row,
        subject: `${row.subject} · revision ${revision}`,
      })),
    [revision],
  )
  const update = useCallback(() => operation(() => setRevision((value) => value + 1)), [])
  useReady(update)
  return (
    <DataTable
      columns={TABLE_COLUMNS}
      data={data}
      getRowId={(row) => row.id}
      emptyState={null}
      label="Tickets"
    />
  )
}

const VIRTUAL_ITEMS = Array.from({ length: 10_000 }, (_, index) => ({
  id: `event-${index + 1}`,
  title: `Event ${index + 1}`,
  description: `A representative event row at position ${index + 1}`,
  meta: `${index + 1}`,
}))

function VirtualListFixture() {
  const [revision, setRevision] = useState(0)
  const items = useMemo(
    () =>
      VIRTUAL_ITEMS.map((item, index) =>
        index === 0 ? { ...item, title: `${item.title} · revision ${revision}` } : item,
      ),
    [revision],
  )
  const update = useCallback(() => operation(() => setRevision((value) => value + 1)), [])
  const scroll = useCallback(
    () =>
      operation(() => {
        const viewport = document.querySelector<HTMLElement>('[role="region"][aria-label="Events"]')
        if (viewport === null) throw new Error('the VirtualList did not expose its scroll region')
        viewport.scrollTop = Math.round(viewport.scrollHeight * 0.7)
        viewport.dispatchEvent(new Event('scroll'))
      }),
    [],
  )
  useReady(update, scroll)
  return <VirtualList label="Events" items={items} emptyState={null} />
}

const name = new URLSearchParams(location.search).get('case')
const screen = name === 'virtual-list' ? <VirtualListFixture /> : <DataTableFixture />
createRoot(document.getElementById('root')!).render(screen)
