import type { ReactNode } from 'react'

import { Card } from '../structure/Card'
import { DashboardRoot, type DashboardProps } from './dashboard-parts'

/**
 * The overview screen (`design/archetypes/dashboard.md`).
 *
 * It is deliberately not a widget canvas. The regions are named and fixed. A
 * product that needs free-form layout needs the deferred builder, not an
 * archetype, because an archetype with a negotiable layout is not an
 * archetype. The root is `dashboard-parts.tsx`'s, a client module, because it
 * hands `onBack` and `onRefresh` to its header; this module attaches the Panel.
 */

export type { DashboardProps } from './dashboard-parts'

export interface DashboardPanelProps {
  /** Rendered as an `h2` with the system's section-heading recipe. */
  title?: string
  children: ReactNode
}

/**
 * A named region. It is part of the archetype, because naming a region should
 * be built in, not improvised. Its title is Card's `title`, so the
 * section-heading recipe is written once, in Card's recipe.
 */
function Panel({ title, children }: DashboardPanelProps) {
  return <Card title={title}>{children}</Card>
}

/**
 * The member, in a module without `'use client'`, so a server component can
 * read `Dashboard.Panel` from it. A client module's export reaches a server
 * component as a reference with no properties, so a part attached there is
 * `undefined` on a server. The root is the client module's own export
 * (`dashboard-parts.tsx`), and this function only renders it.
 */
export function Dashboard(props: DashboardProps) {
  return <DashboardRoot {...props} />
}
Dashboard.Panel = Panel
