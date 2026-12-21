import type { ComponentType } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { OneOffsList } from './OneOffsList'

/**
 * The project's one-offs in the design panel's System view, after the system's controls: an entry
 * of `SYSTEM_VIEW_PARTS` (`shell/start-parts.ts`), which draws its heading.
 */
export const ONE_OFFS_PART: { id: string; title: string; Part: ComponentType<StudioSlotProps> } = {
  id: 'one-offs',
  title: 'One-offs',
  Part: OneOffsList,
}
