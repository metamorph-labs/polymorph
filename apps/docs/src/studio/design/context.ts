import type {
  Built,
  Operation,
  Pairing,
  Palette,
  Project,
  System,
  TokenTable,
} from '@polymorph/project'
import type { Mode } from '@polymorph/theme'
import { createContext, useContext } from 'react'

import type { Placed } from './spots'

/**
 * What every control of the design panel reads: the pairing being edited, its tokens, where its
 * faults are shown, and the one way a control changes it.
 */
export interface Design {
  project: Project
  pairing: Pairing
  system: System
  palette: Palette
  /** The pairing's tokens in each mode, or `null` when the pairing does not resolve. */
  table: TokenTable | null
  /** A token's value in a mode, by its custom property. */
  token: (mode: Mode, name: string) => string | undefined
  placed: Placed
  /**
   * Tries one change and hands it to the store when it passes. `spot` is the control that made
   * it, where a refusal is shown. Returns why the change was refused, and nothing when it was
   * applied.
   */
  change: (
    spot: string,
    ops: Built | readonly Operation[],
    label: string,
    tag?: string,
  ) => readonly string[]
  /** Whether a group of changes passes, tried on the project and not made. */
  passes: (ops: readonly Operation[]) => boolean
  /** What to show beside a control: why its last change was refused, then the faults it causes. */
  errorAt: (spot: string) => string | undefined
}

export const DesignContext = createContext<Design | null>(null)

export function useDesign(): Design {
  const design = useContext(DesignContext)
  if (design === null) throw new Error('A design control is drawn outside the design panel.')
  return design
}
