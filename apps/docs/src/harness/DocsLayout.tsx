import { useEffect, useRef, type ReactNode } from 'react'

import styles from './docs-layout.module.css'

/**
 * The layout of the reference pages, the components and the guides: the section's list down the
 * start, the page, and what is on the page down the end. The list and the contents stay in view
 * while the page scrolls. Each is drawn only where the region has room for it
 * (`docs-layout.module.css`); `compact` is drawn where the list is not, for the links a narrow
 * page keeps in its place.
 *
 * The route gives the layout the region with the shell's `'full'` content layout, and the
 * layout brings the page's padding.
 */
export function DocsLayout({
  navLabel,
  nav,
  aside,
  compact,
  children,
}: {
  /** The name of the list's navigation landmark. */
  navLabel: string
  nav: ReactNode
  aside?: ReactNode
  compact?: ReactNode
  children: ReactNode
}) {
  const list = useRef<HTMLElement>(null)

  // The current page's entry is brought into the list's view when the page opens, without
  // scrolling the page itself.
  useEffect(() => {
    const element = list.current
    const current = element?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!element || !current) return
    const top =
      current.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop
    const hidden =
      top < element.scrollTop ||
      top + current.offsetHeight > element.scrollTop + element.clientHeight
    if (hidden) element.scrollTop = top - element.clientHeight / 3
  })

  return (
    <div className={styles.layout} data-aside={aside === undefined ? undefined : ''}>
      <nav ref={list} className={styles.nav} aria-label={navLabel}>
        {nav}
      </nav>
      <div className={styles.main}>
        {compact === undefined ? null : <div className={styles.compact}>{compact}</div>}
        {children}
      </div>
      {aside === undefined ? null : <div className={styles.aside}>{aside}</div>}
    </div>
  )
}

/** A band that stays at the top of the page while the page scrolls under it. */
export function StickyBand({ children }: { children: ReactNode }) {
  return <div className={styles.sticky}>{children}</div>
}
