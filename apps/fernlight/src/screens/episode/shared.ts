import { useCallback } from 'react'

import { toast } from '@polymorph/react-ui'

import type { Episode, Verb } from '../../data/types'
import type { Player } from '../../parts/player'
import { snapshotOf, useStudio } from '../../state/store'

/** What each part of an episode's page is given. */
export interface PartProps {
  episode: Episode
  /** The episode's player. */
  player: Player
  /** The episode's length in seconds, or 0 with no audio. */
  total: number
}

/** Changes one episode. `log` names the act in the studio's activity. */
export function useEpisodePatch(episodeId: string): (patch: Partial<Episode>, log?: Verb) => void {
  const { dispatch, now } = useStudio()
  return useCallback(
    (patch, log) => dispatch({ type: 'patchEpisode', id: episodeId, patch, at: now(), log }),
    [dispatch, now, episodeId],
  )
}

/**
 * A toast that puts the studio back as it is now. Call it before the change, then make the
 * change.
 */
export function useUndoable(): (title: string, undo: string, undone: string) => void {
  const { state, dispatch } = useStudio()
  return (title, undo, undone) => {
    const snapshot = snapshotOf(state)
    toast({
      title,
      durationMs: 8000,
      action: {
        label: undo,
        onClick: () => {
          dispatch({ type: 'put', snapshot })
          toast({ title: undone, durationMs: 3000 })
        },
      },
    })
  }
}
