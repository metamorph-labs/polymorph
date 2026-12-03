'use client'

import type { ReactNode } from 'react'

import { memberAttr } from '@polymorph/react'
import { routeClick } from '../controls/navigate'

/**
 * Citation's mark when the application routes it (`onNavigate`,
 * `design/components/citation.md`): a link that opens its source in this tab,
 * where a click the browser would follow goes to the application's router
 * instead (`routeClick`, `link.md` §Routing), and every other click stays the
 * browser's. It is a module of its own, with the client directive its click
 * handler needs, so a Citation the application does not route stays a server
 * component. `navigate` is the Citation's `onNavigate`.
 */
export function RoutedCitationMark({
  className,
  href,
  label,
  navigate,
  children,
}: {
  className: string | undefined
  href: string
  label: string
  navigate: (href: string) => void
  children: ReactNode
}) {
  return (
    <a
      className={className}
      href={href}
      aria-label={label}
      onClick={routeClick(href, navigate)}
      {...memberAttr('Citation')}
    >
      {children}
    </a>
  )
}
