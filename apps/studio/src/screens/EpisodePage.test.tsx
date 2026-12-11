import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

const audio = () => document.querySelector('audio')

/** A microphone that needs no device and no permission: a tone from the browser's own audio graph. */
function standInMicrophone(): () => void {
  const devices = navigator.mediaDevices
  const real = devices.getUserMedia.bind(devices)
  let asked = 0
  devices.getUserMedia = () => {
    asked += 1
    const context = new AudioContext()
    const tone = context.createOscillator()
    const out = context.createMediaStreamDestination()
    tone.connect(out)
    tone.start()
    return Promise.resolve(out.stream)
  }
  restore = () => {
    devices.getUserMedia = real
  }
  return () => expect(asked).toBe(1)
}

let restore = () => {}
afterEach(() => {
  restore()
  restore = () => {}
})

describe('An episode', () => {
  it('plays its audio, and a chapter moves the player to its start', async () => {
    const { container } = open('/episodes/kelp-forest')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Kelp forest at slack water' }),
    ).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Play' })).toBeTruthy()
    // Nothing plays until the person asks.
    expect(audio()?.paused).toBe(true)
    expect(await faults(container)).toEqual([])
    const chapters = screen.getByRole('grid', { name: 'Chapters' })
    expect(within(chapters).getAllByRole('row')).toHaveLength(5)
    await vi.waitFor(() => expect(audio()?.readyState).toBeGreaterThan(0))
    await userEvent.click(screen.getByRole('button', { name: 'Go to Slack water, at 0:27' }))
    await vi.waitFor(() => expect(Math.round(audio()?.currentTime ?? 0)).toBe(27))
    expect(await screen.findByText('Chapter: Slack water')).toBeTruthy()
    expect(within(chapters).getByText('Playing')).toBeTruthy()
    expect(audio()?.paused).toBe(true)
  })

  it('marks the line being spoken, and a line moves the player', async () => {
    open('/episodes/kelp-forest?tab=transcript')
    await screen.findByRole('button', { name: 'Play' })
    await vi.waitFor(() => expect(audio()?.readyState).toBeGreaterThan(0))
    const lines = within(screen.getByRole('list', { name: 'Transcript' })).getAllByRole('button')
    expect(lines.length).toBeGreaterThan(4)
    await userEvent.click(lines[3] as HTMLElement)
    await vi.waitFor(() => expect(lines[3]?.getAttribute('aria-current')).toBe('true'))
    expect(audio()?.currentTime).toBeGreaterThan(5)
    await userEvent.click(screen.getByRole('radio', { name: 'Correct' }))
    expect(screen.getAllByRole('button', { name: /^Correct the line/ }).length).toBe(lines.length)
  })

  it('refuses a chapter with no title, then adds it', async () => {
    open('/episodes/untitled')
    await userEvent.click(screen.getByRole('button', { name: 'Add a chapter' }))
    const drawer = await screen.findByRole('dialog', { name: 'Add a chapter' })
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add the chapter' }))
    expect(await within(drawer).findByText('Give the chapter a title.')).toBeTruthy()
    await userEvent.type(within(drawer).getByRole('textbox', { name: /^Title/ }), 'Cold open')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add the chapter' }))
    const chapters = await screen.findByRole('grid', { name: 'Chapters' })
    expect(within(chapters).getByText('Cold open')).toBeTruthy()
  })

  it('refuses a chapter that overlaps another', async () => {
    open('/episodes/kelp-forest')
    await userEvent.click(screen.getByRole('button', { name: 'Edit Over the lines' }))
    const drawer = await screen.findByRole('dialog', { name: 'Edit the chapter' })
    const seconds = within(drawer).getAllByRole('spinbutton', { name: /second/i })
    await userEvent.click(seconds[0] as HTMLElement)
    await userEvent.keyboard('5')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save the chapter' }))
    expect(await within(drawer).findByText('The chapter overlaps another one.')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
  })

  it('ticks the production checklist', async () => {
    open('/episodes/low-tide-treasures')
    expect(screen.getByText('2 of 6 done')).toBeTruthy()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Show notes written' }))
    expect(await screen.findByText('3 of 6 done')).toBeTruthy()
    expect(
      screen
        .getByRole('progressbar', { name: 'Production checklist' })
        .getAttribute('aria-valuenow'),
    ).toBe('50')
  })

  it('schedules a draft with a date and a time, and undoes it', async () => {
    open('/episodes/low-tide-treasures')
    await userEvent.click(screen.getByRole('button', { name: 'Schedule' }))
    const dialog = await screen.findByRole('dialog', { name: 'Schedule the episode' })
    expect(await faults(dialog)).toEqual([])
    expect(within(dialog).getByText(/^Goes out Fri 6 Mar/)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Schedule' }))
    expect(await screen.findByText(/^Scheduled for Fri 6 Mar/)).toBeTruthy()
    expect(screen.getByRole('timer', { name: 'Time until the episode goes out' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Not scheduled yet.')).toBeTruthy()
  })

  it('cannot release an episode with no audio, and says why', () => {
    open('/episodes/untitled')
    expect(screen.getByRole('button', { name: 'Schedule' }).hasAttribute('disabled')).toBe(true)
    expect(
      screen.getByText('Choose a take as the episode’s audio before it can go out.'),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'No audio yet' })).toBeTruthy()
  })

  it('says when the audio did not load, and loads it on a retry', async () => {
    const { container } = open('/episodes/fog-signal')
    expect(await screen.findByText('The audio did not load')).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Play' })).toBeTruthy()
  })

  it('writes the show notes in place', async () => {
    const { container } = open('/episodes/kelp-forest?tab=notes')
    await userEvent.click(screen.getByRole('button', { name: 'Edit the notes' }))
    const editor = await screen.findByRole('textbox', { name: 'Show notes' })
    await vi.waitFor(() => expect(document.activeElement).toBe(editor))
    expect(await faults(container)).toEqual([])
    await userEvent.fill(editor, 'Recorded at slack water. ')
    await userEvent.click(screen.getByRole('button', { name: 'Save the notes' }))
    expect(await screen.findByText('Show notes saved.')).toBeTruthy()
    expect(await screen.findByText(/Recorded at slack water\./)).toBeTruthy()
  })

  it('attaches a file, and refuses one that is too large', async () => {
    open('/episodes/kelp-forest?tab=notes')
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, new File(['release form'], 'release.txt', { type: 'text/plain' }))
    expect(await screen.findByText('release.txt attached')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove release.txt' })).toBeTruthy()
    const large = new File([new Uint8Array(5_200_000)], 'raw-session.wav', { type: 'audio/wav' })
    await userEvent.upload(input, large)
    expect((await screen.findAllByText(/is over the 5 MB limit/)).length).toBeGreaterThan(0)
  })

  it('records a take from the microphone only when asked, and trims it', async () => {
    const askedOnce = standInMicrophone()
    const { container } = open('/episodes/kelp-forest?tab=takes')
    expect(await screen.findAllByRole('article')).toHaveLength(2)
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Record a take' }))
    const stop = await screen.findByRole('button', { name: 'Stop recording' })
    await new Promise((resolve) => setTimeout(resolve, 700))
    await userEvent.click(stop)
    expect(await screen.findByText('“Take 3” saved.')).toBeTruthy()
    askedOnce()
    expect(screen.getAllByRole('article')).toHaveLength(3)

    const spare = screen
      .getAllByRole('article')
      .find((card) => within(card).queryByText('Shore ambience, spare') !== null)
    await userEvent.click(within(spare as HTMLElement).getByRole('button', { name: 'Trim' }))
    const drawer = await screen.findByRole('dialog', { name: 'Trim “Shore ambience, spare”' })
    const ends = within(drawer).getAllByRole('slider')
    ;(ends[0] as HTMLElement).focus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    expect(await within(drawer).findByText('Keeps 20 seconds.')).toBeTruthy()
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save the trim' }))
    expect(await screen.findByText('Trimmed to 20 seconds.')).toBeTruthy()
    expect(within(spare as HTMLElement).getByText('Trimmed')).toBeTruthy()
  })

  it('says what to do when there is no microphone', async () => {
    const devices = navigator.mediaDevices
    const real = devices.getUserMedia.bind(devices)
    devices.getUserMedia = () => Promise.reject(new DOMException('none', 'NotFoundError'))
    restore = () => {
      devices.getUserMedia = real
    }
    open('/episodes/untitled?tab=takes')
    expect(screen.getByRole('heading', { name: 'No takes yet' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Record a take' }))
    expect(await screen.findByText('No microphone was found')).toBeTruthy()
  })

  it('makes another take the episode’s audio', async () => {
    open('/episodes/kelp-forest?tab=takes')
    const use = (await screen.findAllByRole('button', { name: 'Use as the episode’s audio' })).find(
      (button) => !button.hasAttribute('disabled'),
    )
    await userEvent.click(use as HTMLElement)
    expect(
      await screen.findByText('“Shore ambience, spare” is the episode’s audio now.'),
    ).toBeTruthy()
    expect(screen.getByText('22 seconds long')).toBeTruthy()
  })

  it('changes who hosts and who the guests are', async () => {
    open('/episodes/low-tide-treasures')
    await userEvent.click(screen.getByRole('button', { name: 'Change who is on it' }))
    const dialog = await screen.findByRole('dialog', { name: 'Who is on this postcard' })
    expect(await faults(dialog)).toEqual([])
    const guests = within(dialog).getByRole('textbox', { name: /^Guests/ })
    await userEvent.fill(guests, 'Odile Marchetti')
    await userEvent.keyboard('{Enter}')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/Odile Marchetti/)).toBeTruthy()
  })

  it('deletes after a confirmation, and Undo brings the episode back', async () => {
    open('/episodes/storm-glass')
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete the episode' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete “Storm glass”?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete the episode' }))
    expect(await screen.findByText('11 episodes')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('12 episodes')).toBeTruthy()
  })

  it('says so when the address names no episode', () => {
    open('/episodes/nope')
    expect(screen.getByRole('heading', { level: 1, name: 'No episode here' })).toBeTruthy()
  })
})
