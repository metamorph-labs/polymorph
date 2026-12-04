import {
  cond,
  describeMember,
  el,
  flag,
  fx,
  identity,
  lit,
  node,
  run,
  slot,
  text,
  type FixtureChild,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

/** The React fixture's `Content`: two badges and a line of prose, composed in a Stack. */
const content: readonly FixtureChild[] = [
  fx(
    'Stack',
    { gap: 3 },
    {
      default: [
        fx(
          'Inline',
          { gap: 2 },
          {
            default: [
              fx('Badge', { tone: 'accent' }, { default: ['Open'] }),
              fx('Badge', {}, { default: ['Billing'] }),
            ],
          },
        ),
        {
          element: 'p',
          children: ['A card is a bounded surface. What goes in it composes freely.'],
        },
      ],
    },
  ),
]

/** The media's pictures, as the React fixture draws them: data URIs, each with its own size. */
const svg = (fill: string, sun: string) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' +
      `<rect width="320" height="180" fill="${fill}"/>` +
      `<circle cx="236" cy="64" r="26" fill="${sun}"/>` +
      '<path d="M0 180V126l80-40 70 50 64-36 106 52v28z" fill="#1c2f47"/>' +
      '</svg>',
  )

const PICTURES = [
  { id: 'harbour', label: 'Harbour', src: svg('#2f4a6b', '#f2c879'), alt: 'A harbour at dusk' },
  { id: 'ridge', label: 'Ridge', src: svg('#3d5a3a', '#e9e2c4'), alt: 'A pine ridge at noon' },
  { id: 'cliffs', label: 'Cliffs', src: svg('#6b3a2f', '#f6d6a8'), alt: 'Red cliffs at sunset' },
]

const RATIO = 16 / 9

const picture = (at: number) =>
  fx('Image', {
    src: PICTURES[at]?.src,
    alt: PICTURES[at]?.alt,
    aspectRatio: RATIO,
    fit: 'cover',
  })

/** A record's measure, as the React fixture draws it. */
const load = fx('Meter', { label: 'Load', value: 6, max: 8, valueText: '6 of 8 issues' })

/** A name and a line with no break in them, to show that the header never widens the card. */
const LONG_NAME = 'quarterly-reconciliation-of-the-eu-west-production-ledgers-and-their-archives'
const LONG_LINE = `Owned by the finance platform team; ${LONG_NAME}-0001-of-0042`

/** The title. A record's title is its name, so it takes the name's class over the overline's. */
const title = cond('title !== undefined', [
  el(
    // The element and the level are the same number, as on Heading.
    { expr: "headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'" },
    {
      part: 'title',
      class: ['title', { name: 'name', when: 'record' }, { name: 'alone', when: 'alone' }],
      attrs: { id: 'titleId' },
    },
    [text('title')],
  ),
])

/**
 * Before the children: the header row when the card has one of its parts, in the order
 * List.Item draws them (the mark, the name over its line, the part at the row's end), else the
 * title alone.
 */
const heading = cond(
  'headed',
  [
    el(
      'div',
      {
        part: 'header',
        class: ['header', { name: 'alone', when: 'alone' }],
        attrs: { 'data-card-part': lit('header') },
      },
      [
        cond('slots.leading', [
          el(
            'div',
            { part: 'leading', class: ['leading'], attrs: { 'data-card-part': lit('leading') } },
            [slot('leading')],
          ),
        ]),
        el('div', { part: 'text', class: ['text'] }, [
          title,
          cond('description !== undefined', [
            el(
              'p',
              {
                part: 'description',
                class: ['description'],
                attrs: { 'data-card-part': lit('description') },
              },
              [text('description')],
            ),
          ]),
        ]),
        cond('slots.trailing', [
          el(
            'div',
            { part: 'trailing', class: ['trailing'], attrs: { 'data-card-part': lit('trailing') } },
            [slot('trailing')],
          ),
        ]),
      ],
    ),
  ],
  [title],
)

/** Last child, so it paints over the content without a z-index: one tab stop and one name. */
const cover = cond('href !== undefined', [
  el('a', {
    part: 'cover',
    ref: 'cover',
    class: ['cover'],
    attrs: { href: 'href', 'aria-label': 'label' },
    on: { click: run('route($event)') },
  }),
])

/**
 * The development warnings React's Card gives, word for word (`card.md`): a control under a
 * linked card's cover, which the cover makes unreachable, and a Card inside another Card's
 * surface or a ListPage's panelled body. They read the DOM, because the control or the outer
 * surface is usually several members away.
 */
const COVERED =
  'Card: a linked card contains interactive content the stretched link covers, so it cannot be reached. A card needing both a navigation and inner controls is a composition problem — split them.'
const IN_CARD =
  'Card: a Card is inside another Card. Cards do not nest: two surfaces of one value hide which plane the reader is on. Group inside a Card with a Stack, or make the inner region its own section of the screen.'
const IN_PANEL =
  'Card: a Card is inside a ListPage’s body panel, which is Card’s own surface. Cards do not nest. For a collection of Cards, give the ListPage body="bare", so the Cards sit on the page.'

/** The padding patch's attributes: on the card, or on the body under a media part. */
const padding = (where: string) => ({
  'data-p': `${where} || patch?.p === undefined ? undefined : String(patch.p)`,
  'data-px': `${where} || patch?.px === undefined ? undefined : String(patch.px)`,
  'data-py': `${where} || patch?.py === undefined ? undefined : String(patch.py)`,
})

/**
 * Card (`design/components/card.md`): a bordered surface that groups related content. Its
 * `title` is its one heading, in the section-heading recipe Dashboard.Panel draws, at the
 * element `headingLevel` names; a titled section or article is named by it. A record (a card
 * with `href`, `leading`, `description` or `trailing`) draws its title as a name, and its
 * parts in a header row before the children, as List.Item draws them. `size="sm"` gives the
 * pane inset.
 * A caller that listens for `navigate` gets the cover's clicks that would
 * navigate this tab, with the browser's navigation stopped, and without one the
 * application's navigation does, as for Link (`link.md` §Routing).
 *
 * `media` is a picture at the top, edge to edge: the padding moves to a body
 * under it. In a linked card a media part that holds a control keeps it
 * operable, because the recipe makes the body the cover's containing block,
 * and a press on the media that lands on none of its controls is handed to
 * the cover with its button and modifier keys, so the picture opens the card.
 */
export default describeMember({
  member: 'Card',
  dir: 'structure',
  recipe: 'structure/card',
  // The steps are literals, because the generator imports a foundation type (`SpaceStep`) only
  // where a prop's own type names it.
  types: {
    CardElement: "NonNullable<CardProps['as']>",
    CardHeadingLevel: "NonNullable<CardProps['headingLevel']>",
    CardSize: "NonNullable<CardProps['size']>",

    CardPatch:
      "{ p?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10; px?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10; py?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10; radius?: 'none' | 'sm' | 'md' | 'lg' | 'pill' }",
  },
  defaults: { as: lit('div'), headingLevel: '2', size: lit('md') },
  derived: {
    titleId: '`${uid}-title`',
    // The header row is drawn for its parts; a card with a title alone keeps the title first.
    headed: 'description !== undefined || Boolean(slots.leading) || Boolean(slots.trailing)',
    // A record's title is its name. A linked card is a record, because it opens one thing.
    record: 'href !== undefined || headed',
    // With no children the title or the header has no room under it, so the inset is the same
    // on every side. Read from the slot, because text is a child no selector sees.
    alone: '!slots.default',
    navigatesHere: NAVIGATES_HERE,
    // The cover's click that would navigate this tab is the app's router's.
    route: `(event: MouseEvent): void => { if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
    // A control under the cover, other than the media's, which the cover does not cover.
    coversControls:
      "(): boolean => root !== null && cover !== null && [...root.querySelectorAll('a, button, input, select, textarea, [tabindex]')].some((node) => node !== cover && !(mediaPart?.contains(node) ?? false))",
    // The surface the card sits on, when it is one: another Card, or a ListPage's panelled body.
    surfaceAround:
      "(): 'card' | 'panel' | null => { const outside = root?.parentElement; if (!outside) return null; if (outside.closest('[data-member=\"card\"]')) return 'card'; const panel = outside.closest('[data-list-page-part=\"body\"]'); return panel !== null && panel.parentElement?.getAttribute('data-body') !== 'bare' ? 'panel' : null }",
    // A press on the media that lands on none of its controls is the cover's.
    pressMedia:
      '(event: MouseEvent): void => { const link = cover; if (href === undefined || !link || event.defaultPrevented) return; const control = (event.target as Element).closest(\'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"]\'); if (control !== null && (event.currentTarget as Element).contains(control)) return; link.dispatchEvent(new MouseEvent(\'click\', { bubbles: true, cancelable: true, button: event.button, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey })) }',
  },
  // The spec's `agent` fence. The element is the cover, which only a linked card draws, so a
  // card without `href` is not listed. A press is the cover's own click, so the router gets it
  // through `navigate`, or the browser follows the link, as for a person's click.
  agent: {
    on: 'cover',
    state: {},
    actions: { press: 'agentPress(cover)' },
  },
  effects: [
    {
      watch: 'href',
      run: `devWarning(href !== undefined && coversControls(), ${JSON.stringify(COVERED)})`,
    },
    { run: `devWarning(surfaceAround() === 'card', ${JSON.stringify(IN_CARD)})` },
    { run: `devWarning(surfaceAround() === 'panel', ${JSON.stringify(IN_PANEL)})` },
  ],
  template: el(
    { expr: 'as' },
    {
      ref: 'root',
      class: ['card'],
      attrs: {
        // A titled section or article is named by its title; a div takes no name.
        'aria-labelledby': "title !== undefined && as !== 'div' ? titleId : undefined",
        // The same attribute name Table.Row uses.
        'data-interactive': flag('href !== undefined'),
        'data-size': 'size',
        'data-media': flag('slots.media'),
        // With media the padding is the body's, so the media is edge to edge.
        ...padding('slots.media'),
        'data-radius': 'patch?.radius',
        ...identity('Card'),
      },
    },
    [
      cond(
        'slots.media',
        [
          el(
            'div',
            {
              part: 'media',
              ref: 'mediaPart',
              class: ['media'],
              attrs: { 'data-card-part': lit('media') },
              on: { click: run('pressMedia($event)') },
            },
            [slot('media')],
          ),
          el(
            'div',
            {
              part: 'body',
              class: ['body'],
              attrs: { 'data-card-part': lit('body'), ...padding('!slots.media') },
            },
            [heading, slot(), cover],
          ),
        ],
        [heading, slot(), cover],
      ),
    ],
  ),
  states: [
    { name: 'default', slots: { default: content } },
    {
      name: 'patched padding — rung 3',
      props: { patch: { p: 4 } },
      slots: { default: content },
      expect: { 'data-p': '4' },
    },
    {
      name: 'patched radius — rung 3',
      props: { patch: { radius: 'sm' } },
      slots: { default: content },
      expect: { 'data-radius': 'sm' },
    },
    { name: 'as section', props: { as: 'section' }, slots: { default: content } },
    {
      name: 'titled — one heading, drawn as Dashboard.Panel draws its own',
      props: { title: 'Billing' },
      slots: { default: content },
    },
    {
      name: 'titled section, level 3 — named by its title',
      props: { as: 'section', title: 'Billing', headingLevel: 3 },
      slots: { default: content },
    },
    {
      name: 'a row of them, so the surface reads as one plane',
      many: {
        within: { member: 'Inline', props: { gap: 4, align: 'stretch' } },
        each: [{ slots: { default: content } }, { slots: { default: content } }],
      },
    },
    {
      name: 'linked — one large target, named by its label, without becoming a button',
      props: { href: '#ticket-4182', label: 'Open ticket 4182' },
      slots: { default: content },
      expect: { 'data-interactive': '' },
    },
    {
      name: 'with media — a picture edge to edge at the top, clipped to the corners',
      props: { title: 'Billing' },
      slots: { media: [picture(0)], default: content },
      expect: { 'data-media': '' },
    },
    {
      name: 'a Carousel in a linked card’s media — its controls stay operable',
      props: { href: '#ticket-4182', label: 'Open ticket 4182' },
      slots: {
        media: [
          fx('Carousel', {
            label: 'Photographs',
            previousLabel: 'Previous photograph',
            nextLabel: 'Next photograph',
            slides: PICTURES.map((each, at) => ({
              id: each.id,
              label: each.label,
              content: node(picture(at)),
            })),
          }),
        ],
        default: content,
      },
      expect: { 'data-interactive': '', 'data-media': '' },
    },
    {
      name: 'small — the pane inset, for a card that is one of many',
      props: { size: 'sm' },
      slots: { default: content },
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'a record — a mark, a name, a line under it and a status, then the measure',
      props: { title: 'Priya Raman', description: 'Design lead, Platform' },
      slots: {
        leading: [fx('Avatar', { name: 'Priya Raman' })],
        trailing: [fx('Badge', { tone: 'success' }, { default: ['Available'] })],
        default: [load],
      },
    },
    {
      name: 'a linked record under a picture — the link covers the name and the status',
      props: {
        size: 'sm',
        href: '#album-harbour',
        label: 'Open the album Harbour',
        title: 'Harbour',
        description: '24 photographs',
      },
      slots: {
        media: [picture(0)],
        trailing: [fx('Badge', {}, { default: ['Shared'] })],
      },
      expect: { 'data-interactive': '', 'data-media': '', 'data-size': 'sm' },
    },
    {
      name: 'a record whose name and line are long — they wrap inside the card',
      props: { size: 'sm', title: LONG_NAME, description: LONG_LINE },
      slots: {
        leading: [fx('Avatar', { name: 'Finance Platform' })],
        trailing: [fx('Badge', { tone: 'warning' }, { default: ['Overdue'] })],
      },
    },
    {
      name: 'a record with a control at its end — in a card with no link it takes its own press',
      props: { title: 'Priya Raman', description: 'Design lead, Platform' },
      slots: {
        leading: [fx('Avatar', { name: 'Priya Raman' })],
        trailing: [
          fx('Button', {
            variant: 'ghost',
            tone: 'neutral',
            size: 'sm',
            iconOnly: true,
            icon: 'overflow',
            label: 'More for Priya Raman',
          }),
        ],
        default: [load],
      },
    },
  ],
})
