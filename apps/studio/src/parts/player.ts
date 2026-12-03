import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

/**
 * Where a player is in its recording. AudioPlayer reports that a recording started and that it
 * ended, and nothing in between, so a transcript that follows the spoken line and a chapter that
 * moves the player have to reach the media element the member draws. The reach is one `<div>`
 * around the player, the element inside it, and the element's own events. The member still owns
 * its Button, its scrubber and its clock, which follow the element as they always do.
 */

interface Moment {
  seconds: number
  playing: boolean
}

export interface PlayerClock {
  read: () => Moment
  subscribe: (listener: () => void) => () => void
}

interface Store extends PlayerClock {
  write: (moment: Moment) => void
}

function makeStore(): Store {
  let held: Moment = { seconds: 0, playing: false }
  const listeners = new Set<() => void>()
  return {
    read: () => held,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    write(moment) {
      if (moment.seconds === held.seconds && moment.playing === held.playing) return
      held = moment
      for (const listener of listeners) listener()
    },
  }
}

const EVENTS = ['timeupdate', 'seeking', 'seeked', 'play', 'pause', 'ended', 'emptied'] as const

export interface Player {
  /** Given to the `<div>` around the AudioPlayer. */
  attach: (node: HTMLDivElement | null) => void
  clock: PlayerClock
  /** Moves the recording to a moment. It does not start it: only a press on the player does. */
  seek: (seconds: number) => void
}

/** Follows the player drawn inside the element `attach` is given to. `src` is the recording it plays. */
export function usePlayer(src: string | null): Player {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [store] = useState(makeStore)

  useEffect(() => {
    const audio = node?.querySelector('audio') ?? null
    if (audio === null) {
      store.write({ seconds: 0, playing: false })
      return undefined
    }
    const report = () => store.write({ seconds: audio.currentTime, playing: !audio.paused })
    report()
    for (const event of EVENTS) audio.addEventListener(event, report)
    return () => {
      for (const event of EVENTS) audio.removeEventListener(event, report)
    }
  }, [node, src, store])

  const seek = useCallback(
    (seconds: number) => {
      const audio = node?.querySelector('audio') ?? null
      if (audio === null) return
      audio.currentTime = Math.max(0, seconds)
    },
    [node],
  )

  return { attach: setNode, clock: store, seek }
}

/**
 * One fact about the player's moment, kept current. The component draws again only when the fact
 * changes, so a page does not draw four times a second while a recording plays.
 */
export function useMoment<T extends string | number | boolean | null>(
  clock: PlayerClock,
  select: (seconds: number, playing: boolean) => T,
): T {
  return useSyncExternalStore(clock.subscribe, () => {
    const moment = clock.read()
    return select(moment.seconds, moment.playing)
  })
}
