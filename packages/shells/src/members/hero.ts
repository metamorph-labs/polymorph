import {
  cond,
  describeMember,
  el,
  flag,
  fx,
  identity,
  lit,
  member,
  slot,
  text,
  type Node,
} from '../dsl'

const TITLE = 'One vocabulary. Any number of faces.'

const LEDE =
  'Every design decision is made exactly once, referenced everywhere, verified by law, and safely changeable — by people and by agents.'

/** The picture the media entries draw: a data URI, as Card's fixture's pictures are. */
const PICTURE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">' +
      '<rect width="320" height="240" fill="#2f4a6b"/>' +
      '<circle cx="236" cy="84" r="30" fill="#f2c879"/>' +
      '<path d="M0 240V168l80-52 70 64 64-46 106 66v40z" fill="#1c2f47"/>' +
      '</svg>',
  )

/** The picture's Image, at the ratio the picture is drawn at. */
const image = (ratio: number) =>
  fx('Image', {
    src: PICTURE,
    alt: 'A harbour at dusk, seen from the hill above it',
    aspectRatio: ratio,
    fit: 'cover',
  })

/** The title, the lede and the actions: the Hero's rows, or its text part when it has media. */
const TEXT: Node[] = [
  el('h1', { part: 'title', class: ['title'] }, [text('title')]),
  cond('lede !== undefined', [el('p', { part: 'lede', class: ['lede'] }, [text('lede')])]),
  cond('slots.actions', [
    // Centred through Inline's `justify`, so the recipe holds no descendant rule for it.
    member(
      'Inline',
      { gap: '3', wrap: 'true', justify: "align === 'center' ? 'center' : 'start'" },
      { slots: { default: [slot('actions')] } },
    ),
  ]),
]

/**
 * Hero (`design/components/hero.md`): the large title block that opens a page.
 * It renders the page's `<h1>`, so a page has one Hero or one PageHeader.
 * With `media` the title, the lede and the actions are one part and the
 * picture another, which the recipe sets side by side or stacks; without it
 * the Hero draws its rows as it does without the slot.
 */
export default describeMember({
  member: 'Hero',
  dir: 'structure',
  recipe: 'structure/hero',
  types: {
    HeroAlign: "NonNullable<HeroProps['align']>",
  },
  defaults: { align: lit('start') },
  template: el(
    'section',
    {
      class: ['hero'],
      attrs: { 'data-align': 'align', 'data-media': flag('slots.media'), ...identity('Hero') },
    },
    [
      cond(
        'slots.media',
        [
          el('div', { part: 'text', class: ['text'] }, TEXT),
          el('div', { part: 'media', class: ['media'] }, [slot('media')]),
        ],
        TEXT,
      ),
    ],
  ),
  states: [
    {
      name: 'opening moment',
      props: { title: TITLE, lede: LEDE },
      slots: {
        actions: [fx('Button', { variant: 'solid', tone: 'accent', label: 'Browse components' })],
      },
      expect: { 'data-align': 'start' },
    },
    {
      name: 'centered',
      props: { align: 'center', title: TITLE, lede: LEDE },
      slots: {
        actions: [
          fx('Button', { variant: 'solid', tone: 'accent', label: 'Browse components' }),
          fx('Button', { variant: 'ghost', tone: 'neutral', label: 'Read the brief' }),
        ],
      },
      expect: { 'data-align': 'center' },
    },
    { name: 'title alone', props: { title: TITLE }, expect: { 'data-align': 'start' } },
    {
      name: 'with media — the picture beside the text, under it where the Hero is narrow',
      props: { title: TITLE, lede: LEDE },
      slots: {
        actions: [fx('Button', { variant: 'solid', tone: 'accent', label: 'Browse components' })],
        media: [image(4 / 3)],
      },
      expect: { 'data-align': 'start', 'data-media': '' },
    },
    {
      name: 'centered, with media — the picture under the text at every width',
      props: { align: 'center', title: TITLE, lede: LEDE },
      slots: {
        actions: [fx('Button', { variant: 'solid', tone: 'accent', label: 'Browse components' })],
        media: [image(16 / 9)],
      },
      expect: { 'data-align': 'center', 'data-media': '' },
    },
  ],
})
