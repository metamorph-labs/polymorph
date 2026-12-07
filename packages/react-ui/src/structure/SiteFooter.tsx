'use client'

import { useId, useRef, type ReactNode } from 'react'

import { routeClick } from '../controls/navigate'
import { agentPress, memberAttr, useAgentMember } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/site-footer.module.css'

/**
 * The foot of a public site's pages: the brand, columns of links and a closing row
 * (`design/components/site-footer.md`). The closing row holds the copyright line and a few
 * links such as privacy and terms.
 *
 * It is not an application's foot. AppShell has none, because a working screen ends where its
 * content does, and an account's links are in its rail. It is not a SectionNav either: the
 * columns are the site's map, not the sibling pages of one section, and none is current.
 *
 *  - **Each column is a navigation named by its heading,** so a screen reader lists them by
 *    name. The heading's level is the caller's, as a Card's is.
 *  - **The columns reflow by the footer's own width:** one row of them, then two, then one, by
 *    container queries.
 */

/** A link in a column or in the closing row. */
export interface SiteFooterLink {
  id: string
  label: string
  href: string
}

/** A column of links under a heading. */
export interface SiteFooterColumn {
  id: string
  /** The heading, which also names the column's navigation. */
  title: string
  links: SiteFooterLink[]
}

export type SiteFooterHeadingLevel = 2 | 3 | 4

export interface SiteFooterProps {
  /** The site's name: the brand's words and the name of its link home. Without it, no brand. */
  name?: string
  /** The home page's address, which the brand links to. */
  home?: string
  /** The site's mark, drawn before the name. Decorative: the name names the link. */
  mark?: ReactNode
  /** A short line under the brand that says what the site is. */
  tagline?: string
  /** The columns of links, in the order drawn. */
  columns?: SiteFooterColumn[]
  /** The closing row's line: the copyright, the licence. */
  note?: string
  /** The closing row's links: privacy, terms, cookies. */
  legal?: SiteFooterLink[]
  /** A control at the closing row's end: a ModeSwitch, a language Select. */
  end?: ReactNode
  /** The columns' headings' element. It sets the outline and never the look. */
  headingLevel?: SiteFooterHeadingLevel
  /**
   * The app's router, for the brand and every link (`link.md` §Routing): a click that would
   * navigate this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
}

export function SiteFooter({
  name,
  home = '/',
  mark,
  tagline,
  columns = [],
  note,
  legal = [],
  end,
  headingLevel = 2,
  onNavigate,
}: SiteFooterProps) {
  const uid = useId()
  const root = useRef<HTMLElement>(null)
  const Heading = headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'
  const links = [...columns.flatMap((column) => column.links), ...legal]
  const top = name !== undefined || columns.length > 0
  const bottom = note !== undefined || legal.length > 0 || end !== undefined

  // The spec's `agent` fence. A link is a choice by its id, the columns' and then the closing
  // row's, in the order drawn; following one presses it, so `onNavigate` or the browser takes it.
  useAgentMember({
    member: 'SiteFooter',
    element: () => root.current,
    state: () => ({ links: links.map((link) => ({ id: link.id, label: link.label })) }),
    actions: {
      choose: {
        argument: 'id',
        run: (id) =>
          agentPress(
            root.current?.querySelectorAll<HTMLElement>('[data-site-footer-part="link"]')[
              links.findIndex((link) => link.id === id)
            ],
          ),
      },
    },
  })

  const anchor = (link: SiteFooterLink) => (
    <a
      className={styles.link}
      href={link.href}
      data-site-footer-part="link"
      onClick={routeClick(link.href, onNavigate)}
    >
      {link.label}
    </a>
  )

  return (
    <footer ref={root} className={styles.root} {...memberAttr('SiteFooter')}>
      <div className={styles.inner}>
        {top ? (
          <div className={styles.top}>
            {name === undefined ? null : (
              <div className={styles.brand}>
                <a className={styles.home} href={home} onClick={routeClick(home, onNavigate)}>
                  {/* The name names the link, so the mark beside it is hidden from assistive
                      technology, as a decorative picture is. */}
                  {mark === undefined ? null : (
                    <span className={styles.mark} aria-hidden="true">
                      {mark}
                    </span>
                  )}
                  <span className={styles.name}>{name}</span>
                </a>
                {tagline === undefined ? null : <p className={styles.tagline}>{tagline}</p>}
              </div>
            )}

            {columns.length === 0 ? null : (
              <div className={styles.columns}>
                {columns.map((column, index) => (
                  <nav
                    key={column.id}
                    className={styles.column}
                    aria-labelledby={`${uid}-column-${index}`}
                    data-site-footer-part="column"
                  >
                    <Heading id={`${uid}-column-${index}`} className={styles.title}>
                      {column.title}
                    </Heading>
                    <ul className={styles.list}>
                      {column.links.map((link) => (
                        <li key={link.id} className={styles.entry}>
                          {anchor(link)}
                        </li>
                      ))}
                    </ul>
                  </nav>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {bottom ? (
          <div className={styles.bottom}>
            {note === undefined ? null : <p className={styles.note}>{note}</p>}
            {legal.length === 0 ? null : (
              <ul className={styles.legal}>
                {legal.map((link) => (
                  <li key={link.id} className={styles.entry}>
                    {anchor(link)}
                  </li>
                ))}
              </ul>
            )}
            {end === undefined ? null : <div className={styles.end}>{end}</div>}
          </div>
        ) : null}
      </div>
    </footer>
  )
}
