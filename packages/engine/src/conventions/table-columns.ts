/**
 * Which of a DataTable's columns leave it for want of room, for every renderer's DataTable
 * (`design/components/data-table.md`, Columns that leave).
 *
 * A column with a `hideOrder` may leave a table whose `overflow` is `fit` when the table's
 * least width is wider than the region it is drawn in. Columns leave in their order, the lowest
 * first, and among equal orders the one further along the row first. They come back in the
 * reverse order, each once the region has room for it. The sorted column explains the order,
 * so it stays whatever its order says. Any other column, the first included, is the author's
 * to let go: a table whose first column is an id or a date names its rows in another.
 *
 * The table's least width is read from the document: the root takes `data-measuring` for as
 * long as the reading takes, which draws the grid at its least width (`data-table.module.css`),
 * and each column's header gives its width there. The reading happens in one task, so nothing
 * is painted between. A column that has left is not drawn, so the width it asked for when it
 * was last drawn is kept for each root, to know when it fits again. A width that grew while the
 * column was away is found when the column is drawn again: the table is then too wide, and the
 * column leaves again with its new width kept.
 */

/** What the table reads of a column. */
export interface LeavingColumn {
  readonly key: string
  readonly hideOrder?: number
}

/** The least width each column asked for when it was last drawn, by root. */
const asked = new WeakMap<Element, Map<string, number>>()

/** The columns that may leave, in the order they leave. */
function leavingOrder(
  columns: readonly LeavingColumn[],
  keep: readonly (string | null | undefined)[],
): string[] {
  return columns
    .map((column, index) => ({ column, index }))
    .filter(({ column }) => column.hideOrder !== undefined && !keep.includes(column.key))
    .sort(
      (a, b) =>
        (a.column.hideOrder as number) - (b.column.hideOrder as number) || b.index - a.index,
    )
    .map(({ column }) => column.key)
}

/**
 * The keys of the columns that are out of the table once its room is measured: `hidden` itself
 * when nothing changes, so a caller can compare by identity. `root` is the DataTable's root;
 * `keep` names columns that stay whatever their order (the sorted column's key). A root that
 * draws no grid, an empty or a detached table, keeps `hidden` as it is.
 */
export function fitTableColumns(
  root: Element | null | undefined,
  columns: readonly LeavingColumn[],
  hidden: readonly string[],
  keep: readonly (string | null | undefined)[] = [],
): readonly string[] {
  const order = leavingOrder(columns, keep)
  const grid = root?.querySelector<HTMLTableElement>('table[role="grid"]')
  const port = grid?.parentElement
  if (root === null || root === undefined || grid === null || grid === undefined || !port) {
    return hidden
  }

  let widths = asked.get(root)
  if (widths === undefined) {
    widths = new Map()
    asked.set(root, widths)
  }
  root.setAttribute('data-measuring', '')
  let need = grid.getBoundingClientRect().width
  for (const box of Array.from(grid.querySelectorAll('thead [data-column]'))) {
    const key = box.getAttribute('data-column')
    const header = box.closest('th')
    if (key !== null && header !== null) widths.set(key, header.getBoundingClientRect().width)
  }
  root.removeAttribute('data-measuring')
  const room = port.clientWidth

  // A column that may no longer leave (it became the sorted column) comes back at once.
  const out = new Set(hidden.filter((key) => order.includes(key)))
  if (need > room + 0.5) {
    for (const key of order) {
      if (need <= room + 0.5) break
      if (out.has(key)) continue
      out.add(key)
      need -= widths.get(key) ?? 0
    }
  } else {
    for (const key of [...order].reverse()) {
      if (!out.has(key)) continue
      const width = widths.get(key)
      if (width === undefined || need + width > room + 0.5) break
      out.delete(key)
      need += width
    }
  }

  const next = order.filter((key) => out.has(key))
  const same = next.length === hidden.length && next.every((key, index) => hidden[index] === key)
  return same ? hidden : next
}
