import { describe, expect, it } from 'vitest'

import type { AssistantTurn } from '../data/types'
import { DATA } from '../test/fixtures'
import {
  chunks,
  decideReply,
  emptyReply,
  play,
  scriptFrames,
  stopReply,
  turnFor,
  type Clock,
  type Frame,
  type Pace,
  type Reply,
} from './assistant'

const PACE: Pace = { chunkMs: 10, chunkChars: 20, stepMs: 100 }
const sintra = DATA.assistant.turns.sintra as AssistantTurn
const delay = DATA.assistant.turns.delay as AssistantTurn

/** The reply after the first `count` frames, or after all of them. */
function after(turn: AssistantTurn, count = Infinity): Reply {
  return scriptFrames(turn, PACE)
    .slice(0, count)
    .reduce((reply, frame) => frame.apply(reply), emptyReply('test'))
}

/** A clock a test advances by hand. */
function manualClock() {
  const waiting: { run: () => void; at: number; handle: number }[] = []
  let now = 0
  let next = 0
  const clock: Clock = {
    set: (run, ms) => {
      next += 1
      waiting.push({ run, at: now + ms, handle: next })
      return next
    },
    clear: (handle) => {
      const index = waiting.findIndex((timer) => timer.handle === handle)
      if (index >= 0) waiting.splice(index, 1)
    },
  }
  const advance = (ms: number) => {
    now += ms
    for (;;) {
      const due = waiting.filter((timer) => timer.at <= now).sort((a, b) => a.at - b.at)[0]
      if (due === undefined) return
      waiting.splice(waiting.indexOf(due), 1)
      due.run()
    }
  }
  return { clock, advance, pending: () => waiting.length }
}

describe('the pieces a text streams in', () => {
  it('cuts the text into pieces that join back to it', () => {
    expect(chunks('abcdefgh', 3)).toEqual(['abc', 'def', 'gh'])
    expect(chunks(sintra.text, 7).join('')).toBe(sintra.text)
    expect(chunks('', 4)).toEqual([])
  })
})

describe('which turn a prompt gets', () => {
  it('plays a suggestion’s turn for its words, typed or pressed', () => {
    expect(turnFor('Plan a day trip to Sintra', DATA.assistant.suggestions)).toBe('sintra')
    expect(turnFor('  plan a day trip to sintra ', DATA.assistant.suggestions)).toBe('sintra')
  })

  it('plays the fallback for anything else', () => {
    expect(turnFor('What is the weather?', DATA.assistant.suggestions)).toBe('fallback')
  })
})

describe('a scripted turn', () => {
  it('ends complete, with the whole text, the approval asked and the sources cited', () => {
    const reply = after(sintra)
    expect(reply.status).toBe('complete')
    expect(reply.text).toBe(sintra.text)
    expect(reply.reasoning).toEqual({ text: sintra.reasoning, streaming: false })
    expect(reply.asking).toBe(true)
    expect(reply.cited).toBe(true)
    expect(reply.decision).toBeNull()
  })

  it('walks each plan step to where the script leaves it', () => {
    expect(after(sintra).plan?.steps.map((step) => step.status)).toEqual([
      'done',
      'done',
      'running',
      'pending',
    ])
  })

  it('finishes every tool call, in the order the script lists them', () => {
    expect(after(sintra).tools.map((tool) => [tool.name, tool.status])).toEqual([
      ['read_itinerary', 'done'],
      ['search_tickets', 'done'],
    ])
    expect(after(delay).tools).toHaveLength(2)
  })

  it('asks nothing and cites nothing for a turn with neither', () => {
    const reply = after(DATA.assistant.fallback)
    expect(reply).toMatchObject({ status: 'complete', asking: false, cited: false, plan: null })
    expect(reply.text).toBe(DATA.assistant.fallback.text)
  })

  it('streams the reasoning before the plan and the text last', () => {
    const frames = scriptFrames(sintra, PACE)
    const first = (test: (reply: Reply) => boolean) =>
      frames.findIndex((_, index) => test(after(sintra, index + 1)))
    expect(first((reply) => reply.reasoning !== null)).toBeLessThan(
      first((reply) => reply.plan !== null),
    )
    expect(first((reply) => reply.plan !== null)).toBeLessThan(first((reply) => reply.text !== ''))
    expect(first((reply) => reply.text !== '')).toBeLessThan(first((reply) => reply.asking))
  })
})

describe('stopping', () => {
  it('keeps what arrived, stops the tool call and the step that were running, and skips the rest', () => {
    const frames = scriptFrames(sintra, PACE)
    const running = frames.findIndex((_, index) =>
      after(sintra, index + 1).tools.some((tool) => tool.status === 'running'),
    )
    const before = after(sintra, running + 1)
    const stopped = stopReply(before)
    expect(stopped.status).toBe('stopped')
    expect(stopped.tools.map((tool) => [tool.name, tool.status])).toEqual(
      before.tools.map((tool) => [tool.name, tool.status === 'running' ? 'stopped' : tool.status]),
    )
    expect(stopped.tools.some((tool) => tool.status === 'stopped')).toBe(true)
    expect(stopped.plan?.steps.map((step) => step.status)).toEqual(
      before.plan?.steps.map((step) =>
        step.status === 'done' ? 'done' : step.status === 'running' ? 'stopped' : 'skipped',
      ),
    )
    expect(stopped.plan?.steps.some((step) => step.status === 'stopped')).toBe(true)
    expect(stopped.reasoning?.streaming).toBe(false)
    expect(stopped.asking).toBe(false)
  })

  it('changes nothing in a reply that has ended', () => {
    const done = after(sintra)
    expect(stopReply(done)).toBe(done)
  })
})

describe('answering the approval', () => {
  it('finishes the open steps when approved and skips them when denied', () => {
    const asked = after(sintra)
    expect(decideReply(asked, 'approved').plan?.steps.map((step) => step.status)).toEqual([
      'done',
      'done',
      'done',
      'done',
    ])
    expect(decideReply(asked, 'denied').plan?.steps.map((step) => step.status)).toEqual([
      'done',
      'done',
      'skipped',
      'skipped',
    ])
  })

  it('is answered once', () => {
    const approved = decideReply(after(sintra), 'approved')
    expect(decideReply(approved, 'denied')).toBe(approved)
    expect(decideReply(after(delay), 'approved').decision).toBeNull()
  })
})

describe('the player', () => {
  const frames: Frame[] = [
    { after: 10, apply: (reply) => ({ ...reply, text: 'a' }) },
    { after: 20, apply: (reply) => ({ ...reply, text: 'ab' }) },
    { after: 30, apply: (reply) => ({ ...reply, text: 'abc' }) },
  ]

  it('hands over each frame after its own wait, and says which is the last', () => {
    const { clock, advance } = manualClock()
    const seen: [number, boolean][] = []
    play(frames, (frame, last) => seen.push([frame.after, last]), clock)
    expect(seen).toEqual([])
    advance(10)
    expect(seen).toEqual([[10, false]])
    advance(19)
    expect(seen).toHaveLength(1)
    advance(1)
    expect(seen).toHaveLength(2)
    advance(30)
    expect(seen).toEqual([
      [10, false],
      [20, false],
      [30, true],
    ])
  })

  it('hands over nothing more once it is stopped, and leaves no timer', () => {
    const { clock, advance, pending } = manualClock()
    const seen: number[] = []
    const player = play(frames, (frame) => seen.push(frame.after), clock)
    advance(10)
    player.stop()
    advance(1000)
    expect(seen).toEqual([10])
    expect(pending()).toBe(0)
  })

  it('plays nothing for no frames', () => {
    const { clock, pending } = manualClock()
    play([], () => undefined, clock)
    expect(pending()).toBe(0)
  })
})
