import { describe, expect, it } from 'vitest'

import { DEFAULT_PREFERENCES } from '../../data/seed'
import type { Message, Workspace } from '../../data/types'
import { NOW, seed } from '../../test/fixtures'
import { running, standing, thread } from '../tree'
import { apply, decide, settle, unroll, type Ref, type Script } from './events'
import { scriptFor } from './library'
import { manualScheduler, startRun } from './runner'
import { addPrompt, addReply, askFor } from './turns'

const CONVERSATION = 'what-riders-want'

function workspace(): Workspace {
  const { projects, sources, artifacts, conversations } = seed()
  return { projects, sources, artifacts, conversations }
}

/** A prompt added to the end of a seeded conversation, with the script that answers it. */
function asked(text: string, from: Workspace = workspace(), conversationId = CONVERSATION) {
  const conversation = from.conversations.find(({ id }) => id === conversationId)
  const next = addPrompt(from, {
    conversationId,
    parentId: conversation?.leafId ?? null,
    text,
    attachments: [],
    at: NOW,
    userId: 'u-new',
    replyId: 'r-new',
  })
  const ref: Ref = { conversationId, messageId: 'r-new' }
  const ask = askFor(next, conversationId, 'r-new', DEFAULT_PREFERENCES)
  if (ask === null) throw new Error('no ask')
  return { workspace: next, ref, script: scriptFor(ask) }
}

const reply = (held: Workspace, ref: Ref): Message => {
  const found = held.conversations
    .find(({ id }) => id === ref.conversationId)
    ?.messages.find(({ id }) => id === ref.messageId)
  if (found === undefined) throw new Error('no reply')
  return found
}

const textOf = (message: Message) =>
  message.parts.map((part) => (part.type === 'text' ? part.text : '')).join('')

/** Plays a script on a clock the test steps, applying each event as it is emitted. */
function live(start: Workspace, ref: Ref, script: Script) {
  const clock = manualScheduler()
  const state = { workspace: start, ended: false }
  const run = startRun({
    script,
    scheduler: clock,
    emit: (event) => {
      state.workspace = apply(state.workspace, ref, event, NOW)
    },
    onEnd: () => {
      state.ended = true
    },
  })
  return { clock, run, state }
}

describe('a reply played in time', () => {
  it('arrives a token at a time, in order, and ends complete', () => {
    const { workspace: start, ref, script } = asked('What do the sources say riders want most?')
    const { clock, state } = live(start, ref, script)

    expect(reply(state.workspace, ref).parts).toEqual([])
    clock.advance(600)
    const early = reply(state.workspace, ref)
    expect(early.status).toBe('streaming')
    expect(early.parts[0]?.type).toBe('reasoning')

    let before = ''
    let grew = 0
    while (!state.ended) {
      clock.advance(200)
      const now = textOf(reply(state.workspace, ref))
      expect(now.startsWith(before)).toBe(true)
      if (now.length > before.length) grew += 1
      before = now
    }
    expect(grew).toBeGreaterThan(10)

    const whole = reply(state.workspace, ref)
    expect(whole.status).toBe('complete')
    expect(whole.cites.length).toBeGreaterThan(2)
    expect(textOf(whole)).toContain('[1]')
    const plan = whole.parts.find((part) => part.type === 'plan')
    expect(plan?.type === 'plan' && plan.steps.every((step) => step.status === 'done')).toBe(true)
    expect(clock.pending()).toBe(0)
  })

  it('stops at once and leaves nothing running', () => {
    const {
      workspace: start,
      ref,
      script,
    } = asked('Draft a brief for the council from these sources')
    const { clock, run, state } = live(start, ref, script)

    // Far enough for the plan, a tool call and the start of the document.
    clock.advance(6500)
    const mid = reply(state.workspace, ref)
    expect(mid.parts.some((part) => part.type === 'artifact')).toBe(true)

    run.stop()
    state.workspace = settle(state.workspace, ref, 'stopped')
    const frozen = state.workspace
    clock.flush()
    expect(state.workspace).toBe(frozen)
    expect(state.ended).toBe(false)

    const stopped = reply(state.workspace, ref)
    expect(stopped.status).toBe('stopped')
    for (const part of stopped.parts) {
      if (part.type === 'tool') expect(part.status).not.toBe('running')
      if (part.type === 'reasoning') expect(part.seconds).not.toBeNull()
      if (part.type === 'plan') {
        expect(
          part.steps.some((step) => step.status === 'running' || step.status === 'pending'),
        ).toBe(false)
        expect(part.steps.some((step) => step.status === 'stopped')).toBe(true)
      }
    }
    const artifact = state.workspace.artifacts.find(({ id }) => id === 'art-r-new')
    expect(artifact?.versions).toHaveLength(1)
    expect(artifact?.versions[0]?.partial).toBe(true)
    expect(artifact?.versions[0]?.streaming).toBeUndefined()
    expect(
      running(state.workspace.conversations.find(({ id }) => id === CONVERSATION)!),
    ).toBeUndefined()
  })

  it('drops a version that was stopped before any of it arrived', () => {
    const {
      workspace: start,
      ref,
      script,
    } = asked('Draft a brief for the council from these sources')
    let held = start
    for (const event of unroll(script)) {
      held = apply(held, ref, event, NOW)
      if (event.type === 'artifact') break
    }
    expect(held.artifacts.some(({ id }) => id === 'art-r-new')).toBe(true)
    held = settle(held, ref, 'stopped')
    expect(held.artifacts.some(({ id }) => id === 'art-r-new')).toBe(false)
    expect(reply(held, ref).parts.some((part) => part.type === 'artifact')).toBe(false)
  })

  it('waits on an approval and goes on with the answer it is given', () => {
    const { workspace: start, ref, script } = asked('Chart boardings by hour of the night')
    const allowed = live(start, ref, script)
    allowed.clock.flush()
    expect(allowed.run.state()).toBe('waiting')
    const waiting = reply(allowed.state.workspace, ref)
    expect(waiting.status).toBe('waiting')
    expect(waiting.parts.some((part) => part.type === 'tool' && part.status === 'approval')).toBe(
      true,
    )
    expect(allowed.state.workspace.artifacts.some(({ id }) => id === 'art-r-new')).toBe(false)

    allowed.state.workspace = decide(allowed.state.workspace, ref, 'approved')
    allowed.run.decide('approved')
    allowed.clock.flush()
    const done = reply(allowed.state.workspace, ref)
    expect(done.status).toBe('complete')
    expect(done.parts.some((part) => part.type === 'tool' && part.status === 'done')).toBe(true)
    const chart = allowed.state.workspace.artifacts.find(({ id }) => id === 'art-r-new')
    expect(chart?.kind).toBe('chart')
    expect(chart?.versions[0]?.text.split('\n')[0]).toBe('Hour,N4,N7,N11')

    const refused = live(start, ref, script)
    refused.clock.flush()
    refused.state.workspace = decide(refused.state.workspace, ref, 'denied')
    refused.run.decide('denied')
    refused.clock.flush()
    const denied = reply(refused.state.workspace, ref)
    expect(denied.status).toBe('complete')
    expect(denied.parts.some((part) => part.type === 'tool' && part.status === 'denied')).toBe(true)
    expect(
      denied.parts.some((part) => part.type === 'approval' && part.decision === 'denied'),
    ).toBe(true)
    expect(refused.state.workspace.artifacts.some(({ id }) => id === 'art-r-new')).toBe(false)
  })

  it('ignores an answer nobody asked for and a stop after the end', () => {
    const { workspace: start, ref, script } = asked('hello')
    const { clock, run, state } = live(start, ref, script)
    run.decide('approved')
    clock.flush()
    expect(state.ended).toBe(true)
    run.stop()
    expect(run.state()).toBe('ended')
  })
})

describe('another answer, and an edited prompt', () => {
  it('writes a second answer beside the first and words it differently', () => {
    const { workspace: start, ref, script } = asked('What do the sources say riders want most?')
    let held = start
    for (const event of unroll(script)) held = apply(held, ref, event, NOW)

    held = addReply(held, CONVERSATION, 'u-new', 'r-again', NOW)
    const again: Ref = { conversationId: CONVERSATION, messageId: 'r-again' }
    const ask = askFor(held, CONVERSATION, 'r-again', DEFAULT_PREFERENCES)
    expect(ask?.attempt).toBe(1)
    for (const event of unroll(scriptFor(ask!))) held = apply(held, again, event, NOW)

    const conversation = held.conversations.find(({ id }) => id === CONVERSATION)!
    const second = reply(held, again)
    expect(standing(conversation, second)).toMatchObject({ place: 2, count: 2, previous: 'r-new' })
    expect(textOf(second)).not.toBe(textOf(reply(held, ref)))
    expect(thread(conversation).at(-1)?.id).toBe('r-again')
    expect(thread(conversation).some(({ id }) => id === 'r-new')).toBe(false)
  })

  it('branches from an edited prompt and keeps the old branch', () => {
    const from = workspace()
    const conversation = from.conversations.find(({ id }) => id === CONVERSATION)!
    const before = thread(conversation)
    const second = before[2]!
    expect(second.role).toBe('user')

    const held = addPrompt(from, {
      conversationId: CONVERSATION,
      parentId: second.parentId,
      text: 'What did the driver say about fares?',
      attachments: [],
      at: NOW,
      userId: 'u-edit',
      replyId: 'r-edit',
    })
    const after = held.conversations.find(({ id }) => id === CONVERSATION)!
    const read = thread(after)
    expect(read.map(({ id }) => id)).toEqual([before[0]!.id, before[1]!.id, 'u-edit', 'r-edit'])
    expect(standing(after, read[2]!)).toMatchObject({ place: 2, count: 2, previous: second.id })
    expect(after.messages.length).toBe(conversation.messages.length + 2)
  })
})

describe('the tone and the length', () => {
  it('changes the words and not the facts', () => {
    const from = asked('What do the sources say riders want most?')
    const ask = askFor(from.workspace, CONVERSATION, 'r-new', DEFAULT_PREFERENCES)!
    const say = (script: Script) =>
      unroll(script)
        .map((event) => (event.type === 'text' ? event.text : ''))
        .join('')
    const standard = say(scriptFor(ask))
    const brief = say(scriptFor({ ...ask, preferences: { ...ask.preferences, length: 'brief' } }))
    const warm = say(scriptFor({ ...ask, preferences: { ...ask.preferences, tone: 'warm' } }))
    expect(brief.length).toBeLessThan(standard.length)
    expect(brief).toContain('61 percent')
    expect(warm.startsWith('Happy to.')).toBe(true)
    expect(warm).toContain(standard)
  })

  it('reads the workspace instructions back in the reasoning', () => {
    const from = asked('hello')
    const ask = askFor(from.workspace, CONVERSATION, 'r-new', {
      ...DEFAULT_PREFERENCES,
      instructions: 'Always answer in two sentences.',
    })!
    const thought = unroll(scriptFor(ask))
      .map((event) => (event.type === 'reasoning' ? event.text : ''))
      .join('')
    expect(thought).toContain('Always answer in two sentences.')
  })
})
