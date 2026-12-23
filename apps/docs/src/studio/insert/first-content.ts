import { newId, type ScreenElement } from '@polymorph/project'

import { memberWords } from '../screen/names'

/**
 * What a component holds when a designer adds it. Most draw something from the sample data their
 * required props start with (`newElementWithData`). The ones here draw nothing without words, rows
 * or a real value, so a designer who adds a table would see an empty screen. Each starts with the
 * least that shows what it is, written as ordinary content, which the designer edits or removes. A
 * layout component stays empty, because its content is the designer's next step, and the stage
 * marks an empty one (`StageMarks`).
 */

type Content = Pick<ScreenElement, 'props' | 'children'>

const element = (component: string, content: Content = {}): ScreenElement => ({
  id: newId('element'),
  component,
  ...content,
})

const row = (cell: 'Table.Header' | 'Table.Cell', words: readonly string[]) =>
  element('Table.Row', { children: words.map((text) => element(cell, { children: [text] })) })

const HOUR = 60 * 60 * 1000

/** A moment some hours from now, to the minute, as a time component reads one. */
const hoursFromNow = (hours: number) =>
  `${new Date(Date.now() + hours * HOUR).toISOString().slice(0, 16)}:00Z`

const FIRST: Record<string, () => Content> = {
  Alert: () => ({
    props: { title: 'Something to know' },
    children: ['Say what happened, and what to do next.'],
  }),
  Badge: () => ({ children: ['New'] }),
  Card: () => ({ children: [element('Text', { children: ['Put anything in this card.'] })] }),
  Countdown: () => ({ props: { until: hoursFromNow(24) } }),
  CursorPagination: () => ({ props: { hasNext: true, hasPrevious: true } }),
  Diff: () => ({ props: { before: 'Draft', after: 'Published' } }),
  FilterBar: () => ({
    props: {
      search: element('SearchInput', {
        props: { 'aria-label': 'Search', placeholder: 'Search…', size: 'sm' },
      }),
    },
  }),
  List: () => ({
    children: ['First', 'Second', 'Third'].map((title) =>
      element('List.Item', { props: { title, description: 'A short description.' } }),
    ),
  }),
  Meter: () => ({ props: { value: 60 } }),
  Pagination: () => ({ props: { page: 1, pageCount: 10 } }),
  Progress: () => ({ props: { value: 60 } }),
  RelativeTime: () => ({ props: { value: hoursFromNow(-2) } }),
  Table: () => ({
    props: { label: 'Table' },
    children: [
      element('Table.Head', { children: [row('Table.Header', ['Name', 'Status', 'Updated'])] }),
      element('Table.Body', {
        children: [
          row('Table.Cell', ['First', 'Active', 'Today']),
          row('Table.Cell', ['Second', 'Active', 'Yesterday']),
          row('Table.Cell', ['Third', 'Paused', 'Last week']),
        ],
      }),
    ],
  }),
}

/** The components that start with content of their own, for the law that draws each. */
export const WITH_CONTENT: readonly string[] = Object.keys(FIRST)

/**
 * A new element as a designer first sees it: with its content, and with the words it starts with
 * in place of its code name ("List item", not "List.Item").
 */
export function withFirstContent(made: ScreenElement): ScreenElement {
  const first = FIRST[made.component]?.() ?? {}
  const words = memberWords(made.component)
  const said = <Value>(value: Value): Value | string => (value === made.component ? words : value)
  const props = Object.fromEntries(
    Object.entries({ ...made.props, ...first.props }).map(([name, value]) => [name, said(value)]),
  )
  const children = first.children ?? made.children?.map(said)
  return {
    ...made,
    ...(Object.keys(props).length === 0 ? {} : { props }),
    ...(children === undefined ? {} : { children }),
  } as ScreenElement
}
