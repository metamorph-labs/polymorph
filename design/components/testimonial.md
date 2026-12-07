# Testimonial

One customer's words and who said them, on a public page: the quote, the person's name and role,
and, when the product has them, their picture, their rating and a link to where they said it.
It has no substrate: it is a `figure` holding a `blockquote` and a `figcaption`, and it draws
the picture, the rating and the link through Avatar, Rating and Link.

Testimonial is not a `ChatMessage` or a `CommentThread` entry. Those are messages in a
conversation the reader takes part in, with a time and a reply; a testimonial is a quotation a
product shows about itself. It is not a `Card`: it is content with no surface, as Stat is, and a
page that wants one on a surface puts it in a Card. A wall of testimonials is a `Grid` of Cards
that each hold one, or a `Carousel` of them; there is no second member for the wall.

## Anatomy

```
[root — <figure>]
  [Rating, shown]?                 — one image named by a sentence
  [quote — <blockquote>]
    [words — <p>]                  — in the page language's quotation marks
  [caption — <figcaption>]
    [Avatar]?                      — aria-hidden beside the name
    [who]
      [name — text | Link]
      [role]?
```

## API

```ts
interface TestimonialProps {
  quote: string // the customer's words, without quotation marks: the member draws them
  name: string // who said it
  role?: string // their title and company as one line: "Head of design, Relay"
  src?: string // their picture, drawn through Avatar beside the name; absent draws no mark
  rating?: number // their score from 0 to 5, drawn through Rating's shown form above the quote
  href?: string // where they said it: the name becomes a Link to it
  onNavigate?: (href: string) => void // the routing seam (`link.md` §Routing) for `href`
  ratingLabel?: (value: string, max: string) => string // the rating's spoken sentence; default "Rating: 5 out of 5". The localization seam
}
```

`role` is one line of text and not a title and a company, because how the two are joined
("Head of design, Relay", "Head of design at Relay") is the product's language. `rating` is out
of five, Rating's default, because a customer's rating is a score of stars; a product that
rates out of ten draws a Rating of its own beside the words. `ratingLabel` is a function of the
value and the most, as Stat's `sparkLabel` is a function of its label, because the order of the
words is grammar and the sentence comes from the product's catalog. The numerals it receives
are Rating's, written in the page's language.

Without `src` there is no mark: Avatar's initials would repeat the name beside them. A
testimonial is never centred by a prop: a page that centres one testimonial under its Hero
centres the column it sits in.

Attributes: none. Every part is present only when its prop is given.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | column · items start-aligned, so the rating is as wide as its marks · gap `--pm-space-4` · margin 0 |
| rating | `Rating` `readOnly`, `size="sm"`, unchanged |
| quote | margin 0 |
| words | `text.lg` size, line height and tracking in the body slot's family and weight (Hero's lede) · `--pm-text-primary` · margin 0 · a long word breaks · `quotes: auto` with an `open-quote` before and a `close-quote` after, so the marks are the language's own and the member writes no punctuation · on Android, which names no marks for a language, they are two of the app's strings, `“` and `”` by default |
| caption | row · centred · gap `--pm-space-3` |
| Avatar | `Avatar` `md`, no `label`, so it is hidden beside the name |
| who | column |
| name | `text.sm` quartet · `--pm-text-primary` · a long word breaks; with `href`, a `Link` `standalone`, which draws the same step in the accent's text colour |
| role | `text.sm` quartet · `--pm-text-secondary` · a long word breaks |

Right to left, the caption's picture stands at the right of the name, and the quotation marks are
the language's: every rule is a logical property or a flex row.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| a quote with its author | `quote`, `name`, `role`, `src` | a figure, a blockquote, a figcaption |
| with a rating | `rating={5}` | an image named "Rating: 5 out of 5" before the quote |
| linked to its source | `href` | the name is a link |
| the name alone — no picture, role, rating or link | `quote`, `name` | the quote and the caption only |
| long copy | a long quote, a long name, a long role, `rating={4.5}` | everything wraps inside the column |

`requiredSelectors`: none. Every part is a prop's, and the linked name's hover and focus are
Link's own.

There is no loading, disabled, selected or invalid state: a testimonial is content the page
already has.

## Motion

None.

## Icons

None of its own. Rating draws its marks and Link none, because the source opens in this tab.

## A11y

A `figure` whose caption names it, so a screen reader can say who before what. The reading order
is the drawing order: the rating's sentence, the quote, then the name and the role. The quote is
a `blockquote` holding a paragraph, so it is announced as a quotation. The quotation marks are
generated, so they are the language's and are not part of the string a test or a translation
reads.

The picture is Avatar's without a `label`, which is hidden from the accessibility tree, because
the name beside it names the person. The rating is Rating's shown form: one image named by one
sentence. With `href`, the name is a real Link, one tab stop named by the name; without it the
testimonial holds no control and is not focusable.

```contract
role root figure
role quote blockquote
```

## Agent

An agent gets nothing from a Testimonial of its own. The quote, the name and the role are text on
the page, which an agent reads there, and a person operates nothing in the testimonial itself.
The members it draws are listed on their own: a linked name is a Link, which an agent presses as
any Link, and the rating is a Rating, which an agent reads as read-only.
