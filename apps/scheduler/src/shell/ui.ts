import { createContext, useContext } from 'react'

import type { BookingDraft } from '../state/reduce'

/** The overlays the shell owns, which any screen opens. */
export interface Ui {
  /** Opens a visit's drawer. */
  openVisit: (id: string) => void
  /** Starts the booking flow, with what is already known filled in. */
  book: (preset?: Partial<BookingDraft>) => void
  cancelVisit: (id: string) => void
  moveVisit: (id: string) => void
  shortcuts: () => void
  /** Takes the tour again, from the first step. */
  tour: () => void
  /** Asks before signing out. */
  signOut: () => void
}

export const UiContext = createContext<Ui | null>(null)

export function useUi(): Ui {
  const ui = useContext(UiContext)
  if (ui === null) throw new Error('scheduler: useUi outside the shell')
  return ui
}
