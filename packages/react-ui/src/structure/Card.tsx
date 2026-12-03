'use client'

import { Children, useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react'

import {
  agentPress,
  memberAttr,
  type RadiusStep,
  type SpaceStep,
  useAgentMember,
} from '@polymorph/react'

import styles from '@polymorph/recipes/structure/card.module.css'
import { routeClick } from '../controls/navigate'

/**
 * A bordered surface that groups related content (`design/components/card.md`).
 *
 * No `variant`: depth belongs to the theme. A per-call "outlined vs elevated"
 * choice would let screens drift apart. An elevated theme's token carries a
 * shadow. A flat theme's is `none`, and the border separates the card.
 *
 * Cards do not nest. Group inside a Card with a Stack or a section, because two
 * nested surfaces at one elevation hide which plane the reader is on. A nested
 * Card warns in development, and so does one in a ListPage's panelled body.
 *
 * `title` is the card's one heading, in the section-heading recipe, so a titled
 * card needs no Dashboard around it. Dashboard.Panel's title is this one.
 * `headingLevel` sets its element and never its look, so the outline can follow
 * the page without the card looking different.
 *
 * A card that stands for one record (a project, a person, an album) is a
 * record: it has `href`, or one of the header's parts List.Item also has
 * (`leading`, `description`, `trailing`). A record's title is its name, drawn
 * in Heading's `md` step, and the parts sit around it in a header row, so the
 * member decides the record's hierarchy and an application does not compose
 * it. A card with a title alone is a section, and its title is the overline.
 *
 * The interactive card is **navigation only**: `href` renders a stretched `<a>`
 * named by `label`, so the whole card is one target without being a button. A
 * card that acts on click is a different member, and selection cards are
 * ChoiceCard. Text in a linked card cannot be drag-selected, because the link
 * covers it. The pattern accepts that cost once. An app with a router passes
 * `onNavigate`, and the cover hands it the clicks that would navigate this tab,
 * as Link does (`navigate.ts`).
 *
 * `media` is a picture at the top of the card, edge to edge and clipped to its
 * corners: an Image, or a Carousel of them. A media part that holds controls
 * stays operable in a linked card. The cover then covers the card's body and
 * not the media, and a press on the media that lands on none of its controls
 * is the cover's click, so the picture still opens the card.
 */

/**
 * An instance patch (exception ladder, rung 3): token names, never lengths,
 * because a patch reassigns a decision.
 */
export interface CardPatch {
  p?: SpaceStep
  px?: SpaceStep
  py?: SpaceStep
  radius?: RadiusStep
}

export type CardElement = 'div' | 'section' | 'article'

/** A title's level: 2 renders `<h2>`, 3 `<h3>`, 4 `<h4>`. Never 1: PageHeader owns the `<h1>`. */
export type CardHeadingLevel = 2 | 3 | 4

/** A card's size: `md` for a page's panel, `sm` for a card that is one of many in a list. */
export type CardSize = 'sm' | 'md'

/**
 * `href` requires `label` at the type level, as in Button's grid, because the
 * covering link has no text of its own. `onNavigate` is typed only with `href`,
 * because a card without a link has nothing to route.
 */
export type CardProps = {
  children?: ReactNode
  /**
   * `md`, the default, has the surface inset, for a panel of a page. `sm` has the pane inset,
   * for a card that is one of many: an issue on a board, a picture in a grid, a person.
   */
  size?: CardSize
  patch?: CardPatch
  as?: CardElement
  /**
   * The card's heading, drawn before the children in the section-heading recipe
   * Dashboard.Panel and SettingsRow.Group use. In a record (a card with `href`, `leading`,
   * `description` or `trailing`) it is the record's name, drawn as a name.
   */
  title?: string
  /** The title's element, `2` by default; it changes the outline, never the look. */
  headingLevel?: CardHeadingLevel
  /** One line under the title that says what the record is: a role, an owner, a place. */
  description?: string
  /** One mark before the title: an Avatar or an Icon. Not a control. */
  leading?: ReactNode
  /**
   * One member at the end of the title's row: a Badge. In a card that is not a link it may be a
   * control, such as a Menu; a linked card's link covers it, as it covers the children.
   */
  trailing?: ReactNode
  /**
   * A picture at the top of the card, edge to edge and clipped to the card's corners: an Image,
   * or a Carousel of them. In a linked card its controls stay operable, and a press on the
   * picture opens the card.
   */
  media?: ReactNode
} & (
  | { href?: undefined; label?: undefined; onNavigate?: undefined }
  | {
      /** The navigation target, rendered as a stretched link over the card. */
      href: string
      /** The navigation's accessible name. */
      label: string
      /**
       * The app's router. A click the browser would follow in this tab calls it with `href` in
       * place of the browser's navigation; a click with a modifier key or another button stays
       * the browser's (`link.md` §Routing).
       */
      onNavigate?: (href: string) => void
    }
)

declare const process: { env: { NODE_ENV?: string } }

/**
 * What a press on the media is a press on: a control of the media's own. A press anywhere else
 * on the media, such as on a picture or a Carousel's viewport, is the cover's.
 */
const PRESSABLE =
  'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"]'

export function Card({
  children,
  size = 'md',
  patch,
  as = 'div',
  title,
  headingLevel = 2,
  description,
  leading,
  trailing,
  media,
  href,
  label,
  onNavigate,
}: CardProps) {
  const root = useRef<HTMLElement | null>(null)
  const cover = useRef<HTMLAnchorElement>(null)
  const mediaPart = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const interactive = href !== undefined
  // The header row is drawn for its parts. A card with a title alone keeps the title as its
  // first child, as a section's.
  const headed = leading !== undefined || description !== undefined || trailing !== undefined
  // A record's title is its name. A linked card is a record, because it opens one thing.
  const record = interactive || headed
  // With no children the title or the header has no room under it, so the card's inset is the
  // same on every side. Read from the children, because text is a child no selector sees.
  const alone = Children.toArray(children).length === 0

  // The spec's `agent` fence. The member's element is the cover, which only a
  // linked card draws, so a card without `href` is not listed. A press is the
  // cover's own click, so `onNavigate` or the browser takes it as a person's.
  useAgentMember({
    member: 'Card',
    element: () => cover.current,
    state: () => ({}),
    actions: { press: () => agentPress(cover.current) },
  })

  /*
   * Development warning: the stretched link covers the surface, so a control
   * under it is unreachable. That needs a different composition, not a z-index.
   * Reads the DOM rather than `children`, because the control is usually nested
   * inside other components. The media's controls are left out: the cover does
   * not cover a media part that holds them. The header's parts are not: the
   * cover covers them, so a control in `trailing` warns as one in the children.
   */
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    if (!interactive || !root.current) return
    const nested = [
      ...root.current.querySelectorAll('a, button, input, select, textarea, [tabindex]'),
    ].filter((node) => node !== cover.current && !mediaPart.current?.contains(node))
    if (nested.length > 0) {
      console.warn(
        'polymorph: Card: a linked card contains interactive content the stretched link ' +
          'covers, so it cannot be reached. A card needing both a navigation and inner ' +
          'controls is a composition problem — split them.',
      )
    }
  }, [interactive, children, media, leading, trailing])

  /*
   * Development warning: cards do not nest (`card.md`). A Card inside another
   * Card's surface, or inside a ListPage's panelled body, which is the same
   * surface, is a box inside a box. Reads the DOM on mount, as the warning
   * above does, because the outer surface is usually several components up. A
   * member in a portal is not inside the surface it was opened from, and the
   * DOM says so.
   */
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    const outside = root.current?.parentElement
    if (!outside) return
    if (outside.closest('[data-member="card"]')) {
      console.warn(
        'polymorph: Card: a Card is inside another Card. Cards do not nest: two surfaces of ' +
          'one value hide which plane the reader is on. Group inside a Card with a Stack, or ' +
          'make the inner region its own section of the screen.',
      )
      return
    }
    const panel = outside.closest('[data-list-page-part="body"]')
    if (panel && panel.parentElement?.getAttribute('data-body') !== 'bare') {
      console.warn(
        'polymorph: Card: a Card is inside a ListPage’s body panel, which is Card’s own ' +
          'surface. Cards do not nest. For a collection of Cards, give the ListPage ' +
          'body="bare", so the Cards sit on the page.',
      )
    }
  }, [])

  const Element = as
  // The element and the level are the same number, as on Heading.
  const Title = headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'
  // A titled section or article is named by its title, which makes a section a
  // region landmark. A div takes no name, so it is not given one.
  const named = title !== undefined && as !== 'div'
  const framed = media !== undefined

  /*
   * A press on the media that lands on none of its controls is the cover's, so
   * the picture opens the card. It reaches here only where the media holds a
   * control, because the cover covers a media part that holds none. The click
   * keeps its button and modifier keys, so the cover's routing reads it as it
   * reads a click of its own.
   */
  function pressMedia(event: MouseEvent<HTMLDivElement>) {
    const link = cover.current
    if (link === null || event.defaultPrevented) return
    const control = (event.target as Element).closest(PRESSABLE)
    if (control !== null && event.currentTarget.contains(control)) return
    link.dispatchEvent(
      new window.MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        button: event.button,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
      }),
    )
  }

  const name =
    title === undefined ? null : (
      <Title
        id={titleId}
        className={[styles.title, record ? styles.name : '', alone ? styles.alone : '']
          .filter(Boolean)
          .join(' ')}
      >
        {title}
      </Title>
    )
  // The header row: the mark, the name over its line, and the part at the row's end, in the
  // order List.Item draws them.
  const heading = headed ? (
    <div
      className={alone ? `${styles.header} ${styles.alone}` : styles.header}
      data-card-part="header"
    >
      {leading === undefined ? null : (
        <div className={styles.leading} data-card-part="leading">
          {leading}
        </div>
      )}
      <div className={styles.text}>
        {name}
        {description === undefined ? null : (
          <p className={styles.description} data-card-part="description">
            {description}
          </p>
        )}
      </div>
      {trailing === undefined ? null : (
        <div className={styles.trailing} data-card-part="trailing">
          {trailing}
        </div>
      )}
    </div>
  ) : (
    name
  )
  // Last child, so it paints over the content without a z-index. One tab stop
  // and one name, and the visible content is still read normally.
  const link = interactive ? (
    <a
      ref={cover}
      className={styles.cover}
      href={href}
      aria-label={label}
      onClick={routeClick(href, onNavigate)}
    />
  ) : null
  const padding = {
    'data-p': patch?.p === undefined ? undefined : String(patch.p),
    'data-px': patch?.px === undefined ? undefined : String(patch.px),
    'data-py': patch?.py === undefined ? undefined : String(patch.py),
  }

  return (
    <Element
      ref={(node: HTMLElement | null) => {
        root.current = node
      }}
      className={styles.card}
      aria-labelledby={named ? titleId : undefined}
      // The same attribute name Table.Row uses.
      data-interactive={interactive ? '' : undefined}
      data-size={size}
      data-media={framed ? '' : undefined}
      // With media the padding is the body's, so the media is edge to edge.
      {...(framed ? {} : padding)}
      data-radius={patch?.radius}
      {...memberAttr('Card')}
    >
      {framed ? (
        <>
          <div
            ref={mediaPart}
            className={styles.media}
            data-card-part="media"
            onClick={interactive ? pressMedia : undefined}
          >
            {media}
          </div>
          <div className={styles.body} data-card-part="body" {...padding}>
            {heading}
            {children}
            {link}
          </div>
        </>
      ) : (
        <>
          {heading}
          {children}
          {link}
        </>
      )}
    </Element>
  )
}
