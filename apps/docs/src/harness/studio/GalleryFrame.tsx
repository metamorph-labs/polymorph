import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import {
  LOOK_PROTOCOL,
  readAnswer,
  type ForcedState,
  type LookDrawing,
  type LookDrawn,
  type LookFont,
  type LookMessage,
  type LookRefused,
} from '../../frame-look'

/**
 * One member's states fixture drawn under a design project's look: the specimen document
 * (`frame.html`) in a frame, opened with `look=1`, sent the look by `postMessage`
 * (`frame-look.ts`). Studio's system sheet draws each member this way, once in light and once in
 * dark, so every state is seen under the project's own system, which the site does not ship.
 *
 * The frame's document is the site's own, at the site's origin, and it draws only the vocabulary's
 * own fixtures. What a project brings into it is the theme sheet the engine emits from a system
 * the project checker accepted, its font files as font faces, and its icons as drawings the icon
 * compiler wrote. The frame takes a look only from this window, and this side takes an answer
 * only from the frame's window.
 *
 * Every frame boots the whole vocabulary, so a sheet of every member cannot hold a frame for each
 * at once. A frame loads its document when it comes within a screen of the visible part of the
 * region that scrolls it, two at a time, and lets the document go when it is three screens away.
 * It keeps the height its document last gave it, so the sheet does not move when it does.
 *
 * Harness, because no member is a frame that draws another document.
 */

/** What a frame wears, whatever its mode. */
export interface GalleryLook {
  /** The names the theme sheet's selectors use. */
  pairing: { system: string; palette: string }
  themeCSS: string
  fonts: LookFont[]
  icons: Record<string, LookDrawing>
}

export interface GalleryFrameProps {
  /** The fixture's member, as the galleries name it: `Button`. */
  component: string
  /** The frame's accessible name: the member and the mode it is drawn in. */
  title: string
  look: GalleryLook
  mode: 'light' | 'dark'
  /** The entries to draw, by their place in the fixture. Every entry when absent. */
  entries?: readonly number[]
  /** The state every control is drawn in. At rest when absent. */
  force?: ForcedState
  /** Hears each look once it has settled in the frame. */
  onDrawn?: (drawn: LookDrawn) => void
  /** Hears a look the frame did not take. */
  onRefused?: (refused: LookRefused) => void
}

/** How many frames may be loading at once. */
const MAX_LOADING = 2
/** How long a frame may hold a loading slot, in case its document never says it is ready. */
const SLOT_TIMEOUT_MS = 15000
/** How near the visible part of the region a frame starts to load: one screen. */
const LOAD_MARGIN = '100%'
/** How far from the visible part of the region a frame lets its document go: three screens. */
const KEEP_MARGIN = '300%'
/** The height a frame has before its document measures itself: a gallery's first entries. */
const FIRST_HEIGHT = 240

let loading = 0
const waiting: (() => void)[] = []

/**
 * Takes a loading slot, now or when one frees up, and calls `start` then. The returned function
 * gives the slot back, or leaves the queue if `start` has not run yet. Calling it twice does
 * nothing.
 */
function takeSlot(start: () => void): () => void {
  let started = false
  let done = false
  const begin = () => {
    started = true
    loading += 1
    start()
  }
  if (loading < MAX_LOADING) begin()
  else waiting.push(begin)
  return () => {
    if (done) return
    done = true
    if (!started) {
      const index = waiting.indexOf(begin)
      if (index >= 0) waiting.splice(index, 1)
      return
    }
    loading -= 1
    waiting.shift()?.()
  }
}

/** The nearest element around `element` that scrolls, which the frame's nearness is measured in. */
function scrollRoot(element: Element): Element | null {
  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at)
    if (overflowY === 'auto' || overflowY === 'scroll') return at
  }
  return null
}

let looks = 0

export function GalleryFrame({
  component,
  title,
  look,
  mode,
  entries,
  force,
  onDrawn,
  onRefused,
}: GalleryFrameProps) {
  const ref = useRef<HTMLIFrameElement>(null)
  const url = `/frame.html?component=${encodeURIComponent(component)}&look=1`
  /** The frame is near enough to the visible part of the region to hold its document. */
  const [near, setNear] = useState(false)
  /** The frame holds a loading slot, or has loaded with one. */
  const [granted, setGranted] = useState(false)
  const src = near && granted ? url : null
  const ready = useRef(false)
  const release = useRef<(() => void) | null>(null)

  // The look as it stands and the listeners, read when the frame answers.
  const message = useRef<Omit<LookMessage, 'id'> | null>(null)
  const listeners = useRef({ onDrawn, onRefused })
  useLayoutEffect(() => {
    message.current = {
      protocol: LOOK_PROTOCOL,
      kind: 'look',
      pairing: look.pairing,
      themeCSS: look.themeCSS,
      mode,
      fonts: look.fonts,
      icons: look.icons,
      ...(entries === undefined ? {} : { entries: [...entries] }),
      ...(force === undefined ? {} : { force }),
    }
    listeners.current = { onDrawn, onRefused }
  })

  /** Sends the look as it stands to a frame that is ready. It reads refs alone, so it never changes. */
  const send = useCallback(() => {
    const target = ref.current?.contentWindow
    if (!ready.current || message.current === null || target === null || target === undefined) {
      return
    }
    looks += 1
    target.postMessage({ ...message.current, id: looks }, window.location.origin)
  }, [])

  // Loads the document when the frame comes near, and lets it go when it is far.
  useEffect(() => {
    const frame = ref.current
    if (frame === null) return
    const root = scrollRoot(frame)
    const coming = new IntersectionObserver(
      (records) => {
        if (records.some((record) => record.isIntersecting)) setNear(true)
      },
      { root, rootMargin: LOAD_MARGIN },
    )
    const going = new IntersectionObserver(
      (records) => {
        if (records.every((record) => !record.isIntersecting)) setNear(false)
      },
      { root, rootMargin: KEEP_MARGIN },
    )
    coming.observe(frame)
    going.observe(frame)
    return () => {
      coming.disconnect()
      going.disconnect()
    }
  }, [])

  // A frame that comes near waits for a loading slot, and gives it back once its document is
  // ready, or after a while if it never says so.
  useEffect(() => {
    ready.current = false
    if (!near) return
    let timer = 0
    const give = takeSlot(() => {
      setGranted(true)
      timer = window.setTimeout(() => release.current?.(), SLOT_TIMEOUT_MS)
    })
    release.current = give
    return () => {
      window.clearTimeout(timer)
      give()
      release.current = null
      setGranted(false)
    }
  }, [near, url])

  // Answers from the frame's own window only.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = ref.current
      if (frame === null || event.source !== frame.contentWindow) return
      if (event.origin !== window.location.origin) return
      const read = readAnswer(event.data)
      if ('refusal' in read) return
      const answer = read.message
      if (answer.kind === 'ready') {
        ready.current = true
        release.current?.()
        send()
      } else if (answer.kind === 'drawn') {
        listeners.current.onDrawn?.(answer)
      } else {
        listeners.current.onRefused?.(answer)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [send])

  // A new look, mode, choice of entries or state goes to a frame that is ready.
  const entriesKey = entries === undefined ? '' : entries.join(',')
  useEffect(() => {
    send()
  }, [send, look, mode, entriesKey, force])

  // `height` is the first height only: the frame's document writes its own measured height on
  // the element from then on (`frame.tsx`), and React never writes it again.
  return (
    <iframe
      ref={ref}
      src={src ?? 'about:blank'}
      title={title}
      width="100%"
      height={FIRST_HEIGHT}
      frameBorder="0"
      data-loaded={src === null ? undefined : ''}
    />
  )
}
