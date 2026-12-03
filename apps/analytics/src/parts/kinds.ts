import type { IconRole } from '@polymorph/react-ui'

import type { ReportKind } from '../logic/reports'

/** The icon each kind of report wears in a list, a menu and the palette. */
export const KIND_ICON: Record<ReportKind, IconRole> = {
  trend: 'ledger',
  funnel: 'filter',
  retention: 'table',
  breakdown: 'list-bulleted',
  distribution: 'sort',
  scatter: 'location',
  profile: 'model',
}
