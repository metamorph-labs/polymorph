import type { ToolbarCommand } from '@polymorph/react-ui'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { useProject, useView } from '../state/context'
import { frameViews } from '../views/views'
import { playStartOf, viewLook, type PlayStart } from './play'
import { PrototypePlayer } from './PrototypePlayer'

/**
 * Where Play is opened from and drawn. `PlayHost` holds whether a play is open and draws the
 * player over the page while one is; any part of Studio inside it opens one with `usePlay`: the
 * bar's Play command, a frame's "Play from here" and the screen's own in the inspector.
 */

/** Opens Play from where it starts. */
export type Play = (start: PlayStart) => void

const PlayContext = createContext<Play | null>(null)

/** Opens Play, or `null` outside a `PlayHost`. */
export const usePlay = (): Play | null => useContext(PlayContext)

/** The Play of the `PlayHost` on the page, for a command that runs outside React: a frame's menu. */
let hosted: Play | null = null

/** Plays from `start` in the page's `PlayHost`; false when no host is on the page. */
export function playNow(start: PlayStart): boolean {
  if (hosted === null) return false
  hosted(start)
  return true
}

export interface PlayHostProps {
  /** The system and palette Studio's interface wears, which the player wears too. */
  pairing: { system: string; palette: string }
  children: ReactNode
  /** The address of the screen page. */
  src?: string
}

/** Holds Play for what it holds, inside Studio's provider. */
export function PlayHost({ pairing, children, src }: PlayHostProps) {
  const project = useProject()
  const view = useView()
  const [start, setStart] = useState<PlayStart | null>(null)
  const views = useMemo(() => frameViews(view.views), [view.views])
  const play = useCallback<Play>((from) => setStart({ ...from }), [])
  useEffect(() => {
    hosted = play
    return () => {
      if (hosted === play) hosted = null
    }
  }, [play])
  return (
    <PlayContext value={play}>
      {children}
      {start === null || project === null ? null : (
        <PrototypePlayer
          // A play started again starts afresh.
          key={JSON.stringify(start)}
          project={project}
          start={start}
          look={viewLook(view)}
          pairing={pairing}
          onClose={() => setStart(null)}
          {...(views === undefined ? {} : { views })}
          {...(src === undefined ? {} : { src })}
        />
      )}
    </PlayContext>
  )
}

/**
 * The bar's Play command: plays from the frame selected on the canvas, else from the screen on
 * show, else from the project's first screen. It is off while no project is open or it has no
 * screen, and outside a `PlayHost`.
 */
export function usePlayCommand(): ToolbarCommand {
  const play = usePlay()
  const project = useProject()
  const view = useView()
  const start = project === null ? null : playStartOf(project, view)
  return {
    id: 'play',
    label: 'Play',
    icon: 'run',
    disabled: play === null || start === null,
    onSelect: () => {
      if (play !== null && start !== null) play(start)
    },
  }
}
