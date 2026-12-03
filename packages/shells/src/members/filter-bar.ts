import {
  cond,
  describeMember,
  el,
  flag,
  fx,
  identity,
  js,
  lit,
  member,
  run,
  slot,
  text,
} from '../dsl'

const noop = js('() => {}')

const STATUS = [
  { value: 'open', label: 'Open' },
  { value: 'pending', label: 'Pending' },
  { value: 'solved', label: 'Solved' },
]

const PRIORITY = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'normal', label: 'Normal' },
]

const SEARCH = [fx('SearchInput', { size: 'sm', shortcut: '⌘K', 'aria-label': 'Search tickets' })]

const select = (options: typeof STATUS, emptyOption: string, label: string, more = {}) =>
  fx('Select', { size: 'sm', options, emptyOption, 'aria-label': label, ...more })

/** Every word the bar writes in English, which the app's `messages` replace key by key. */
const DEFAULT_MESSAGES =
  "{ clear: 'Clear filters', resultCount: ({ shown, total }: FilterResultCount) => total === undefined ? `${shown} results` : `${shown} of ${total} results`, filters: 'Filters' }"

/**
 * The bar's width in rem below which `fold="narrow"` folds, the line below
 * which each cluster takes its own line. A breakpoint is geometry, not theme
 * (`docs/layout.md`), and the bar measures itself because it must know where
 * to render the filters, which a container query cannot tell it.
 */
const FOLD_BELOW_REM = 36

/** The filters in the row, or the one control that opens them in the panel. */
const filters = cond(
  'folded',
  [
    // One control for every filter. The clear control beside it says that something is filtered.
    el('span', { part: 'fold', class: ['fold'] }, [
      member(
        'Popover',
        { label: 'say.filters', presentation: lit('sheet'), open: 'panelOpen' },
        {
          on: { openChange: run('panelOpen = $event') },
          slots: {
            trigger: [
              member('Button', {
                variant: lit('outline'),
                tone: lit('neutral'),
                size: lit('sm'),
                icon: lit('filter'),
                label: 'say.filters',
              }),
            ],
            default: [el('div', { part: 'panel', class: ['panel'] }, [slot()])],
          },
        },
      ),
    ]),
  ],
  [
    cond(
      "fold === 'narrow'",
      [
        // Wide enough for the row: the filters share it as compact fields, each with a width of
        // its own (the recipe's `.filters`).
        el('div', { part: 'filters', class: ['filters'] }, [slot()]),
      ],
      [slot()],
    ),
  ],
)

/**
 * FilterBar (`design/components/filter-bar.md`): search and filters over an
 * Inline, with a clear button that exists exactly while something is
 * filtered, and a politely announced result count.
 *
 * With `fold`, the filters sit behind one control that opens them in
 * Popover's sheet presentation. With
 * `'narrow'` the bar measures its own width on mount and on every resize; the
 * panel's open state belongs to the folded arrangement, so widening closes it.
 */
export default describeMember({
  member: 'FilterBar',
  dir: 'structure',
  recipe: 'structure/filter-bar',
  types: {
    // `total` is omitted when unknown: a cursor-paged list holds one window.
    FilterResultCount: '{ shown: number; total?: number }',
    // Each key is optional, and a key left out keeps its English default.
    FilterBarMessages:
      '{ clear?: string; resultCount?: (count: FilterResultCount) => string; filters?: string }',
  },
  state: { narrow: 'false', panelOpen: 'false' },
  derived: {
    say: `({ ...${DEFAULT_MESSAGES}, ...(messages === undefined ? {} : Object.fromEntries(Object.entries(messages).filter(([, words]) => words !== undefined))) }) as Required<FilterBarMessages>`,
    folded: "fold === 'always' || (fold === 'narrow' && narrow)",
    measure: `() => { if (root === null || fold !== 'narrow') return; const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; const below = root.getBoundingClientRect().width < ${FOLD_BELOW_REM} * rem; narrow = below; if (!below) panelOpen = false }`,
  },
  effects: [{ run: 'measure()', resize: ['root'] }],
  // The spec's `agent` fence. The clear Button is the bar's own part, so it is withheld and
  // `clear` stands in its place. The search and the filters are the application's members, and
  // the fold control is a Button an agent presses to open the panel, as a person does.
  agent: {
    on: 'root',
    state: {
      filtered: 'isFiltered',
      folded: 'folded',
      'result-count': "resultCount === undefined ? '' : say.resultCount(resultCount)",
    },
    actions: {
      clear: `(() => {
        if (!isFiltered) throw new Error('Nothing is filtered, so there is nothing to clear.')
        emit('clear')
      })()`,
    },
    withholds: 'clearRegion',
  },
  template: el(
    'div',
    {
      ref: 'root',
      class: ['bar'],
      attrs: {
        'data-filtered': flag('isFiltered'),
        'data-folded': flag('folded'),
        ...identity('FilterBar'),
      },
    },
    [
      member(
        'Inline',
        { gap: '3', align: lit('center'), wrap: 'true' },
        {
          slots: {
            default: [
              // The search field's seat in the row, which the recipe sizes. Empty, it draws nothing.
              el('span', { part: 'search', class: ['search'] }, [slot('search')]),
              filters,
              // Only while there is something to clear; a permanent one would say filters are set.
              cond('isFiltered', [
                // Wrapped, so the entrance animation targets this button and no Select trigger.
                el('span', { part: 'clear', class: ['clear'], ref: 'clearRegion' }, [
                  member(
                    'Button',
                    {
                      variant: lit('ghost'),
                      tone: lit('neutral'),
                      size: lit('sm'),
                      icon: lit('clear'),
                      label: 'say.clear',
                    },
                    { on: { click: { emit: 'clear' } } },
                  ),
                ]),
              ]),
              cond('resultCount !== undefined', [
                // Polite: the region holds only the count, which changes only with the numbers.
                el(
                  'span',
                  { part: 'count', class: ['count'], attrs: { 'aria-live': lit('polite') } },
                  [text('say.resultCount(resultCount)')],
                ),
              ]),
            ],
          },
        },
      ),
    ],
  ),
  states: [
    {
      name: 'nothing set — no offer to clear what nobody filtered',
      props: { isFiltered: false, onClear: noop },
      slots: { search: SEARCH, default: [select(STATUS, 'Any status', 'Status')] },
      expect: { 'data-filtered': null },
    },
    {
      name: 'filtered — the clear affordance arrives',
      props: { isFiltered: true, onClear: noop },
      slots: {
        search: SEARCH,
        default: [select(STATUS, 'Any status', 'Status', { defaultValue: 'open' })],
      },
      expect: { 'data-filtered': '' },
    },
    {
      name: 'with a count, which is what a reader hears when it changes',
      props: { isFiltered: true, onClear: noop, resultCount: { shown: 4, total: 27 } },
      slots: {
        search: SEARCH,
        default: [
          select(STATUS, 'Any status', 'Status'),
          select(PRIORITY, 'Any priority', 'Priority'),
        ],
      },
    },
    {
      name: 'search alone',
      props: { isFiltered: false, onClear: noop },
      slots: { search: SEARCH },
    },
    {
      name: 'enough controls to wrap',
      props: { isFiltered: true, onClear: noop, resultCount: { shown: 4, total: 27 } },
      slots: {
        search: SEARCH,
        default: [
          select(STATUS, 'Any status', 'Status'),
          select(PRIORITY, 'Any priority', 'Priority'),
          select(STATUS, 'Any assignee', 'Assignee'),
          select(PRIORITY, 'Any channel', 'Channel'),
        ],
      },
    },
    {
      name: 'folded while filtered — the clear control beside the fold control',
      props: {
        isFiltered: true,
        onClear: noop,
        resultCount: { shown: 4, total: 27 },
        fold: 'always',
      },
      slots: {
        search: SEARCH,
        default: [
          select(STATUS, 'Any status', 'Status', { defaultValue: 'open' }),
          select(PRIORITY, 'Any priority', 'Priority', { defaultValue: 'urgent' }),
        ],
      },
      expect: { 'data-folded': '' },
    },
    {
      name: 'folded with nothing filtered',
      props: { isFiltered: false, onClear: noop, fold: 'always' },
      slots: {
        search: SEARCH,
        default: [select(STATUS, 'Any status', 'Status')],
      },
      expect: { 'data-folded': '' },
    },
  ],
})
