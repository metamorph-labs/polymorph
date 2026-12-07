import { cond, describeMember, each, el, identity, lit, member, run, text } from '../dsl'
import { NAVIGATES_HERE } from './link'

const FEATURES = [
  {
    id: 'accessible',
    title: 'Accessible',
    description: 'Every component works from the keyboard and a screen reader.',
    icon: 'visible',
  },
  {
    id: 'languages',
    title: 'Any language',
    description: 'Every word can be replaced, and layouts flip for right-to-left languages.',
    icon: 'comment',
  },
  {
    id: 'responsive',
    title: 'Responsive',
    description: 'Components fit the space they are given, from a phone to a wide screen.',
    icon: 'device',
  },
  {
    id: 'themes',
    title: 'Light and dark',
    description: 'Every look comes in light and dark, and can follow the device.',
    icon: 'mode-dark',
  },
  {
    id: 'no-build',
    title: 'No build needed',
    description: 'A plain HTML page can use the components from a script tag.',
    icon: 'code',
  },
  {
    id: 'bundles',
    title: 'Small bundles',
    description: 'What a product ships is measured against budgets.',
    icon: 'download',
  },
]

/** The same features with no icon roles. */
const PLAIN = FEATURES.map(({ id, title, description }) => ({ id, title, description }))

/** The first three features, two of them with a page of their own. */
const LINKED = FEATURES.slice(0, 3).map((feature, at) =>
  at === 1 ? feature : { ...feature, href: `#${feature.id}` },
)

/** A long title, an unbroken word and a long description beside short ones, and one mark missing. */
const LONG = [
  {
    id: 'long',
    title: 'Internationalisation, localisation and right-to-left layouts in every component',
    description:
      'Every word a component shows can be replaced with yours, every number and date is written in the reader’s own convention, and every layout flips for Arabic, Hebrew and Persian without a line of code from you.',
    icon: 'comment',
  },
  {
    id: 'unbroken',
    title: 'Supercalifragilisticexpialidociously',
    description: 'A word longer than its column breaks rather than widening it.',
  },
  { id: 'short', title: 'Typed', description: 'A wrong value shows as you write it.', icon: 'code-block' },
]

/**
 * FeatureGrid (`design/components/feature-grid.md`): what a product offers, as
 * a grid of short points under a public page's Hero. Each feature is a heading
 * and a sentence or two, with a decorative mark above them, and a title that
 * is a link where the feature has `href`. A link's click that would navigate
 * this tab goes to the caller's `navigate` when it listens, and otherwise to
 * the application's navigation when one is given (`link.md` §Routing). An empty
 * grid renders nothing.
 */
export default describeMember({
  member: 'FeatureGrid',
  dir: 'structure',
  recipe: 'structure/feature-grid',
  types: {
    FeatureGridColumns: "NonNullable<FeatureGridProps['columns']>",
    FeatureGridHeadingLevel: "NonNullable<FeatureGridProps['headingLevel']>",
    FeatureGridItem:
      '{ id: string; title: string; description: string; icon?: IconRole; href?: string }',
  },
  defaults: { columns: '3', headingLevel: '2' },
  derived: {
    navigatesHere: NAVIGATES_HERE,
    // The caller's `navigate` routes the click; without one, the application's navigation,
    // given once to the application provider (`appNavigation`), read when the click comes; with
    // neither, the browser follows the link.
    route:
      "(click: MouseEvent, href: string | undefined): void => { if (href === undefined || !navigatesHere(click)) return; if (listening.navigate) { click.preventDefault(); emit('navigate', href); return } if (appNavigation() === undefined) return; click.preventDefault(); appNavigation()?.(href) }",
  },
  // The spec's `agent` fence. A choice is a feature with a link, by the feature's own id, and
  // `choose` presses that feature's link. Its element is the list only while a feature links,
  // so a grid with no link is not listed.
  agent: {
    on: 'list',
    element: 'features.some((featureEntry) => featureEntry.href !== undefined) ? list : null',
    state: {
      items:
        'features.filter((featureEntry) => featureEntry.href !== undefined).map((featureEntry) => ({ id: featureEntry.id, label: featureEntry.title }))',
    },
    actions: {
      choose: {
        argument: 'id',
        run: `(() => {
          const featureAt = features.findIndex((featureEntry) => featureEntry.id === value && featureEntry.href !== undefined)
          if (featureAt < 0) throw new Error('No feature with a link has the id "' + value + '".')
          agentPress(list?.children[featureAt]?.querySelector('a') ?? null)
        })()`,
      },
    },
  },
  template: cond('features.length > 0', [
    el(
      'ul',
      {
        ref: 'list',
        class: ['root'],
        // WebKit drops a list's role from a `<ul>` drawn with no markers.
        attrs: {
          role: lit('list'),
          'data-columns': 'String(columns)',
          ...identity('FeatureGrid'),
        },
      },
      [
        each(
          'features',
          'feature',
          'feature.id',
          [
            el('li', { part: 'feature', class: ['feature'] }, [
              // Decorative: the title says what the point is.
              cond('feature.icon !== undefined', [
                el(
                  'span',
                  { part: 'mark', class: ['mark'], attrs: { 'aria-hidden': lit('true') } },
                  [member('Icon', { name: 'feature.icon', size: lit('lg') })],
                ),
              ]),
              el('div', { part: 'copy', class: ['copy'] }, [
                el(
                  // The element and the level are the same number, as on Heading.
                  { expr: "headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'" },
                  { part: 'title', class: ['title'] },
                  [
                    cond(
                      'feature.href === undefined',
                      [text('feature.title')],
                      [
                        el(
                          'a',
                          {
                            part: 'link',
                            class: ['link'],
                            attrs: { href: 'feature.href' },
                            on: { click: run('route($event, feature.href)') },
                          },
                          [text('feature.title')],
                        ),
                      ],
                    ),
                  ],
                ),
                el('p', { part: 'description', class: ['description'] }, [
                  text('feature.description'),
                ]),
              ]),
            ]),
          ],
        ),
      ],
    ),
  ]),
  states: [
    {
      name: 'three across — six features with marks',
      props: { features: FEATURES },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'two across',
      props: { features: FEATURES.slice(0, 4), columns: 2 },
      expect: { 'data-columns': '2' },
    },
    {
      name: 'four across',
      props: { features: FEATURES, columns: 4 },
      expect: { 'data-columns': '4' },
    },
    {
      name: 'no marks — no row is drawn for them',
      props: { features: PLAIN },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'features that link — a read one between them',
      props: { features: LINKED },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'long copy and a missing mark',
      props: { features: LONG },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'titles at level 3',
      props: { features: FEATURES.slice(0, 3), headingLevel: 3 },
      expect: { 'data-columns': '3' },
    },
    {
      name: 'empty — the page leaves the section out',
      props: { features: [] },
      rendersNothing: true,
    },
  ],
})
