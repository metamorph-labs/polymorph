'use client'

import { PageHeader } from '../structure/PageHeader'
import { withRefresh } from '../structure/page-header-parts'
import type { DashboardProps } from './Dashboard'

/**
 * Dashboard's header (`design/archetypes/dashboard.md`): its PageHeader, with
 * the way back and the Refresh control after the actions. It is a client
 * module, because it hands `onBack` to the PageHeader and `onRefresh` to the
 * Refresh control; `Dashboard.tsx` carries no `'use client'`, so a server
 * component reads `Dashboard.Panel` from it.
 */
export function DashboardHeader({
  title,
  titleEdit,
  backLabel,
  onBack,
  description,
  actions,
  onRefresh,
  refreshing = false,
  refreshLabel = 'Refresh',
}: Omit<DashboardProps, 'stats' | 'primary' | 'secondary'>) {
  return (
    <PageHeader
      title={title}
      backLabel={backLabel}
      onBack={onBack}
      titleEdit={titleEdit}
      description={description}
      actions={withRefresh(actions, onRefresh, refreshing, refreshLabel)}
    />
  )
}
