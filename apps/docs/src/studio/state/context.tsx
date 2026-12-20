import type { Operation, Project, ProjectRegistry, StepDetails } from '@polymorph/project'
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'

import type { DispatchResult, ProjectState } from './project-store'
import type { Session } from './session'
import type { StudioView } from './view-store'

/**
 * Studio's stores, handed down the page. A part of Studio reads the project and the view with the
 * hooks here, each through `useSyncExternalStore`, so it draws again when what it reads changes,
 * and changes the project only through `useDispatch`.
 */

const SessionContext = createContext<{ session: Session; registry: ProjectRegistry } | null>(null)

export function StudioProvider({
  session,
  registry,
  children,
}: {
  session: Session
  registry: ProjectRegistry
  children: ReactNode
}) {
  return <SessionContext value={{ session, registry }}>{children}</SessionContext>
}

function useStudio() {
  const studio = useContext(SessionContext)
  if (studio === null) throw new Error('A part of Studio is drawn outside its StudioProvider.')
  return studio
}

/** The session: New, Open, Save and the rest of what is done to the open project as a whole. */
export const useSession = (): Session => useStudio().session

/** The vocabulary the open project's screens are checked against. */
export const useRegistry = (): ProjectRegistry => useStudio().registry

/** The project store's state: the open project, its history and where it is kept. */
export function useProjectState(): ProjectState {
  const { store } = useSession()
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}

/** The open project, or `null` while none is open. */
export const useProject = (): Project | null => useProjectState().project

/** What a person is looking at: the selection, the canvas, the panels and the preview's settings. */
export function useView(): StudioView {
  const { view } = useSession()
  return useSyncExternalStore(view.subscribe, view.getSnapshot, view.getSnapshot)
}

/** The one way a part of Studio changes the project: a labelled group of operations. */
export type Dispatch = (ops: Operation[], details: StepDetails) => DispatchResult

export function useDispatch(): Dispatch {
  return useSession().store.dispatch
}

/** Changes some of the view. */
export function useSetView(): (change: Partial<StudioView>) => void {
  return useSession().view.set
}
