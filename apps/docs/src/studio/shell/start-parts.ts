import type { ComponentType } from 'react'

import { BLOCKS_PART } from '../blocks/start-part'
import { INSERT_PART } from '../insert/start-part'
import { ONE_OFFS_PART } from '../oneoff/start-part'
import type { StudioSlotProps } from './slots'

/**
 * The places other parts of Studio fill in the design panel. The panel shows one of two views,
 * Screen and System, which a switch at its top chooses. The Screen view draws the layers of the
 * screen on show, with the parts of `SCREEN_VIEW_PARTS` above and below them; the System view draws the system's
 * controls, then each part of `SYSTEM_VIEW_PARTS`. Each part is drawn in the list's order, under
 * a separator and a level 3 heading with its `title`, and is handed what every slot is handed.
 */
export interface StartPart {
  /** A name for the part, unique in its list. */
  id: string
  /** Its heading: "Add", "Blocks". */
  title: string
  /** Whether the Screen view draws it above the layers, where it is in view on any screen. */
  above?: boolean
  Part: ComponentType<StudioSlotProps>
}

/** The parts around the layers: what can be added above them, the project's blocks below. */
export const SCREEN_VIEW_PARTS: StartPart[] = [INSERT_PART, BLOCKS_PART]

/** The parts after the system's controls: the one-offs. */
export const SYSTEM_VIEW_PARTS: StartPart[] = [ONE_OFFS_PART]
