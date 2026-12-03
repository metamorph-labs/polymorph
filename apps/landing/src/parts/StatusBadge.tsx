import { Badge, type BadgeTone } from '@polymorph/react-ui'

import type { InvoiceState } from '../data/types'
import { APP } from '../words/app'

const TONES: Record<InvoiceState, BadgeTone> = {
  draft: 'neutral',
  sent: 'info',
  overdue: 'danger',
  paid: 'success',
}

/** An invoice's state as a word in its tone. */
export function StatusBadge({ state }: { state: InvoiceState }) {
  return <Badge tone={TONES[state]}>{APP.status[state]}</Badge>
}
