import { getByRole, queryByRole } from '@testing-library/dom'
import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for what a VideoPlayer does with a real video
 * (`design/components/video-player.md`, Behaviour), which every web shell's
 * VideoPlayer test calls with a mount of its own. A contract statement reads
 * one part's role, name or attribute, or a key's effect on it
 * (`docs/conformance.md`). This law reads what the grammar cannot state: the
 * media element's own state after a press or a key, a video played to its
 * end, a second player paused by the first, a seek by an arrow key, the
 * volume, the captions' words, full screen, the controls fading and coming
 * back, the spinner while the video waits, and a file that fails.
 *
 * Every video is the same six seconds of a moving square, VP8 in WebM, which
 * Chromium, Firefox and WebKit all decode, kept here as 888 bytes, so no
 * video file is kept in the repository. No test waits for the video to play
 * through: a test that needs a later position sets `currentTime`, and one
 * that needs the end sets it a moment before the end. The controls' rest is
 * run on a fake clock.
 */

/** The props the law mounts a VideoPlayer with. */
export interface VideoPlayerLawProps {
  src: string
  label: string
  duration?: number
  tracks?: { src: string; srcLang: string; label: string }[]
  locale?: string
  onPlay?: () => void
  onEnded?: () => void
  onPositionChange?: (seconds: number) => void
}

export interface VideoPlayerLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one VideoPlayer with these props. A test that mounts twice has two
   * players on the page. A prop the law leaves out is not passed.
   */
  mount(props: VideoPlayerLawProps): Promise<unknown>
}

/**
 * Six seconds of a 96×54 picture with a square that moves a step a second, at
 * one frame a second, as VP8 in WebM: one key frame and five that build on it.
 */
const CLIP =
  'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAANIEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEnTbuMU6uEHFO7a1OsggMy7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuMS4xMDBXQYxMYXZmNjEuMS4xMDBEiYhAt3AAAAAAABZUrmvMrgEAAAAAAABD14EBc8WIE1OsMHFdBVScgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4Q7msoA4JSwgWC6gTaagQJVsIhVt4ECVbiBAhJUw2f6c3OfY8CAZ8iZRaOHRU5DT0RFUkSHjExhdmY2MS4xLjEwMHNz1WPAi2PFiBNTrDBxXQVUZ8igRaOHRU5DT0RFUkSHk0xhdmM2MS4zLjEwMCBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjA2LjAwMDAwMDAwMAAfQ7Z1QYbngQCjQKqBAACAEAkAnQEqYAA2AAEHCIWFiJmEiAYCAuOGu/mf4gbFjwG6Ps/7wH8B/AHUA8//dmf9g/gIgkIDmcgM5XH6Axnth/sKJ3LsC7BecPHpLBwWwJUAAP7+R1D/+5xA8fDbFu7Iz8ORFZvHQwJlLSxrP8m5FzndAAXc/0qZ/ttV7DibLIigEaHqua7M6vS8ZOzP5zWkIfxG/CzZ0scDftslNsTv8p9qVcf58KOmgQPoALECAAcQ7AAYB2/wNQJh5oAB9skp2rST5P7tjbUjqm+EfgCjpYEH0ACRAgAHEOwAGAAZNAf0AAGZMnMPKoJwRP7tjbUjqm+EfgCjpoELuACxAgAHEOwAGAAZNf/0AAJalnb5ms0oRUD+7Y21I6pvhH4Ao7aBD6AAEQMABxDsABgIANKR9BbcAVGSrQQ32i1drMFo/u2NtHg5ig+vHXxAlDFxrfbyAAAAAACjpYETiACxAgAHEOwAGAAZOA/0AAM63pvPp4yqDcz+7Y20eDmKCKAcU7trkbuPs4EAt4r3gQHxggGm8IED'

/**
 * The six-second video as a new URL each call, so no test reads a file the
 * browser has already loaded for another.
 */
export function sampleVideo(): string {
  const bytes = Uint8Array.from(atob(CLIP), (character) => character.charCodeAt(0))
  return URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }))
}

/** Bytes that are not a video, so the element fails to load them. */
export function brokenVideo(): string {
  return URL.createObjectURL(new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'video/webm' }))
}

/** A caption file of the video's six seconds, in two cues. */
export function captionFile(first: string, second: string): string {
  const text = `WEBVTT\n\n00:00.000 --> 00:03.000\n${first}\n\n00:03.000 --> 00:06.000\n${second}\n`
  return URL.createObjectURL(new Blob([text], { type: 'text/vtt' }))
}

/** The players on the page, in document order. */
const players = () => [...document.querySelectorAll<HTMLElement>('[data-member="video-player"]')]

const only = (): HTMLElement => {
  const [player] = players()
  if (player === undefined) throw new Error('no VideoPlayer rendered')
  return player
}

const part = (player: HTMLElement, name: string) =>
  player.querySelector<HTMLElement>(`[data-video-player-part="${name}"]`)
const videoOf = (player: HTMLElement) => player.querySelector('video') as HTMLVideoElement
const toggleOf = (player: HTMLElement) =>
  part(player, 'controls')?.querySelector('button') as HTMLButtonElement
const buttonNamed = (player: HTMLElement, name: string) =>
  getByRole(player, 'button', { name }) as HTMLButtonElement
const scrubberOf = (player: HTMLElement) =>
  getByRole(player, 'slider', { name: 'Playback position' })
const volumeOf = (player: HTMLElement) => getByRole(player, 'slider', { name: 'Volume' })
/** The clock as it is drawn, with the spaces between its parts left out. */
const clockOf = (player: HTMLElement) =>
  (part(player, 'time')?.textContent ?? '').replace(/\s/g, '')

/** Presses the toggle, as a reader does, so the browser lets the video play. */
const press = (player: HTMLElement) => userEvent.click(toggleOf(player))

/** The video has its metadata, so a seek and the length can be read. */
const loaded = (player: HTMLElement) =>
  vi.waitFor(() => expect(videoOf(player).readyState).toBeGreaterThanOrEqual(1), PLAYS)

/**
 * The video stands at a second, with no seek under way. A test waits for it
 * before the next arrow, because a seek asked for while another is under way
 * is one WebKit under load does not always make.
 */
const stands = (player: HTMLElement, second: number) =>
  vi.waitFor(() => {
    expect(videoOf(player).seeking).toBe(false)
    expect(videoOf(player).currentTime).toBeCloseTo(second, 1)
  }, PLAYS)

/** A pointer of this kind moved over the picture, as a mouse that is not pressed does. */
function point(player: HTMLElement, pointerType: string) {
  part(player, 'stage')?.dispatchEvent(
    new PointerEvent('pointermove', { bubbles: true, pointerType }),
  )
}

/** A finger tapped the picture: its press, then the click the browser makes of it. */
function tap(player: HTMLElement) {
  const stage = part(player, 'stage') as HTMLElement
  stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
  stage.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }))
  stage.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

const PLAYS = { timeout: 5000 }

/** How long the controls stay after the pointer last moved, from the engine's constant. */
const REST_MS = 3000

export function videoPlayerLaw({ shell, mount }: VideoPlayerLaw): void {
  describe(`${shell} VideoPlayer — a real video`, () => {
    beforeAll(installTestTheme)

    afterEach(async () => {
      vi.useRealTimers()
      if (document.fullscreenElement !== null) await document.exitFullscreen()
    })

    it('is a group named by its label, with controls named for what they do', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()

      expect(getByRole(document.body, 'group', { name: 'Walkthrough: setting up billing' })).toBe(
        player,
      )
      expect(toggleOf(player).getAttribute('aria-label')).toBe('Play')
      expect(scrubberOf(player).getAttribute('aria-valuetext')).toBe('0 seconds of 6 seconds')
      expect(buttonNamed(player, 'Mute').getAttribute('aria-pressed')).toBe('false')
      expect(volumeOf(player).getAttribute('aria-valuetext')).toBe('100%')
      expect(buttonNamed(player, 'Full screen').getAttribute('aria-pressed')).toBe('false')
      // No caption files, so no captions toggle.
      expect(queryByRole(player, 'button', { name: 'Captions' })).toBeNull()
    })

    it('draws the time hidden from assistive technology and in no live region', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()

      expect(clockOf(player)).toBe('0:00/0:06')
      expect(part(player, 'time')?.getAttribute('aria-hidden')).toBe('true')
      expect(player.querySelector('[aria-live], [role="status"], [role="log"]')).toBeNull()
    })

    it('takes the file’s own length once the file gives it', async () => {
      await mount({ src: sampleVideo(), duration: 65, label: 'Walkthrough: setting up billing' })
      const player = only()

      await vi.waitFor(() => expect(clockOf(player)).toBe('0:00/0:06'), PLAYS)
      expect(scrubberOf(player).getAttribute('aria-valuetext')).toBe('0 seconds of 6 seconds')
    })

    it('plays on a press, names the toggle for a pause, and pauses on the next press', async () => {
      const played = vi.fn()
      await mount({
        src: sampleVideo(),
        duration: 6,
        label: 'Walkthrough: setting up billing',
        onPlay: played,
      })
      const player = only()

      await press(player)
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      expect(videoOf(player).paused).toBe(false)
      expect(toggleOf(player).getAttribute('aria-label')).toBe('Pause')
      expect(played).toHaveBeenCalledTimes(1)

      await press(player)
      await vi.waitFor(() => expect(player.hasAttribute('data-state')).toBe(false), PLAYS)
      expect(videoOf(player).paused).toBe(true)
      expect(toggleOf(player).getAttribute('aria-label')).toBe('Play')
    })

    it('plays to the end, then says it ended and offers to play it again', async () => {
      const ended = vi.fn()
      await mount({
        src: sampleVideo(),
        duration: 6,
        label: 'Walkthrough: setting up billing',
        onEnded: ended,
      })
      const player = only()
      await loaded(player)

      await press(player)
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      videoOf(player).currentTime = 5.8
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('ended'), PLAYS)
      expect(ended).toHaveBeenCalledTimes(1)
      expect(toggleOf(player).getAttribute('aria-label')).toBe('Play again')
      expect(scrubberOf(player).getAttribute('aria-valuenow')).toBe('6')
      expect(clockOf(player)).toBe('0:06/0:06')

      await press(player)
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      expect(videoOf(player).currentTime).toBeLessThan(3)
    })

    it('pauses the player that is playing when another starts', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: invoices' })
      const [first, second] = players() as [HTMLElement, HTMLElement]

      await press(first)
      await vi.waitFor(() => expect(first.getAttribute('data-state')).toBe('playing'), PLAYS)

      await press(second)
      await vi.waitFor(() => expect(second.getAttribute('data-state')).toBe('playing'), PLAYS)
      await vi.waitFor(() => expect(first.hasAttribute('data-state')).toBe(false), PLAYS)
      expect(videoOf(first).paused).toBe(true)
    })

    it('plays and pauses on a mouse press on the picture', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()

      await userEvent.click(part(player, 'stage') as HTMLElement)
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      // The press finds the picture by what it holds, which the spinner changes while it is drawn.
      await vi.waitFor(() => expect(part(player, 'busy')).toBeNull(), PLAYS)
      await userEvent.click(part(player, 'stage') as HTMLElement)
      await vi.waitFor(() => expect(videoOf(player).paused).toBe(true), PLAYS)
    })

    it('plays and pauses on K and on Space away from a Button', async () => {
      const played = vi.fn()
      await mount({
        src: sampleVideo(),
        duration: 6,
        label: 'Walkthrough: setting up billing',
        onPlay: played,
      })
      const player = only()
      await loaded(player)

      buttonNamed(player, 'Mute').focus()
      await userEvent.keyboard('k')
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      await userEvent.keyboard('k')
      await vi.waitFor(() => expect(videoOf(player).paused).toBe(true), PLAYS)

      // Space on a Button presses that Button, and plays nothing.
      await userEvent.keyboard(' ')
      await vi.waitFor(() =>
        expect(buttonNamed(player, 'Mute').getAttribute('aria-pressed')).toBe('true'),
      )
      expect(videoOf(player).paused).toBe(true)

      scrubberOf(player).focus()
      await userEvent.keyboard(' ')
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      expect(played).toHaveBeenCalledTimes(2)
    })

    it('seeks five seconds on the side arrows and reports where it moved', async () => {
      const moved = vi.fn<(seconds: number) => void>()
      await mount({
        src: sampleVideo(),
        duration: 6,
        label: 'Walkthrough: setting up billing',
        onPositionChange: moved,
      })
      const player = only()
      await loaded(player)

      toggleOf(player).focus()
      await userEvent.keyboard('{ArrowRight}')
      await stands(player, 5)
      expect(scrubberOf(player).getAttribute('aria-valuenow')).toBe('5')
      expect(clockOf(player)).toBe('0:05/0:06')

      await userEvent.keyboard('{ArrowRight}')
      await stands(player, 6)
      await vi.waitFor(() => expect(scrubberOf(player).getAttribute('aria-valuenow')).toBe('6'))
      await userEvent.keyboard('{ArrowLeft}')
      await stands(player, 1)
      expect(moved.mock.calls).toEqual([[5], [6], [1]])
    })

    it('mutes on M and on the mute toggle, and changes the volume on the up and down arrows', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()
      await loaded(player)
      const mute = buttonNamed(player, 'Mute')

      toggleOf(player).focus()
      await userEvent.keyboard('m')
      await vi.waitFor(() => expect(mute.getAttribute('aria-pressed')).toBe('true'))
      expect(videoOf(player).muted).toBe(true)
      expect(volumeOf(player).getAttribute('aria-valuenow')).toBe('0')

      await userEvent.click(mute)
      await vi.waitFor(() => expect(mute.getAttribute('aria-pressed')).toBe('false'))
      expect(videoOf(player).muted).toBe(false)

      toggleOf(player).focus()
      await userEvent.keyboard('{ArrowDown}')
      await vi.waitFor(() => expect(videoOf(player).volume).toBeCloseTo(0.9, 2))
      // The slider follows the video's `volumechange` event, which the browser queues.
      await vi.waitFor(() => expect(volumeOf(player).getAttribute('aria-valuenow')).toBe('90'))
      expect(volumeOf(player).getAttribute('aria-valuetext')).toBe('90%')
    })

    it('shows the captions in the locale’s language on C, above the controls', async () => {
      await mount({
        src: sampleVideo(),
        duration: 6,
        label: 'Lektion 1: Abrechnung',
        locale: 'de-DE',
        tracks: [
          {
            src: captionFile('Open Billing.', 'Then choose a plan.'),
            srcLang: 'en',
            label: 'English',
          },
          {
            src: captionFile('Öffnen Sie die Abrechnung.', 'Wählen Sie dann einen Tarif.'),
            srcLang: 'de',
            label: 'Deutsch',
          },
        ],
      })
      const player = only()
      await loaded(player)
      const captions = buttonNamed(player, 'Captions')
      expect(captions.getAttribute('aria-pressed')).toBe('false')

      toggleOf(player).focus()
      await userEvent.keyboard('c')
      await vi.waitFor(() => expect(captions.getAttribute('aria-pressed')).toBe('true'))
      videoOf(player).currentTime = 4
      await vi.waitFor(
        () => expect(part(player, 'captions')?.textContent).toBe('Wählen Sie dann einen Tarif.'),
        PLAYS,
      )
      // No track shows through the browser, which would draw it under the controls.
      expect([...videoOf(player).textTracks].map((track) => track.mode)).toEqual([
        'disabled',
        'hidden',
      ])

      await userEvent.click(captions)
      await vi.waitFor(() => expect(part(player, 'captions')).toBeNull())
    })

    it('fills the screen on F and on its toggle, and leaves it again', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()
      await loaded(player)
      const fullscreen = buttonNamed(player, 'Full screen')

      toggleOf(player).focus()
      await userEvent.keyboard('f')
      await vi.waitFor(() => expect(document.fullscreenElement).toBe(player), PLAYS)
      await vi.waitFor(() => expect(fullscreen.getAttribute('aria-pressed')).toBe('true'))

      await userEvent.click(buttonNamed(player, 'Full screen'))
      await vi.waitFor(() => expect(document.fullscreenElement).toBeNull(), PLAYS)
      await vi.waitFor(() =>
        expect(buttonNamed(player, 'Full screen').getAttribute('aria-pressed')).toBe('false'),
      )
    })

    it('fades the controls a while after the pointer rests on a playing video, and brings them back when it moves', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()
      await loaded(player)

      // The controls' rest runs on a fake clock from before the press that starts the video.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await userEvent.click(part(player, 'stage') as HTMLElement)
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      point(player, 'mouse')
      expect(player.hasAttribute('data-controls')).toBe(false)

      vi.advanceTimersByTime(REST_MS)
      await vi.waitFor(() => expect(player.getAttribute('data-controls')).toBe('hidden'))

      point(player, 'mouse')
      await vi.waitFor(() => expect(player.hasAttribute('data-controls')).toBe(false))
    })

    it('keeps the controls while the keyboard is in the player', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()
      await loaded(player)

      toggleOf(player).focus()
      await userEvent.keyboard('k')
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      point(player, 'mouse')
      vi.advanceTimersByTime(REST_MS * 2)
      expect(player.hasAttribute('data-controls')).toBe(false)
    })

    it('shows the controls on a tap on a playing video, and puts them away on the next, without pausing', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()
      await loaded(player)

      // The controls' rest runs on a fake clock from before the press that starts the video.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await userEvent.click(part(player, 'stage') as HTMLElement)
      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('playing'), PLAYS)
      point(player, 'mouse')
      vi.advanceTimersByTime(REST_MS)
      await vi.waitFor(() => expect(player.getAttribute('data-controls')).toBe('hidden'))

      tap(player)
      await vi.waitFor(() => expect(player.hasAttribute('data-controls')).toBe(false))
      expect(videoOf(player).paused).toBe(false)

      tap(player)
      await vi.waitFor(() => expect(player.getAttribute('data-controls')).toBe('hidden'))
      expect(videoOf(player).paused).toBe(false)
    })

    it('shows a spinner named for loading while the video waits for data', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()
      await loaded(player)

      videoOf(player).dispatchEvent(new Event('waiting'))
      // A status takes no name from its words, so the words are read as its text.
      await vi.waitFor(() => expect(getByRole(player, 'status').textContent).toBe('Loading'))
      videoOf(player).dispatchEvent(new Event('playing'))
      await vi.waitFor(() => expect(queryByRole(player, 'status')).toBeNull())
    })

    it('draws what the browser holds past the thumb, never over it', async () => {
      await mount({ src: sampleVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()
      await loaded(player)

      videoOf(player).currentTime = 1
      await vi.waitFor(() => expect(scrubberOf(player).getAttribute('aria-valuenow')).toBe('1'))
      const held = () =>
        part(player, 'scrubber')?.querySelector<HTMLElement>('[aria-hidden="true"]') as HTMLElement
      await vi.waitFor(() => expect(held().getBoundingClientRect().width).toBeGreaterThan(0), PLAYS)
      const thumb = scrubberOf(player).getBoundingClientRect()
      expect(held().getBoundingClientRect().left).toBeGreaterThan(thumb.right)
    })

    it('says when the file cannot be loaded, and keeps the toggle to ask for it again', async () => {
      await mount({ src: brokenVideo(), duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()

      await vi.waitFor(() => expect(player.getAttribute('data-state')).toBe('failed'), PLAYS)
      expect(part(player, 'failure')?.textContent).toBe('The video could not be loaded')
      expect(queryByRole(player, 'slider')).toBeNull()
      expect(part(player, 'time')).toBeNull()

      const toggle = toggleOf(player)
      expect(toggle.disabled).toBe(false)
      const described = document.getElementById(toggle.getAttribute('aria-describedby') ?? '')
      expect(described?.textContent).toBe('The video could not be loaded')
    })

    it('says at once that there is nothing to play when there is no file', async () => {
      await mount({ src: '', duration: 6, label: 'Walkthrough: setting up billing' })
      const player = only()

      expect(player.getAttribute('data-state')).toBe('failed')
      expect(player.querySelector('video')).toBeNull()
      expect(toggleOf(player).disabled).toBe(true)
      expect(part(player, 'failure')?.textContent).toBe('The video could not be loaded')
    })
  })
}
