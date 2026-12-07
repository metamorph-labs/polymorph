'use client'

/**
 * A video's keys, captions, buffered range, volume words and full screen
 * (`design/components/video-player.md`). VideoPlayer decides each of these with
 * these functions in every framework, so a key does the same thing and a
 * caption reads the same wherever the player is drawn. Its clock and spoken
 * position are AudioPlayer's (`audio.ts`), and so is the rule that one
 * recording plays at a time.
 */

/** How long the controls stay after the pointer last moved over a playing video. */
export const VIDEO_CONTROLS_REST_MS = 3000

/** The seconds an arrow key moves the video when focus is not on the scrubber. */
export const VIDEO_SEEK_STEP = 5

/** The volume, in percent, that an arrow key changes when focus is not on the volume slider. */
export const VIDEO_VOLUME_STEP = 10

/** What a key pressed inside a VideoPlayer asks the player to do. */
export type VideoKeyAction =
  'toggle' | 'back' | 'forward' | 'louder' | 'quieter' | 'mute' | 'fullscreen' | 'captions'

/** The keys a player handles by their letter, in either case. */
const LETTERS: Readonly<Record<string, VideoKeyAction>> = {
  k: 'toggle',
  m: 'mute',
  f: 'fullscreen',
  c: 'captions',
}

/**
 * What a key pressed inside the player at `root` asks for, or `null` for a key
 * the player leaves alone. A part that gives the key a meaning of its own keeps
 * it: Space presses a focused Button, and the arrows move a focused slider. A
 * key held with Control, Alt or Meta is the browser's or the page's. The arrows
 * that seek follow the scrubber's direction, so in a right-to-left player the
 * left arrow moves forward, as it moves the scrubber's thumb forward there.
 */
export function videoKey(event: KeyboardEvent, root: Element): VideoKeyAction | null {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return null
  const target = event.target instanceof Element ? event.target : null
  const onButton = target !== null && target.closest('button') !== null
  const onSlider = target !== null && target.getAttribute('role') === 'slider'
  const view = root.ownerDocument.defaultView
  const rtl = view !== null && view.getComputedStyle(root).direction === 'rtl'
  switch (event.key) {
    case ' ':
      return onButton ? null : 'toggle'
    case 'ArrowLeft':
      return onSlider ? null : rtl ? 'forward' : 'back'
    case 'ArrowRight':
      return onSlider ? null : rtl ? 'back' : 'forward'
    case 'ArrowUp':
      return onSlider ? null : 'louder'
    case 'ArrowDown':
      return onSlider ? null : 'quieter'
    default:
      return LETTERS[event.key.toLowerCase()] ?? null
  }
}

/** A language tag's language: `en` for `en-GB`. */
function languageOf(tag: string): string {
  try {
    return new Intl.Locale(tag).language
  } catch {
    return (tag.split(/[-_]/)[0] ?? '').toLowerCase()
  }
}

/**
 * The caption track a player shows: the first whose `srcLang` is in the
 * language of `locale`, else the first. `locale` absent is the runtime's
 * resolved locale, as the clock's is. `-1` when there are no tracks.
 */
export function captionTrackIndex(tracks: readonly { srcLang: string }[], locale?: string): number {
  if (tracks.length === 0) return -1
  const wanted = languageOf(locale ?? new Intl.DateTimeFormat().resolvedOptions().locale)
  const index = tracks.findIndex((track) => languageOf(track.srcLang) === wanted)
  return index === -1 ? 0 : index
}

/** The words of a track's cues that are showing now, one cue to a line, with their markup read as text. */
function cueText(track: TextTrack): string {
  const lines: string[] = []
  for (const cue of Array.from(track.activeCues ?? [])) {
    const vtt = cue as VTTCue
    const text =
      typeof vtt.getCueAsHTML === 'function'
        ? (vtt.getCueAsHTML().textContent ?? '')
        : (vtt.text ?? '').replace(/<[^>]*>/g, '')
    if (text.trim() !== '') lines.push(text)
  }
  return lines.join('\n')
}

/**
 * Shows the caption track at `index` of `video`'s tracks through the player,
 * or none for `-1`, and hands `onText` the words of its showing cues each time
 * they change, at once included. Every track is `hidden` or `disabled`, never
 * `showing`, because the player draws the words itself, above its controls,
 * where the browser's own rendering would sit under them. Returns the function
 * that stops following and turns the track off.
 */
export function followCaptions(
  video: HTMLVideoElement,
  index: number,
  onText: (text: string) => void,
): () => void {
  const tracks = video.textTracks
  for (let at = 0; at < tracks.length; at += 1) {
    const track = tracks[at]
    if (track !== undefined) track.mode = at === index ? 'hidden' : 'disabled'
  }
  const track = index >= 0 ? tracks[index] : undefined
  if (track === undefined) {
    onText('')
    return () => {}
  }
  const read = () => onText(cueText(track))
  track.addEventListener('cuechange', read)
  read()
  return () => {
    track.removeEventListener('cuechange', read)
    track.mode = 'disabled'
  }
}

/**
 * The end, in seconds, of the stretch the browser holds from the position on,
 * or the position itself when it holds none there. A range that starts just
 * ahead of the position counts, because a seek lands a moment before the data.
 */
export function bufferedEnd(video: HTMLMediaElement): number {
  const { buffered, currentTime } = video
  for (let at = 0; at < buffered.length; at += 1) {
    if (buffered.start(at) <= currentTime + 0.5 && currentTime <= buffered.end(at)) {
      return buffered.end(at)
    }
  }
  return currentTime
}

/** A volume in percent as the volume slider says it: `50 %` in `de-DE`. */
export function volumeText(percent: number, locale?: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
    percent / 100,
  )
}

/** The video element of iOS Safari on a phone, which fills the screen with its own player. */
interface PhoneVideo extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void
}

/**
 * Whether the player can fill the screen: the document lets the root take it
 * (a frame the page did not allow it in cannot), or the video can take it with
 * the platform's own player, as on an iPhone, where no other element can.
 */
export function canFillScreen(root: Element, video: HTMLVideoElement | null): boolean {
  const document = root.ownerDocument
  if (document.fullscreenEnabled && typeof root.requestFullscreen === 'function') return true
  return typeof (video as PhoneVideo | null)?.webkitEnterFullscreen === 'function'
}

/** Whether the player's root fills the screen now. */
export function fillsScreen(root: Element): boolean {
  return root.ownerDocument.fullscreenElement === root
}

/**
 * Fills the screen with the player, or leaves full screen when it fills it.
 * The root takes the screen, so the player's own controls stay on it. Where
 * only the video can, the platform's player takes the screen with its own
 * controls, and gives the video back when the reader closes it. A refusal
 * leaves the page as it was.
 */
export function toggleFillScreen(root: Element, video: HTMLVideoElement | null): void {
  const document = root.ownerDocument
  if (document.fullscreenElement === root) {
    document.exitFullscreen().catch(() => {})
    return
  }
  if (document.fullscreenEnabled && typeof root.requestFullscreen === 'function') {
    root.requestFullscreen().catch(() => {})
    return
  }
  try {
    ;(video as PhoneVideo | null)?.webkitEnterFullscreen?.()
  } catch {
    // The video has no picture yet, so the platform refuses; the page stays as it was.
  }
}
