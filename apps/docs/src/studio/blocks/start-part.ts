import type { ComponentType } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { BlocksList } from './BlocksList'

/**
 * The project's blocks in the design panel's Screen view, after the layers: an entry of
 * `SCREEN_VIEW_PARTS` (`shell/start-parts.ts`), which draws its heading.
 */
export const BLOCKS_PART: { id: string; title: string; Part: ComponentType<StudioSlotProps> } = {
  id: 'blocks',
  title: 'Blocks',
  Part: BlocksList,
}
