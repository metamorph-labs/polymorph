import { cond, describeMember, el, flag, identity, lit, member, text, when } from '../dsl'
import { FIGURE_DERIVED } from '../figure'

/**
 * Stat (`design/components/stat.md`): a key number with its label and its
 * direction of change. Content, not a surface: Dashboard wraps Stats in Cards.
 * `value` arrives formatted. `delta` is the sentiment line, coloured by
 * whether the change is good, with the direction and the sentiment spoken in
 * the words `deltaLabel` gives; `trend` is the neutral movement chip, which the
 * footer's glyph repeats; `spark` is the path as a Sparkline at the value row's
 * end. While `loading`, the label row stays and each part that states the
 * number is a Skeleton of that part's size, the value's named by `loadingLabel`.
 * The value is a figure: one line that never breaks inside itself, stepped down
 * its ladder to fit the stat's width, with the spark giving way where the
 * ladder's last step does not fit beside it (`../figure.ts`).
 */
export default describeMember({
  member: 'Stat',
  dir: 'structure',
  recipe: 'structure/stat',
  types: {
    DeltaDirection: "'up' | 'down'",
    StatDelta: '{ value: string; direction: DeltaDirection; positive?: boolean }',
    // A function, not three words, because the order of the words is the catalog's grammar.
    StatDeltaLabel:
      '(delta: { value: string; direction: DeltaDirection; positive: boolean }) => string',
    StatTrend: '{ direction: DeltaDirection; label: string }',
    StatFooter: '{ primary: string; secondary: string }',
  },
  defaults: {
    numeric: 'true',
    deltaLabel:
      "({ value, direction, positive }: Parameters<StatDeltaLabel>[0]) => `${direction} ${value} — ${positive ? 'positive' : 'negative'}`",
    sparkLabel: '(label: string) => `${label}, recent trend`',
    loading: 'false',
    loadingLabel: "'Loading'",
  },
  derived: {
    // Direction is not sentiment: open tickets going down is good news.
    positive: "delta === undefined ? undefined : (delta.positive ?? delta.direction === 'up')",
    ...FIGURE_DERIVED,
  },
  effects: [
    // The value's ladder, largest first (`stat.md`, The value's fit): fitted when it is drawn,
    // and again when it changes, the stat's width changes or a web font loads. The spark gives
    // way where the last step does not fit beside it.
    {
      watch: '[figure, sparkBox, value, loading]',
      run: "observeFigure(figure, ['3xl', '2xl', 'xl', 'lg'], sparkBox)",
      release: 'ran()',
    },
  ],
  template: el(
    'div',
    {
      part: 'stat',
      class: ['stat'],
      attrs: {
        ...identity('Stat'),
        'data-loading': flag('loading'),
        'aria-busy': when('loading', 'true'),
      },
    },
    [
      el('div', { part: 'labelRow', class: ['labelRow'] }, [
        el('span', { part: 'label', class: ['label'] }, [text('label')]),
        cond('icon !== undefined || trend !== undefined', [
          el('span', { part: 'labelEnd', class: ['labelEnd'] }, [
            cond('icon !== undefined', [
              el('span', { part: 'glyph', class: ['glyph'] }, [member('Icon', { name: 'icon' })]),
            ]),
            // While loading, the chip's box holds a Skeleton of its line and states no movement.
            cond(
              'trend !== undefined && loading',
              [
                el('span', { part: 'trendPlaceholder', class: ['trendPlaceholder'] }, [
                  member('Skeleton', { textStep: lit('xs'), width: '7' }),
                ]),
              ],
              'trend !== undefined',
              [
                member(
                  'Badge',
                  { variant: lit('outline'), icon: 'trend.direction' },
                  { slots: { default: [text('trend.label')] } },
                ),
              ],
            ),
          ]),
        ]),
      ]),
      el('div', { part: 'valueRow', class: ['valueRow'] }, [
        // The value's line box, and the one placeholder a screen reader hears.
        cond(
          'loading',
          [member('Skeleton', { textStep: lit('3xl'), width: '10', label: 'loadingLabel' })],
          [
            el(
              'span',
              {
                part: 'value',
                class: ['value'],
                ref: 'figure',
                attrs: { 'data-numeric': flag('numeric') },
              },
              [text('value')],
            ),
          ],
        ),
        // The one chart with no table twin, so its name carries the trend in this Stat's words.
        // It never shrinks, and gives way to the value (`data-yielded`) instead.
        cond('spark !== undefined', [
          el('span', { part: 'spark', class: ['spark'], ref: 'sparkBox' }, [
            cond(
              'loading',
              [member('Skeleton', { shape: lit('rect'), size: '6', width: '9' })],
              [member('Sparkline', { data: 'spark', label: 'sparkLabel(label)' })],
            ),
          ]),
        ]),
      ]),
      cond(
        // No direction, value or sentiment for a number that has not arrived.
        'delta !== undefined && loading',
        [member('Skeleton', { textStep: lit('sm'), width: '9' })],
        'delta !== undefined',
        [
          el(
            'span',
            {
              part: 'delta',
              class: ['delta'],
              attrs: { 'data-direction': 'delta.direction', 'data-positive': flag('positive') },
            },
            [
              member('Icon', { name: 'delta.direction', size: lit('sm') }),
              el('span', { attrs: { 'aria-hidden': lit('true') } }, [text('delta.value')]),
              // Colour and the arrow are not read aloud, so the direction and the sentiment are
              // words, the host's from `deltaLabel`.
              el('span', { part: 'spoken', class: ['spoken'] }, [
                text(
                  'deltaLabel({ value: delta.value, direction: delta.direction, positive: positive === true })',
                ),
              ]),
            ],
          ),
        ],
        'description !== undefined && loading',
        [member('Skeleton', { textStep: lit('xs'), width: '10' })],
        'description !== undefined',
        [el('span', { part: 'description', class: ['description'] }, [text('description')])],
      ),
      cond('footer !== undefined', [
        el('div', { part: 'footer', class: ['footer'] }, [
          // While loading, two lines of the footer's step: its words come with the number.
          cond(
            'loading',
            [
              member('Skeleton', { textStep: lit('sm') }),
              member('Skeleton', { textStep: lit('sm'), width: '10' }),
            ],
            [
              el('span', { part: 'footerPrimary', class: ['footerPrimary'] }, [
                text('footer.primary'),
                // The chip's glyph again, derived from `trend`, so the two cannot disagree.
                cond('trend !== undefined', [
                  el('span', { part: 'footerGlyph', class: ['footerGlyph'] }, [
                    member('Icon', { name: 'trend.direction', size: lit('sm') }),
                  ]),
                ]),
              ]),
              el('span', { part: 'footerSecondary', class: ['footerSecondary'] }, [
                text('footer.secondary'),
              ]),
            ],
          ),
        ]),
      ]),
    ],
  ),
  states: [
    { name: 'a number and its name', props: { label: 'Open tickets', value: '128' } },
    { name: 'with a glyph', props: { label: 'Response time', value: '2h 14m', icon: 'time' } },
    {
      name: 'up, and up is good',
      props: { label: 'Resolved', value: '342', delta: { value: '12%', direction: 'up' } },
    },
    {
      name: 'down, and down is good — direction is not sentiment',
      props: {
        label: 'Open tickets',
        value: '128',
        delta: { value: '8%', direction: 'down', positive: true },
      },
    },
    {
      name: 'down, and down is bad',
      props: { label: 'Satisfaction', value: '91%', delta: { value: '3pts', direction: 'down' } },
    },
    {
      name: 'up, and up is bad',
      props: {
        label: 'Escalations',
        value: '17',
        delta: { value: '4', direction: 'up', positive: false },
      },
    },
    {
      name: 'a description instead of a delta',
      props: { label: 'Backlog', value: '1,204', description: 'vs last week' },
    },
    {
      name: 'not a number — no tabular figures for a word',
      props: { label: 'Busiest channel', value: 'Email', numeric: false },
    },
    {
      name: 'trend up — the movement as a chip, not a verdict',
      props: {
        label: 'Solved this week',
        value: '1,204',
        trend: { direction: 'up', label: '+12.5%' },
        footer: {
          primary: 'Trending up this month',
          secondary: 'Against the same week last month',
        },
      },
    },
    {
      name: 'trend down — the same chip, the other way',
      props: {
        label: 'Median response',
        value: '2h 23m',
        trend: { direction: 'down', label: '−18%' },
        footer: { primary: 'Faster than last week', secondary: 'Across every open queue' },
      },
    },
    {
      name: 'a footer with no trend — the glyph goes with the chip',
      props: {
        label: 'Open tickets',
        value: '128',
        footer: { primary: 'Steady all week', secondary: 'Nothing has been waiting past a day' },
      },
    },
    {
      name: 'a trend with no footer — the whole card is the number',
      props: { label: 'Urgent', value: '1', trend: { direction: 'down', label: '2 fewer' } },
    },
    {
      name: 'spark trending down beside a down-positive delta — direction is not sentiment, as a shape',
      props: {
        label: 'First response',
        value: '26m',
        delta: { value: '16m', direction: 'down', positive: true },
        spark: [42, 40, 41, 38, 35, 36, 33, 31, 32, 29, 27, 26],
      },
    },
    {
      name: 'spark with the trend chip — words and shape together',
      props: {
        label: 'Revenue',
        value: '$48,200',
        trend: { direction: 'up', label: '+12.5%' },
        spark: [180, 195, 190, 210, 220, 216, 240, 251, 248, 262, 270, 284],
      },
    },
    {
      name: 'spark alone',
      props: {
        label: 'Open tickets',
        value: '128',
        spark: [180, 195, 190, 210, 220, 216, 240, 251, 248, 262, 270, 284],
      },
    },
    {
      name: 'loading — the label stays and the number holds its place',
      props: { label: 'Response time', value: '', icon: 'time', loading: true },
      expect: { 'data-loading': '', 'aria-busy': 'true' },
    },
    {
      name: 'loading with a delta — no sentiment before the number',
      props: {
        label: 'Resolved',
        value: '342',
        delta: { value: '12%', direction: 'up' },
        loading: true,
      },
      expect: { 'data-loading': '', 'aria-busy': 'true' },
    },
    {
      name: 'loading a dashboard card — the chip, the spark and the footer hold their places',
      props: {
        label: 'Solved this week',
        value: '1,204',
        trend: { direction: 'up', label: '+12.5%' },
        spark: [180, 195, 190, 210, 220, 216, 240, 251, 248, 262, 270, 284],
        footer: {
          primary: 'Trending up this month',
          secondary: 'Against the same week last month',
        },
        loading: true,
      },
      expect: { 'data-loading': '', 'aria-busy': 'true' },
    },
  ],
})
