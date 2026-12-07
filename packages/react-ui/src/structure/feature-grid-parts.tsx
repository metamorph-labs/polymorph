'use client'

import { useRef, type ReactNode } from 'react'

import { agentPress, memberAttr, useAgentMember } from '@polymorph/react'
import { routeClick } from '../controls/navigate'
import styles from '@polymorph/recipes/structure/feature-grid.module.css'
import type { FeatureGridColumns, FeatureGridItem } from './FeatureGrid'

/**
 * The parts of a FeatureGrid with a feature that links. Both need a browser's
 * React: the list registers with the agent registry, and a title's link routes
 * its click. `FeatureGrid.tsx` is the member: it renders the features, and
 * these only for such a grid, so a grid with no link stays a server component.
 */

export function FeatureGridRoot({
  features,
  columns,
  children,
}: {
  features: FeatureGridItem[]
  columns: FeatureGridColumns
  children: ReactNode
}) {
  // The spec's `agent` fence. A choice is a feature with a link, by the feature's own id, and
  // `choose` presses that feature's link, so the routing seam or the browser takes it as a
  // person's press.
  const list = useRef<HTMLUListElement>(null)
  useAgentMember({
    member: 'FeatureGrid',
    element: () => list.current,
    state: () => ({
      items: features
        .filter((feature) => feature.href !== undefined)
        .map((feature) => ({ id: feature.id, label: feature.title })),
    }),
    actions: {
      choose: {
        argument: 'id',
        run: (id) => {
          const at = features.findIndex(
            (feature) => feature.id === id && feature.href !== undefined,
          )
          if (at < 0) throw new Error(`No feature with a link has the id "${id}".`)
          agentPress(list.current?.children[at]?.querySelector<HTMLElement>('a') ?? null)
        },
      },
    },
  })

  return (
    // `role="list"`: WebKit drops a list's role from a `<ul>` drawn with no markers.
    <ul
      ref={list}
      className={styles.root}
      role="list"
      data-columns={String(columns)}
      {...memberAttr('FeatureGrid')}
    >
      {children}
    </ul>
  )
}

/**
 * A linked feature's title: a link drawn at the title's step, in Link's
 * colour and with Link's underline on hover. `navigate` is the grid's
 * `onNavigate`.
 */
export function FeatureGridLink({
  href,
  navigate,
  children,
}: {
  href: string
  navigate: ((href: string) => void) | undefined
  children: string
}) {
  return (
    <a className={styles.link} href={href} onClick={routeClick(href, navigate)}>
      {children}
    </a>
  )
}
