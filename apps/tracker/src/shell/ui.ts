import { createContext, useContext } from 'react'

import type { Template } from '../logic/templates'
import type { IssueDraft } from '../state/reduce'

export type PaletteMode = 'root' | 'status' | 'assignee' | 'priority' | 'cycle'


/** The overlays the shell owns, which any screen opens. */
export interface Ui {
  /** Opens the palette. A mode other than `root` acts on the issues given. */
  palette: (mode?: PaletteMode, ids?: string[]) => void
  /** Opens the short new-issue form, with fields filled in when given. */
  create: (template?: Template, preset?: Partial<IssueDraft>) => void
  shortcuts: () => void
  /** Asks before deleting issues. */
  confirmDelete: (ids: string[], then?: () => void) => void
  addLabels: (ids: string[]) => void
  /** Asks before signing out. */
  signOut: () => void
}

export const UiContext = createContext<Ui | null>(null)

export function useUi(): Ui {
  const ui = useContext(UiContext)
  if (ui === null) throw new Error('tracker: useUi outside the shell')
  return ui
}

/** Whether the keyboard's command key is the Mac's. */
export const IS_MAC =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** The modifier's name as a keycap says it. */
export const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl'
