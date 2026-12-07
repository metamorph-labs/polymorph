import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  bufferedEnd,
  canFillScreen,
  captionTrackIndex,
  followCaptions,
  videoKey,
  volumeText,
} from './video'

/**
 * The rules every framework's VideoPlayer decides its keys, its caption track,
 * its buffered range, its volume words and full screen with. The members' own
 * tests play a real video; these pin the rules themselves.
 */

const roots: HTMLElement[] = []

afterEach(() => {
  for (const root of roots.splice(0)) root.remove()
})

/** A player's root holding a button and a slider, in the direction given. */
function player(dir: 'ltr' | 'rtl' = 'ltr') {
  const root = document.createElement('div')
  root.dir = dir
  root.style.direction = dir
  const button = document.createElement('button')
  const slider = document.createElement('span')
  slider.setAttribute('role', 'slider')
  const plain = document.createElement('span')
  root.append(button, slider, plain)
  document.body.append(root)
  roots.push(root)
  return { root, button, slider, plain }
}

/** The action a key pressed on `target` asks for. */
function press(target: Element, root: Element, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, ...init })
  let action: string | null = null
  target.addEventListener('keydown', () => (action = videoKey(event, root)), { once: true })
  target.dispatchEvent(event)
  return action
}

describe('videoKey', () => {
  it('plays and pauses on Space and K, mutes on M, fills the screen on F and shows captions on C', () => {
    const { root, plain } = player()
    expect(press(plain, root, ' ')).toBe('toggle')
    expect(press(plain, root, 'k')).toBe('toggle')
    expect(press(plain, root, 'K')).toBe('toggle')
    expect(press(plain, root, 'm')).toBe('mute')
    expect(press(plain, root, 'f')).toBe('fullscreen')
    expect(press(plain, root, 'c')).toBe('captions')
    expect(press(plain, root, 'x')).toBeNull()
  })

  it('seeks on the side arrows and changes the volume on the others', () => {
    const { root, button } = player()
    expect(press(button, root, 'ArrowLeft')).toBe('back')
    expect(press(button, root, 'ArrowRight')).toBe('forward')
    expect(press(button, root, 'ArrowUp')).toBe('louder')
    expect(press(button, root, 'ArrowDown')).toBe('quieter')
  })

  it('leaves Space to a focused Button and the arrows to a focused slider', () => {
    const { root, button, slider } = player()
    expect(press(button, root, ' ')).toBeNull()
    expect(press(slider, root, ' ')).toBe('toggle')
    expect(press(slider, root, 'ArrowRight')).toBeNull()
    expect(press(slider, root, 'ArrowUp')).toBeNull()
    expect(press(slider, root, 'm')).toBe('mute')
  })

  it('leaves a key held with Control, Alt or Meta to the browser', () => {
    const { root, plain } = player()
    expect(press(plain, root, 'f', { ctrlKey: true })).toBeNull()
    expect(press(plain, root, 'k', { metaKey: true })).toBeNull()
    expect(press(plain, root, 'ArrowLeft', { altKey: true })).toBeNull()
  })

  it('moves forward on the left arrow in a right-to-left player, as its scrubber does', () => {
    const { root, button } = player('rtl')
    expect(press(button, root, 'ArrowLeft')).toBe('forward')
    expect(press(button, root, 'ArrowRight')).toBe('back')
  })
})

describe('captionTrackIndex', () => {
  const tracks = [{ srcLang: 'en' }, { srcLang: 'de-DE' }, { srcLang: 'fr' }]

  it('picks the first track in the locale’s language', () => {
    expect(captionTrackIndex(tracks, 'de-AT')).toBe(1)
    expect(captionTrackIndex(tracks, 'fr-CA')).toBe(2)
    expect(captionTrackIndex(tracks, 'en-GB')).toBe(0)
  })

  it('falls back to the first track, and has none to pick from no tracks', () => {
    expect(captionTrackIndex(tracks, 'ja-JP')).toBe(0)
    expect(captionTrackIndex([], 'en-US')).toBe(-1)
  })
})

describe('followCaptions', () => {
  /** A video whose text tracks are stand-ins with modes and listeners. */
  function videoWith(count: number) {
    const tracks = Array.from({ length: count }, () => {
      const target = new EventTarget() as EventTarget & { mode: string; activeCues: unknown[] }
      target.mode = 'disabled'
      target.activeCues = []
      return target
    })
    const video = document.createElement('video')
    Object.defineProperty(video, 'textTracks', { value: Object.assign([...tracks], {}) })
    return { video, tracks }
  }

  it('hides every track but the one it follows from the browser, and reads that one’s cues', () => {
    const { video, tracks } = videoWith(2)
    const said = vi.fn<(text: string) => void>()
    const stop = followCaptions(video, 1, said)

    expect(tracks.map((track) => track.mode)).toEqual(['disabled', 'hidden'])
    expect(said).toHaveBeenLastCalledWith('')

    tracks[1]!.activeCues = [{ text: '<v Ada>Hello</v> there' }]
    tracks[1]!.dispatchEvent(new Event('cuechange'))
    expect(said).toHaveBeenLastCalledWith('Hello there')

    stop()
    expect(tracks[1]!.mode).toBe('disabled')
    tracks[1]!.dispatchEvent(new Event('cuechange'))
    expect(said).toHaveBeenCalledTimes(2)
  })

  it('turns every track off for no track', () => {
    const { video, tracks } = videoWith(2)
    const said = vi.fn<(text: string) => void>()
    followCaptions(video, -1, said)
    expect(tracks.map((track) => track.mode)).toEqual(['disabled', 'disabled'])
    expect(said).toHaveBeenCalledWith('')
  })
})

describe('bufferedEnd', () => {
  const video = (ranges: [number, number][], currentTime: number) =>
    ({
      currentTime,
      buffered: {
        length: ranges.length,
        start: (at: number) => ranges[at]![0],
        end: (at: number) => ranges[at]![1],
      },
    }) as unknown as HTMLMediaElement

  it('is the end of the range the position is in', () => {
    expect(
      bufferedEnd(
        video(
          [
            [0, 4],
            [10, 20],
          ],
          2,
        ),
      ),
    ).toBe(4)
    expect(
      bufferedEnd(
        video(
          [
            [0, 4],
            [10, 20],
          ],
          12,
        ),
      ),
    ).toBe(20)
  })

  it('is the position where nothing is held there', () => {
    expect(bufferedEnd(video([[0, 4]], 7))).toBe(7)
    expect(bufferedEnd(video([], 3))).toBe(3)
  })
})

describe('volumeText', () => {
  it('says the volume as the locale writes a percentage', () => {
    expect(volumeText(50, 'en-US')).toBe('50%')
    // German puts a space the locale data chooses between the number and the sign.
    expect(volumeText(50, 'de-DE')).toMatch(/^50\s%$/)
  })
})

describe('canFillScreen', () => {
  it('can where the document lets an element fill the screen', () => {
    const { root } = player()
    const enabled = vi.spyOn(Document.prototype, 'fullscreenEnabled', 'get').mockReturnValue(true)
    expect(canFillScreen(root, null)).toBe(true)
    enabled.mockRestore()
  })

  it('can where only the video can, as on a phone, and cannot where neither can', () => {
    const { root } = player()
    const enabled = vi.spyOn(Document.prototype, 'fullscreenEnabled', 'get').mockReturnValue(false)
    // Stand-ins, because whether a real video has the phone's method depends on the engine.
    const desktop = {} as HTMLVideoElement
    const phone = { webkitEnterFullscreen: () => {} } as unknown as HTMLVideoElement
    expect(canFillScreen(root, desktop)).toBe(false)
    expect(canFillScreen(root, phone)).toBe(true)
    enabled.mockRestore()
  })
})
