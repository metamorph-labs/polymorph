import { cond, describeMember, el, emit, identity, lit, member, text, type Node } from '../dsl'

const QUOTE =
  'We moved our whole product onto it in a week, and nobody has argued about a margin since.'

/** A picture that is part of the page, so the fixture never waits on the network. */
const PICTURE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"%3E%3Crect width="8" height="8" fill="%23b4c6d8"/%3E%3Ccircle cx="4" cy="3" r="1.6" fill="%23f4f6f8"/%3E%3Cpath d="M1 8a3 3 0 0 1 6 0z" fill="%23f4f6f8"/%3E%3C/svg%3E'

const LONG_QUOTE =
  'Before, every team had its own idea of what a button was, and every review turned into an argument about spacing. Now the argument is over before it starts, our designers spend their time on the problems our customers actually have, and the product finally looks like one product from the sign-in page to the last settings screen.'

/**
 * The name as a Link to where it was said. The Link is handed the caller's router only while
 * the caller listens for `navigate`, so without one the Link takes the application's navigation
 * or leaves the click to the browser, as its own seam does.
 */
const nameLink = (routes: boolean): Node =>
  member(
    'Link',
    { variant: lit('standalone'), href: 'href' },
    {
      ...(routes ? { on: { navigate: emit('navigate', { args: ['$event'] }) } } : {}),
      slots: { default: [text('name')] },
    },
  )

/**
 * Testimonial (`design/components/testimonial.md`): one customer's words and
 * who said them, as a figure whose quotation is a blockquote and whose caption
 * names the person. A rating is Rating's shown form above the quote; a picture
 * is an Avatar beside the name, and without one no mark is drawn; with `href`
 * the name is a Link to where they said it.
 */
export default describeMember({
  member: 'Testimonial',
  dir: 'structure',
  recipe: 'structure/testimonial',
  defaults: {
    ratingLabel: '(value: string, max: string) => `Rating: ${value} out of ${max}`',
  },
  derived: {
    // Rating's sentence is the whole of `ratingLabel`, so the name it starts with is not read; a
    // shown rating draws no mark a person presses, so its marks' names are never read either.
    ratingMessages:
      '({ mark: (_markValue: number, markNumeral: string) => markNumeral, shown: (_shownName: string, shownValue: string, shownMax: string) => ratingLabel(shownValue, shownMax) })',
  },
  template: el(
    'figure',
    { part: 'root', class: ['root'], attrs: { ...identity('Testimonial') } },
    [
      cond('rating !== undefined', [
        member('Rating', {
          readOnly: 'true',
          size: lit('sm'),
          value: 'rating',
          label: 'name',
          messages: 'ratingMessages',
        }),
      ]),
      el('blockquote', { part: 'quote', class: ['quote'] }, [
        el('p', { part: 'words', class: ['words'] }, [text('quote')]),
      ]),
      el('figcaption', { part: 'caption', class: ['caption'] }, [
        // Beside the name, so the name names it and the picture is hidden from a screen reader.
        // Without a picture there is no mark: initials would repeat the name.
        cond('src !== undefined', [
          member('Avatar', { name: 'name', src: 'src', size: lit('md') }),
        ]),
        el('span', { part: 'who', class: ['who'] }, [
          el('span', { part: 'name', class: ['name'] }, [
            cond(
              'href === undefined',
              [text('name')],
              'listening.navigate',
              [nameLink(true)],
              [nameLink(false)],
            ),
          ]),
          cond('role !== undefined', [
            el('span', { part: 'role', class: ['role'] }, [text('role')]),
          ]),
        ]),
      ]),
    ],
  ),
  states: [
    {
      name: 'a quote with its author',
      props: { quote: QUOTE, name: 'Ada Okonkwo', role: 'Head of design, Relay', src: PICTURE },
    },
    {
      name: 'with a rating',
      props: {
        quote: QUOTE,
        name: 'Ada Okonkwo',
        role: 'Head of design, Relay',
        src: PICTURE,
        rating: 5,
      },
    },
    {
      name: 'linked to its source',
      props: {
        quote: QUOTE,
        name: 'Ada Okonkwo',
        role: 'Head of design, Relay',
        href: '#case-study',
      },
    },
    {
      name: 'the name alone — no picture, role, rating or link',
      props: { quote: QUOTE, name: 'Ada Okonkwo' },
    },
    {
      name: 'long copy',
      props: {
        quote: LONG_QUOTE,
        name: 'Maximiliana Oyelaran-Featherstonehaugh',
        role: 'Vice president of product design and research, Northwind Logistics International',
        src: PICTURE,
        rating: 4.5,
      },
    },
  ],
})
