import type { ComponentType } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { InsertPanel } from './InsertPanel'

/**
 * Insert in the design panel's Screen view, before the blocks: an entry of `SCREEN_VIEW_PARTS`
 * (`shell/start-parts.ts`), which draws its heading.
 */
export const INSERT_PART: { id: string; title: string; Part: ComponentType<StudioSlotProps> } = {
  id: 'insert',
  title: 'Insert',
  Part: InsertPanel,
}
