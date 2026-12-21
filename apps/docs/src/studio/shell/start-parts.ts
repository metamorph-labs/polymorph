import type { ComponentType } from 'react'

import { BLOCKS_PART } from '../blocks/start-part'
import { INSERT_PART } from '../insert/start-part'
import { ONE_OFFS_PART } from '../oneoff/start-part'
import type { StudioSlotProps } from './slots'

/**
 * The places other parts of Studio fill in the design panel. The panel shows one of two views,
 * Screen and System, which a switch at its top chooses. The Screen view draws the layers of the
 * screen on show, then each part of `SCREEN_VIEW_PARTS`; the System view draws the system's
 * controls, then each part of `SYSTEM_VIEW_PARTS`. Each part is drawn in the list's order, under
 * a separator and a level 3 heading with its `title`, and is handed what every slot is handed.
 */
export interface StartPart {
  /** A name for the part, unique in its list. */
  id: string
  /** Its heading: "Insert", "Blocks". */
  title: string
  Part: ComponentType<StudioSlotProps>
}

/** The parts after the layers: the members to insert, the project's blocks. */
export const SCREEN_VIEW_PARTS: StartPart[] = [INSERT_PART, BLOCKS_PART]

/** The parts after the system's controls: the one-offs. */
export const SYSTEM_VIEW_PARTS: StartPart[] = [ONE_OFFS_PART]
