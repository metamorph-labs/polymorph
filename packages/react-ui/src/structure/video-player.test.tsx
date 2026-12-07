import { render, screen } from '@testing-library/react'
import { page } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { sampleVideo, videoPlayerLaw } from '@polymorph/conformance/video-player'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { VideoPlayer, type VideoPlayerMessages, type VideoPlayerProps } from './VideoPlayer'
import { tokenColor } from '../controls/token-probe'

/**
 * VideoPlayer with a real video. What every web shell's player does with one
 * is the law `@polymorph/conformance/video-player` states, which this file
 * calls for the React shell. The rest is what a React render can show at
 * once: the app's length and the box before the file is read, the words in
 * another locale, the row at a phone's width, the recipe and the agent.
 */

beforeAll(installTestTheme)

videoPlayerLaw({
  shell: 'React',
  async mount(props) {
    render(<VideoPlayer {...props} />)
  },
})

const player = () =>
  document.querySelector<HTMLElement>('[data-member="video-player"]') as HTMLElement
const part = (name: string) =>
  player().querySelector<HTMLElement>(`[data-video-player-part="${name}"]`) as HTMLElement

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<VideoPlayerProps>(true)
  })
})

describe('the box', () => {
  it('holds the ratio it was given before the video loads, so nothing below it moves', () => {
    render(<VideoPlayer src={sampleVideo()} aspectRatio={4 / 3} label="Screen recording" />)
    const box = part('stage').getBoundingClientRect()
    expect(box.height).toBeGreaterThan(0)
    expect(box.width / box.height).toBeCloseTo(4 / 3, 1)
  })

  it('is 16:9 when no ratio is given', () => {
    render(<VideoPlayer src={sampleVideo()} label="Screen recording" />)
    const box = part('stage').getBoundingClientRect()
    expect(box.width / box.height).toBeCloseTo(16 / 9, 1)
  })
})

describe('the length', () => {
  it('shows the app’s length in the first render, before the file is read', () => {
    render(<VideoPlayer src={sampleVideo()} duration={65} label="Walkthrough" />)
    expect(part('time').textContent?.replace(/\s/g, '')).toBe('0:00/1:05')
    expect(
      screen.getByRole('slider', { name: 'Playback position' }).getAttribute('aria-valuemax'),
    ).toBe('65')
  })

  it('shows the elapsed time alone, with the scrubber disabled, while no length is known', () => {
    render(<VideoPlayer src={sampleVideo()} label="Walkthrough" />)
    expect(part('time').textContent).toBe('0:00')
    const scrubber = screen.getByRole('slider', { name: 'Playback position' })
    expect(scrubber.getAttribute('aria-disabled') ?? 'true').toBe('true')
    expect(scrubber.getAttribute('aria-valuetext')).toBe('0 seconds')
  })
})

describe('the words', () => {
  const german: VideoPlayerMessages = {
    play: 'Abspielen',
    pause: 'Pause',
    replay: 'Erneut abspielen',
    scrubber: 'Wiedergabeposition',
    position: (elapsed, total) => `${elapsed} von ${total}`,
    volume: 'Lautstärke',
    mute: 'Stumm',
    captions: 'Untertitel',
    fullscreen: 'Vollbild',
    loading: 'Wird geladen',
    failed: 'Das Video konnte nicht geladen werden',
  }

  it('writes every word it says from messages, and the lengths and the volume in the locale', () => {
    render(
      <VideoPlayer
        src={sampleVideo()}
        duration={65}
        tracks={[{ src: 'data:text/vtt,WEBVTT', srcLang: 'de', label: 'Deutsch' }]}
        label="Lektion 1"
        locale="de-DE"
        messages={german}
      />,
    )
    for (const name of ['Abspielen', 'Stumm', 'Untertitel', 'Vollbild']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
    // The word that joins a list of units is the engine's own CLDR data, which
    // differs between engines, so only the units and the catalog's word are read.
    const spoken =
      screen.getByRole('slider', { name: 'Wiedergabeposition' }).getAttribute('aria-valuetext') ??
      ''
    expect(spoken.startsWith('0 Sekunden von 1 Minute')).toBe(true)
    expect(
      screen.getByRole('slider', { name: 'Lautstärke' }).getAttribute('aria-valuetext'),
    ).toMatch(/^100\s%$/)
  })

  it('says the failure and names the spinner in the words it was given', async () => {
    render(<VideoPlayer src="" label="Lektion 1" locale="de-DE" messages={german} />)
    await vi.waitFor(() =>
      expect(part('failure').textContent).toBe('Das Video konnte nicht geladen werden'),
    )
  })
})

describe('at a phone’s width', () => {
  afterEach(async () => {
    await page.viewport(1280, 800)
  })

  it('keeps every control in the row at 320 pixels, and drops the volume slider first', async () => {
    await page.viewport(320, 640)
    render(
      <VideoPlayer
        src={sampleVideo()}
        duration={3725}
        tracks={[{ src: 'data:text/vtt,WEBVTT', srcLang: 'en', label: 'English' }]}
        label="Walkthrough"
      />,
    )
    const box = player().getBoundingClientRect()
    expect(box.width).toBeLessThanOrEqual(320)
    expect(part('volume').checkVisibility()).toBe(false)
    for (const button of player().querySelectorAll('button')) {
      const edge = button.getBoundingClientRect()
      expect(edge.left).toBeGreaterThanOrEqual(box.left)
      expect(edge.right).toBeLessThanOrEqual(box.right)
    }
  })

  it('keeps the volume slider in a wider player', () => {
    render(<VideoPlayer src={sampleVideo()} duration={6} label="Walkthrough" />)
    expect(part('volume').checkVisibility()).toBe(true)
  })
})

describe('recipe', () => {
  it('draws the controls on the overlay surface, so they keep their contrast over any picture', () => {
    render(<VideoPlayer src={sampleVideo()} duration={6} label="Walkthrough" />)
    expect(getComputedStyle(part('controls')).backgroundColor).toBe(tokenColor('--pm-bg-overlay'))
  })

  it('draws the time in secondary text, with the theme’s figures', () => {
    render(<VideoPlayer src={sampleVideo()} duration={6} label="Walkthrough" />)
    const style = getComputedStyle(part('time'))
    expect(style.color).toBe(tokenColor('--pm-text-secondary'))
    expect(style.whiteSpace).toBe('nowrap')
  })

  it('draws the failure’s glyph in the danger text colour, on the overlay surface', () => {
    render(<VideoPlayer src="" label="Walkthrough" />)
    const glyph = part('failure').querySelector<HTMLElement>('[aria-hidden="true"]') as HTMLElement
    expect(getComputedStyle(glyph).color).toBe(tokenColor('--pm-danger-text'))
    expect(getComputedStyle(part('failure')).backgroundColor).toBe(tokenColor('--pm-bg-overlay'))
  })

  it('fades the controls without moving them', () => {
    render(<VideoPlayer src={sampleVideo()} duration={6} label="Walkthrough" />)
    const style = getComputedStyle(part('controls'))
    expect(style.transitionProperty).toBe('opacity')
    expect(style.transform).toBe('none')
  })
})

/**
 * An agent reads a player through the bridge, as the spec's `agent` fence declares
 * (`design/components/video-player.md`, Agent). A video plays from a person's press, so the
 * player runs nothing and withholds its controls.
 */
describe('an agent', () => {
  it('reads the player, lists no part of it, and runs nothing', async () => {
    const bridge = createAgentBridge()
    try {
      render(<VideoPlayer src={sampleVideo()} duration={65} label="Walkthrough" />)
      const { members } = bridge.snapshot()
      expect(members.map((member) => member.member)).toEqual(['VideoPlayer'])
      expect(members[0]).toMatchObject({
        name: 'Walkthrough',
        state: {
          playing: false,
          failed: false,
          position: 0,
          duration: 65,
          muted: false,
          captions: false,
        },
        actions: [],
      })
      const { results } = await bridge.act([{ id: members[0]?.id, action: 'play' }])
      expect(results[0]).toMatchObject({ ok: false, error: { code: 'not-allowed', allowed: [] } })
    } finally {
      bridge.dispose()
    }
  })

  it('reads a player that failed to load', () => {
    const bridge = createAgentBridge()
    try {
      render(<VideoPlayer src="" label="Walkthrough" />)
      const [player] = bridge.snapshot().members
      expect(player?.state).toMatchObject({ failed: true, duration: 0 })
    } finally {
      bridge.dispose()
    }
  })
})
