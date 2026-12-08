'use client'

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

import {
  bufferedEnd,
  canFillScreen,
  captionTrackIndex,
  clockTime,
  fillsScreen,
  followCaptions,
  Icon,
  memberAttr,
  pauseOtherPlayers,
  spokenDuration,
  toggleFillScreen,
  useAgentMember,
  VIDEO_CONTROLS_REST_MS,
  VIDEO_SEEK_STEP,
  VIDEO_VOLUME_STEP,
  videoKey,
  volumeText,
} from '@polymorph/react'
import styles from '@polymorph/recipes/structure/video-player.module.css'

import { Button } from '../controls/Button'
import { Slider } from '../controls/Slider'
import { Spinner } from './Spinner'

/**
 * Plays one video (`design/components/video-player.md`). It is for a product
 * walkthrough, a lesson and a screen recording attached to a ticket.
 *
 * The first sentence is the member's line on the system card, which has a
 * budget, so it stays this short.
 *
 * It is AudioPlayer with a picture: the same props, words, clock and keys for
 * the same things, over a native `<video>` element whose own controls are
 * hidden. The controls are members on a bar over the bottom of the picture,
 * and they fade while the video plays and nobody points at it. It adds a
 * poster, a box that keeps its ratio while the video loads, captions the app
 * supplies, the volume and full screen. It has no playback speed, no
 * picture-in-picture and no playlist. Starting it pauses every other
 * AudioPlayer and VideoPlayer on the page.
 */

/**
 * The words the member writes itself, localized by passing them (WCAG 3.1.2).
 * Pass every key, so one player never mixes two languages. The lengths and the
 * volume are `Intl`'s words in `locale` already.
 */
export interface VideoPlayerMessages {
  /** The toggle's name while the video is not playing: "Play". */
  play: string
  /** The toggle's name while it plays: "Pause". */
  pause: string
  /** The toggle's name once the video has played to its end: "Play again". */
  replay: string
  /** The scrubber's name: "Playback position". */
  scrubber: string
  /** The scrubber's spoken value, from the elapsed and the total length: "5 seconds of 18 seconds". */
  position: (elapsed: string, total: string) => string
  /** The volume slider's name: "Volume". */
  volume: string
  /** The mute toggle's name: "Mute". */
  mute: string
  /** The captions toggle's name: "Captions". */
  captions: string
  /** The full-screen toggle's name: "Full screen". */
  fullscreen: string
  /** The spinner's name while the video waits for data: "Loading". */
  loading: string
  /** Said over the picture when the video cannot be loaded. */
  failed: string
}

const DEFAULT_MESSAGES: VideoPlayerMessages = {
  play: 'Play',
  pause: 'Pause',
  replay: 'Play again',
  scrubber: 'Playback position',
  position: (elapsed, total) => `${elapsed} of ${total}`,
  volume: 'Volume',
  mute: 'Mute',
  captions: 'Captions',
  fullscreen: 'Full screen',
  loading: 'Loading',
  failed: 'The video could not be loaded',
}

/** A file of timed words for the video, in WebVTT, which the captions toggle shows. */
export interface CaptionTrack {
  /** The WebVTT file's URL, on the page's origin or one that allows it. */
  src: string
  /** The language the words are in, as a BCP 47 tag: `en`, `de-DE`. */
  srcLang: string
  /** The track's name in its own language: "English", "Deutsch". */
  label: string
  /** `captions` (the default) also write the sounds; `subtitles` write the speech alone. */
  kind?: 'captions' | 'subtitles'
}

export interface VideoPlayerProps {
  /** The video's URL. An empty string is the failed state: there is nothing to load. */
  src: string
  /** Names the player, as a group: "Walkthrough: setting up billing". */
  label: string
  /** A picture shown before the video plays: a frame of it, or a title card. */
  poster?: string
  /**
   * Width over height of the box the video plays in, held before the video loads, so
   * nothing below it moves. The video sits inside it whole. 16:9 when absent.
   */
  aspectRatio?: number
  /** Caption files; the captions toggle shows the one in `locale`'s language, else the first. */
  tracks?: CaptionTrack[]
  /**
   * The video's length in seconds, shown before the file gives its own. A file's finite
   * length replaces it.
   */
  duration?: number
  /** The locale the clock, the spoken lengths and the volume are written in, and the captions chosen by. */
  locale?: string
  /** Omit for the generic English defaults; localized hosts pass their own. */
  messages?: VideoPlayerMessages
  /** The video started playing, from a press on its toggle, its picture or a key. */
  onPlay?: () => void
  /** The video played to its end. */
  onEnded?: () => void
  /**
   * The position the player shows changed, in whole seconds: as the video plays, as a
   * person moves the scrubber or presses an arrow, and at its end, where it is the length.
   */
  onPositionChange?: (seconds: number) => void
}

/** A length the file or the app gave, or `null` for none: not finite, or not above zero. */
const lengthOf = (seconds: number | undefined): number | null =>
  seconds !== undefined && Number.isFinite(seconds) && seconds > 0 ? seconds : null

/** A ratio the app gave, or 16:9 for none that can draw a box. */
const ratioOf = (ratio: number | undefined): number =>
  ratio !== undefined && Number.isFinite(ratio) && ratio > 0 ? ratio : 16 / 9

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

export function VideoPlayer({
  src,
  label,
  poster,
  aspectRatio,
  tracks = [],
  duration,
  locale,
  messages = DEFAULT_MESSAGES,
  onPlay,
  onEnded,
  onPositionChange,
}: VideoPlayerProps) {
  const root = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const failureId = useId()

  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  // Whole seconds, as the clock and the scrubber show them.
  const [elapsed, setElapsed] = useState(0)
  // The file's own length, once it gives one.
  const [length, setLength] = useState<number | null>(null)
  // The `src` that failed, so a new `src` starts unfailed.
  const [failed, setFailed] = useState<string | null>(null)
  // The second the reader is dragging the scrubber to, until they let go.
  const [scrub, setScrub] = useState<number | null>(null)
  // Waiting for data while it means to play.
  const [buffering, setBuffering] = useState(false)
  // Seconds the browser holds from the position on.
  const [held, setHeld] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const [captionsOn, setCaptionsOn] = useState(false)
  // The words of the showing caption cues.
  const [cue, setCue] = useState('')
  const [fullscreen, setFullscreen] = useState(false)
  // Drawn until the browser says it cannot, as a frame the page did not allow it in.
  const [canFill, setCanFill] = useState(true)
  // The pointer moved over the player in the last few seconds.
  const [awake, setAwake] = useState(false)
  // The pointer rests on the controls.
  const [hovering, setHovering] = useState(false)
  // Focus is inside the player, put there or used by the keyboard.
  const [keyboardIn, setKeyboardIn] = useState(false)

  // A new video starts from nothing. State is adjusted while rendering, not in
  // an effect, so no frame is drawn from the last video's position.
  const [asked, setAsked] = useState(src)
  if (asked !== src) {
    setAsked(src)
    setPlaying(false)
    setEnded(false)
    setElapsed(0)
    setLength(null)
    setFailed(null)
    setScrub(null)
    setBuffering(false)
    setHeld(0)
  }

  const known = length ?? lengthOf(duration)
  // Whole seconds. A video under a second has nothing to move through.
  const total = known === null ? 0 : Math.floor(known)
  const failing = src === '' || failed === src
  const seekable = !failing && total >= 1
  const position = ended ? total : Math.min(scrub ?? elapsed, total)
  const state = failing ? 'failed' : playing ? 'playing' : ended ? 'ended' : undefined
  const loudness = muted ? 0 : Math.round(volume * 100)
  const chosen = captionTrackIndex(tracks, locale)
  const trackKey = tracks.map((track) => track.src).join('\n')
  // The controls stay while the video is still, while the keyboard is in the
  // player or the pointer rests on them, and for a while after the pointer moves.
  const shown = !playing || failing || keyboardIn || hovering || awake

  const learn = (element: HTMLVideoElement) => setLength(lengthOf(element.duration))
  const hold = (element: HTMLVideoElement) => setHeld(bufferedEnd(element))

  // The position is reported when it differs from the one last reported, never on the first
  // draw, so the application hears each second the clock shows once.
  const reported = useRef(position)
  useEffect(() => {
    if (reported.current === position) return
    reported.current = position
    onPositionChange?.(position)
  }, [position, onPositionChange])

  // The file can settle before React listens: its metadata, or its failure,
  // arrived while the server's markup waited for its script. The element says
  // which, so it is read once it is in the document.
  useEffect(() => {
    const element = video.current
    if (element === null) return
    if (element.error !== null) setFailed(src)
    else if (element.readyState >= HTMLMediaElement.HAVE_METADATA) {
      setLength(lengthOf(element.duration))
    }
  }, [src])

  // The caption track is the player's to draw, so the browser shows none.
  useEffect(() => {
    const element = video.current
    if (element === null) return undefined
    return followCaptions(element, captionsOn ? chosen : -1, setCue)
  }, [captionsOn, chosen, src, trackKey])

  // Whether the player can fill the screen, and whether it does: the reader may
  // leave full screen with the browser's own Escape.
  useEffect(() => {
    const element = root.current
    if (element === null) return undefined
    setCanFill(canFillScreen(element, video.current))
    const follow = () => setFullscreen(fillsScreen(element))
    element.ownerDocument.addEventListener('fullscreenchange', follow)
    return () => element.ownerDocument.removeEventListener('fullscreenchange', follow)
  }, [])

  // The controls fade a while after the pointer last moved over a playing video.
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const wake = () => {
    setAwake(true)
    clearTimeout(rest.current)
    rest.current = setTimeout(() => setAwake(false), VIDEO_CONTROLS_REST_MS)
  }
  const sleep = () => {
    clearTimeout(rest.current)
    setAwake(false)
  }
  useEffect(() => () => clearTimeout(rest.current), [])

  function toggle() {
    const element = video.current
    if (element === null) return
    if (!element.paused) {
      element.pause()
      return
    }
    // A press on a failed player asks for the file again, because a failure is
    // about one request.
    if (failing) {
      setFailed(null)
      element.load()
    }
    // The element's events say what happened. A refused or interrupted start
    // leaves it paused, which is what the player then shows.
    element.play().catch(() => {})
  }

  function seek(second: number) {
    setScrub(null)
    setElapsed(second)
    setEnded(false)
    if (video.current !== null) video.current.currentTime = second
  }

  function loud(percent: number) {
    const element = video.current
    if (element === null) return
    element.volume = percent / 100
    element.muted = percent === 0
  }

  function mute() {
    const element = video.current
    if (element === null) return
    element.muted = !element.muted
    // Sound back on at no volume would say nothing, so it comes back whole.
    if (!element.muted && element.volume === 0) element.volume = 1
  }

  /** The player's keys, from anywhere inside it (`videoKey`). */
  function key(event: KeyboardEvent<HTMLDivElement>) {
    setKeyboardIn(true)
    const element = root.current
    if (element === null || src === '') return
    const action = videoKey(event.nativeEvent, element)
    const present = !failing && video.current !== null
    let handled = true
    if (action === 'toggle') toggle()
    else if ((action === 'back' || action === 'forward') && seekable) {
      const step = action === 'back' ? -VIDEO_SEEK_STEP : VIDEO_SEEK_STEP
      seek(clamp(position + step, 0, total))
    } else if ((action === 'louder' || action === 'quieter') && present) {
      const step = action === 'quieter' ? -VIDEO_VOLUME_STEP : VIDEO_VOLUME_STEP
      loud(clamp(loudness + step, 0, 100))
    } else if (action === 'mute' && present) mute()
    else if (action === 'fullscreen' && present && canFill) toggleFillScreen(element, video.current)
    else if (action === 'captions' && present && tracks.length > 0) setCaptionsOn((on) => !on)
    else handled = false
    if (handled) event.preventDefault()
  }

  // A press on the picture plays and pauses with a mouse. A touch shows the
  // controls first, or puts them away, and never pauses: a finger that lands on
  // a playing video is looking for its controls.
  const touched = useRef(false)
  function pressPicture() {
    if (!touched.current) {
      toggle()
      wake()
    } else if (shown) sleep()
    else wake()
  }

  // The spec's `agent` fence. A video plays from a person's press, so an agent reads the
  // player and runs nothing, and the player's own controls are withheld.
  useAgentMember({
    member: 'VideoPlayer',
    element: () => root.current,
    state: () => ({
      playing,
      failed: failing,
      position,
      duration: total,
      muted,
      captions: captionsOn,
    }),
    actions: {},
    withholds: () => root.current,
  })

  const spoken = (second: number) =>
    known === null
      ? spokenDuration(second, locale)
      : messages.position(spokenDuration(second, locale), spokenDuration(total, locale))

  // Data, not a decision: how much of the video has played and how much the browser holds.
  const reach = {
    '--pm-video-player-played': total > 0 ? (position / total) * 100 : 0,
    '--pm-video-player-held': total > 0 ? Math.min((held / total) * 100, 100) : 0,
  } as CSSProperties

  const pointer = (event: PointerEvent) => event.pointerType !== 'touch'

  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      className={styles.root}
      data-state={state}
      data-controls={shown ? undefined : 'hidden'}
      onKeyDown={key}
      onFocus={(event) => setKeyboardIn(event.target.matches(':focus-visible'))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardIn(false)
      }}
      onPointerDown={(event) => {
        touched.current = event.pointerType === 'touch'
        if (touched.current) setKeyboardIn(false)
      }}
      onPointerMove={(event) => {
        if (pointer(event)) wake()
      }}
      onPointerLeave={(event) => {
        if (pointer(event)) sleep()
      }}
      {...memberAttr('VideoPlayer')}
    >
      <div
        className={styles.stage}
        style={{ aspectRatio: ratioOf(aspectRatio) }}
        data-video-player-part="stage"
        onClick={pressPicture}
      >
        {src === '' ? null : (
          // No `controls`: the browser draws nothing over the picture, and the parts below are
          // the player. `playsInline` keeps a phone from taking the screen on the first press.
          <video
            ref={video}
            className={styles.video}
            preload="metadata"
            playsInline
            src={src}
            poster={poster}
            onLoadedMetadata={(event) => {
              learn(event.currentTarget)
              hold(event.currentTarget)
            }}
            onDurationChange={(event) => learn(event.currentTarget)}
            onProgress={(event) => hold(event.currentTarget)}
            onTimeUpdate={(event) => {
              setElapsed(Math.floor(event.currentTarget.currentTime))
              hold(event.currentTarget)
            }}
            onPlay={(event) => {
              setPlaying(true)
              setEnded(false)
              pauseOtherPlayers(event.currentTarget)
              onPlay?.()
            }}
            onPause={() => {
              setPlaying(false)
              setBuffering(false)
            }}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => setBuffering(false)}
            onCanPlay={() => setBuffering(false)}
            onEnded={(event) => {
              // A seek away from the end can be asked for before this event arrives.
              if (!event.currentTarget.ended) return
              setPlaying(false)
              setBuffering(false)
              setEnded(true)
              onEnded?.()
            }}
            onVolumeChange={(event) => {
              setMuted(event.currentTarget.muted)
              setVolume(event.currentTarget.volume)
            }}
            onError={() => {
              setFailed(src)
              setPlaying(false)
              setBuffering(false)
            }}
          >
            {tracks.map((track) => (
              <track
                key={track.src}
                kind={track.kind ?? 'captions'}
                src={track.src}
                srcLang={track.srcLang}
                label={track.label}
              />
            ))}
          </video>
        )}

        {buffering && !failing ? (
          <span className={styles.busy} data-video-player-part="busy">
            <Spinner label={messages.loading} />
          </span>
        ) : null}

        {failing ? (
          <span id={failureId} className={styles.failure} data-video-player-part="failure">
            <span className={styles.failureGlyph} aria-hidden="true">
              <Icon name="error" size="sm" />
            </span>
            <span>{messages.failed}</span>
          </span>
        ) : null}
      </div>

      <div className={styles.overlay}>
        {captionsOn && cue !== '' ? (
          <p className={styles.captions} data-video-player-part="captions">
            {cue}
          </p>
        ) : null}

        <div
          className={styles.controls}
          data-video-player-part="controls"
          onPointerEnter={(event) => {
            if (pointer(event)) setHovering(true)
          }}
          onPointerLeave={() => setHovering(false)}
        >
          {failing ? null : (
            <span className={styles.scrubber} data-video-player-part="scrubber">
              <Slider
                aria-label={messages.scrubber}
                min={0}
                max={seekable ? total : 1}
                step={1}
                value={seekable ? position : 0}
                disabled={!seekable}
                formatValue={spoken}
                onChange={setScrub}
                onCommit={seek}
              />
              {/* What the browser holds ahead of the thumb. Decorative: the scrubber's value
                  is the position, and how much is held is the browser's business. */}
              {seekable ? <span className={styles.held} style={reach} aria-hidden="true" /> : null}
            </span>
          )}

          <div className={styles.row}>
            {/* The name says what a press does, so it changes with the state: a
                press on "Pause" pauses. It is not a toggle with one name,
                because the presses are different acts. */}
            <Button
              variant="soft"
              tone="accent"
              size="sm"
              iconOnly
              icon={playing ? 'pause' : ended ? 'refresh' : 'run'}
              label={playing ? messages.pause : ended ? messages.replay : messages.play}
              disabled={src === ''}
              aria-describedby={failing ? failureId : undefined}
              onClick={toggle}
            />

            {failing ? null : (
              <>
                {/* Hidden, because the scrubber says the same. Not live, because a
                    clock read out every second interrupts every other announcement. */}
                <span className={styles.time} data-video-player-part="time" aria-hidden="true">
                  <span>{clockTime(position, locale)}</span>
                  {known === null ? null : (
                    <>
                      <span className={styles.divider}>/</span>
                      <span>{clockTime(total, locale)}</span>
                    </>
                  )}
                </span>

                {/* Mute, captions and full screen are states the player stays in, so each
                    is a toggle with one name and its pressed state. */}
                <span className={styles.end}>
                  <span className={styles.slot} data-video-player-part="mute">
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon={muted || volume === 0 ? 'muted' : 'volume'}
                      label={messages.mute}
                      pressed={muted}
                      onClick={mute}
                    />
                  </span>
                  <span className={styles.volume} data-video-player-part="volume">
                    <Slider
                      aria-label={messages.volume}
                      min={0}
                      max={100}
                      step={VIDEO_VOLUME_STEP}
                      value={loudness}
                      formatValue={(percent) => volumeText(percent, locale)}
                      onChange={loud}
                    />
                  </span>
                  {tracks.length > 0 ? (
                    <span className={styles.slot} data-video-player-part="captions-toggle">
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon="captions"
                        label={messages.captions}
                        pressed={captionsOn}
                        onClick={() => setCaptionsOn((on) => !on)}
                      />
                    </span>
                  ) : null}
                  {canFill ? (
                    <span className={styles.slot} data-video-player-part="fullscreen">
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon={fullscreen ? 'fullscreen-exit' : 'fullscreen'}
                        label={messages.fullscreen}
                        pressed={fullscreen}
                        onClick={() => toggleFillScreen(root.current as HTMLElement, video.current)}
                      />
                    </span>
                  ) : null}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
