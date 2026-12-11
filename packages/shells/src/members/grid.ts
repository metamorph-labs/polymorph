import { describeMember, el, fx, identity, lit, slot, spacing } from '../dsl'

const cells = (count: number) =>
  Array.from({ length: count }, (_, at) => fx('Badge', {}, { default: [`cell ${at + 1}`] }))

/**
 * Grid (`design/components/grid.md`): equal tracks, token gaps. `minColumns`
 * is a floor under the count the container chooses, written as
 * `data-min-columns` only when it is above one and never above `columns`.
 */
export default describeMember({
  member: 'Grid',
  dir: 'layout',
  recipe: 'layout/layout',
  types: {
    GridAlign: "NonNullable<GridProps['align']>",
    GridColumns: "NonNullable<GridProps['columns']>",
    GridElement: "NonNullable<GridProps['as']>",
    GridMinColumns: "NonNullable<GridProps['minColumns']>",
  },
  defaults: { columns: '2', minColumns: '1', align: lit('stretch'), as: lit('div') },
  derived: {
    // The floor is never above the ceiling, and a floor of one is the ladder alone.
    floor: 'Math.min(minColumns, columns)',
  },
  template: el(
    { expr: 'as' },
    {
      class: ['layout', 'grid'],
      spread: [spacing],
      attrs: {
        'data-columns': 'String(columns)',
        'data-min-columns': 'floor > 1 ? String(floor) : undefined',
        'data-align': 'align',
        ...identity('Grid'),
      },
    },
    [slot()],
  ),
  states: [
    ...[2, 3, 4].map((columns) => ({
      name: `${columns} columns`,
      props: { columns, gap: 3 },
      slots: { default: cells(6) },
      expect: { 'data-columns': String(columns) },
    })),
    {
      name: 'gapped — both axes',
      props: { columns: 3, gap: 5 },
      slots: { default: cells(6) },
      expect: { 'data-gap': '5' },
    },
    {
      name: 'twelve columns',
      props: { columns: 12, gap: 2 },
      slots: { default: cells(12) },
      expect: { 'data-columns': '12' },
    },
    {
      name: 'a floor of two — five thumbnails stay two across in a phone’s width',
      props: { columns: 4, minColumns: 2, gap: 3 },
      slots: { default: cells(5) },
      expect: { 'data-columns': '4', 'data-min-columns': '2' },
    },
    {
      name: 'a floor of three — three across in a phone’s width',
      props: { columns: 6, minColumns: 3, gap: 2 },
      slots: { default: cells(6) },
      expect: { 'data-columns': '6', 'data-min-columns': '3' },
    },
    {
      name: 'patched — rung 3',
      props: { columns: 3, gap: 5, patch: { gap: 2 } },
      slots: { default: cells(6) },
      expect: { 'data-gap': '2' },
    },
  ],
})
