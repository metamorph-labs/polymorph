import { memberAttr } from '@polymorph/react'

import { HoverCard } from '../overlays/HoverCard'
import styles from '@polymorph/recipes/ai/citation.module.css'
import { RoutedCitationMark } from './citation-mark'
import type { CitationSource } from './sources'

/**
 * An inline numbered link to a source, with a hover preview
 * (`design/components/citation.md`). It is the `[1]` after a sentence,
 * pointing to the page that supports it.
 *
 * Citation is a smaller relative of Link. A Link is a word in the sentence. A
 * Citation is a mark after the sentence, numbered so it can be found in the
 * SourceList below the reply. It is not a footnote, because nothing jumps
 * within the page and the destination is the source itself. It is not a
 * Badge, because a badge is read-only, and a source the reader cannot open is
 * an assertion, not a citation.
 *
 * The preview is HoverCard's and follows its never-load-bearing law: the card
 * holds nothing the link's destination does not. The mark is a real `<a>` to
 * the source, so a touch reader without a preview loses only a quick look,
 * and a keyboard reader gets the card on focus.
 *
 * A source inside the application is followed as a Link is: with
 * `onNavigate`, the mark opens in this tab and a click the browser would follow
 * goes to the application's router (`link.md` §Routing).
 *
 * No `'use client'` directive, because this has no hook or handler of its
 * own. HoverCard has both, and so does the routed mark (`RoutedCitationMark`).
 * A server component can pass a source; `onNavigate` is a function, which only
 * a client component can pass.
 */

export interface CitationProps {
  /** The mark's one-based number in the reply's SourceList. */
  index: number
  /** The source the mark refers to, whose `href` is the link target. */
  source: CitationSource
  /**
   * The routing seam, as Link's (`link.md` §Routing): given, the mark opens its source in this
   * tab, and a click the browser would follow there calls it with the source's `href` in place
   * of the browser's navigation. Without it, the mark opens the source in a new tab.
   */
  onNavigate?: (href: string) => void
}

export function Citation({ index, source, onNavigate: navigate }: CitationProps) {
  // A source with no address draws the number alone, as text: nothing opens, and a preview
  // needs a control to open from. The SourceList under the reply holds its title and passage.
  if (source.href === undefined) {
    return (
      <span className={styles.mark} {...memberAttr('Citation')}>
        {index}
      </span>
    )
  }

  return (
    <HoverCard
      content={
        <span className={styles.preview}>
          <span className={styles.previewTitle}>{source.title}</span>
          {source.domain === undefined ? null : (
            <span className={styles.previewDomain}>{source.domain}</span>
          )}
          {source.snippet === undefined ? null : (
            <span className={styles.previewSnippet}>{source.snippet}</span>
          )}
        </span>
      }
    >
      {/* The visible text is the number. The accessible name is the number
          and the title together, so a list of citations is not a list of bare
          numbers. Unrouted, it opens in a new tab with the safe `rel`, as
          Link's `external` does, because a source is another site and the
          reply must still be open when the reader returns. */}
      {navigate === undefined ? (
        <a
          className={styles.mark}
          href={source.href}
          target="_blank"
          rel="noreferrer"
          aria-label={`${index}. ${source.title}`}
          {...memberAttr('Citation')}
        >
          {index}
        </a>
      ) : (
        <RoutedCitationMark
          className={styles.mark}
          href={source.href}
          label={`${index}. ${source.title}`}
          navigate={navigate}
        >
          {index}
        </RoutedCitationMark>
      )}
    </HoverCard>
  )
}
