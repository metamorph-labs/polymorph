'use client'

import { memberAttr } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/testimonial.module.css'
import { Link } from '../controls/Link'
import { Rating } from '../controls/Rating'
import { Avatar } from './Avatar'

/**
 * One customer's words and who said them, on a public page
 * (`design/components/testimonial.md`). It holds the quote, the person's name, their role,
 * and, when the product has them, their picture, their rating and a link to where they said
 * it.
 *
 * It is not a ChatMessage or a CommentThread entry: those are messages in a
 * conversation the reader takes part in, and a testimonial is a quotation a
 * product shows. A wall of them is a Grid or a Carousel of Testimonials; there
 * is no second member for it.
 *
 * Content, not a surface, as Stat is: a wall of testimonials puts each in a
 * Card. The member is a client module because it hands the router and the
 * rating's words, both functions, to the members it draws.
 */

export interface TestimonialProps {
  /** The customer's words, without quotation marks: the member draws it as a quotation. */
  quote: string
  /** Who said it. */
  name: string
  /** Their title and company, as one line: "Head of design, Relay". */
  role?: string
  /** Their picture, drawn through Avatar beside the name. Absent, no mark is drawn. */
  src?: string
  /** Their score, from 0 to 5, drawn through Rating's shown form above the quote. */
  rating?: number
  /** Where they said it: the name becomes a link to it. */
  href?: string
  /**
   * The app's router, for `href`, as on Link (`link.md` §Routing): a click that would navigate
   * this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
  /**
   * The rating's spoken sentence, from its value and its most, both written as numerals in the
   * page's language; default "Rating: 5 out of 5". The localization seam.
   */
  ratingLabel?: (value: string, max: string) => string
}

/** The rating's sentence when the product gives none: Rating's own, with "Rating" as its name. */
const RATING_LABEL = (value: string, max: string) => `Rating: ${value} out of ${max}`

/** A shown rating draws no mark a person presses, so its marks' names are never read. */
const MARK = (_value: number, numeral: string) => numeral

export function Testimonial({
  quote,
  name,
  role,
  src,
  rating,
  href,
  onNavigate,
  ratingLabel = RATING_LABEL,
}: TestimonialProps) {
  return (
    <figure className={styles.root} {...memberAttr('Testimonial')}>
      {rating === undefined ? null : (
        <Rating
          readOnly
          size="sm"
          value={rating}
          // Rating's sentence is the whole of `ratingLabel`, so the name it starts with is not
          // read; the person's name is the one the rating is about.
          label={name}
          messages={{ mark: MARK, shown: (_name, value, max) => ratingLabel(value, max) }}
        />
      )}
      <blockquote className={styles.quote}>
        <p className={styles.words}>{quote}</p>
      </blockquote>
      <figcaption className={styles.caption}>
        {/* Beside the name, so the name names it and the picture is hidden from a screen
            reader. Without a picture there is no mark: initials would repeat the name. */}
        {src === undefined ? null : <Avatar name={name} src={src} size="md" />}
        <span className={styles.who}>
          <span className={styles.name}>
            {href === undefined ? (
              name
            ) : (
              <Link variant="standalone" href={href} onNavigate={onNavigate}>
                {name}
              </Link>
            )}
          </span>
          {role === undefined ? null : <span className={styles.role}>{role}</span>}
        </span>
      </figcaption>
    </figure>
  )
}
