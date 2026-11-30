import type { AssistantToolCall, AssistantTurn } from '../data/types'

/** A plan step's status as the reply draws it. */
export type StepStatus = 'pending' | 'running' | 'done' | 'skipped' | 'stopped'
export type ReplyStatus = 'streaming' | 'complete' | 'stopped'
export type Decision = 'approved' | 'denied'

/** One assistant reply as it stands at a moment of its stream. */
export interface Reply {
  /** The script turn it plays: a suggestion's id, or `fallback`. */
  turnId: string
  status: ReplyStatus
  reasoning: { text: string; streaming: boolean } | null
  plan: { title: string; steps: { id: string; title: string; status: StepStatus }[] } | null
  tools: (AssistantToolCall & { status: 'running' | 'done' | 'stopped' })[]
  text: string
  /** The approval card is drawn once the text has arrived. */
  asking: boolean
  decision: Decision | null
  /** The sources are drawn once the reply is complete. */
  cited: boolean
}

/** One step of a stream: wait, then change the reply. */
export interface Frame {
  after: number
  apply: (reply: Reply) => Reply
}

export interface Pace {
  /** Milliseconds between two pieces of streamed text. */
  chunkMs: number
  /** Characters in one piece. */
  chunkChars: number
  /** Milliseconds a plan step or a tool call takes. */
  stepMs: number
}

export const PACE: Pace = { chunkMs: 30, chunkChars: 4, stepMs: 600 }

/** The reply before its first frame: streaming, with nothing in it. */
export function emptyReply(turnId: string): Reply {
  return {
    turnId,
    status: 'streaming',
    reasoning: null,
    plan: null,
    tools: [],
    text: '',
    asking: false,
    decision: null,
    cited: false,
  }
}

/** The pieces a text streams in: every piece but the last is `size` characters. */
export function chunks(text: string, size: number): string[] {
  const pieces: string[] = []
  for (let at = 0; at < text.length; at += size) pieces.push(text.slice(at, at + size))
  return pieces
}

const setStep = (reply: Reply, index: number, status: StepStatus): Reply =>
  reply.plan === null
    ? reply
    : {
        ...reply,
        plan: {
          ...reply.plan,
          steps: reply.plan.steps.map((step, at) => (at === index ? { ...step, status } : step)),
        },
      }

/**
 * The frames a scripted turn streams in, in order: the reasoning, then the plan with each finished
 * step beside the tool call that did it, then the text, then the approval and the sources. The
 * script says where a plan stands when the reply ends (`done`, `active`, `pending`), and the
 * frames walk each step there.
 */
export function scriptFrames(turn: AssistantTurn, pace: Pace = PACE): Frame[] {
  const frames: Frame[] = []
  const push = (after: number, apply: Frame['apply']) => frames.push({ after, apply })

  if (turn.reasoning !== undefined) {
    for (const piece of chunks(turn.reasoning, pace.chunkChars)) {
      push(pace.chunkMs, (reply) => ({
        ...reply,
        reasoning: { text: (reply.reasoning?.text ?? '') + piece, streaming: true },
      }))
    }
    push(pace.chunkMs, (reply) => ({
      ...reply,
      reasoning: reply.reasoning === null ? null : { ...reply.reasoning, streaming: false },
    }))
  }

  const plan = turn.plan
  if (plan !== undefined) {
    push(pace.stepMs, (reply) => ({
      ...reply,
      plan: {
        title: plan.title,
        steps: plan.steps.map((step, index) => ({
          id: `step-${index}`,
          title: step.title,
          status: 'pending',
        })),
      },
    }))
  }

  const tools = turn.toolCalls ?? []
  const runTool = (tool: AssistantToolCall) => {
    push(pace.stepMs, (reply) => ({
      ...reply,
      tools: [...reply.tools, { ...tool, status: 'running' }],
    }))
    push(pace.stepMs, (reply) => ({
      ...reply,
      tools: reply.tools.map((held) =>
        held.name === tool.name ? { ...held, status: 'done' } : held,
      ),
    }))
  }

  let nextTool = 0
  plan?.steps.forEach((step, index) => {
    if (step.status === 'pending') return
    push(pace.stepMs, (reply) => setStep(reply, index, 'running'))
    if (step.status !== 'done') return
    const tool = tools[nextTool]
    if (tool !== undefined) {
      nextTool += 1
      runTool(tool)
    }
    push(pace.stepMs, (reply) => setStep(reply, index, 'done'))
  })
  for (const tool of tools.slice(nextTool)) runTool(tool)

  for (const piece of chunks(turn.text, pace.chunkChars)) {
    push(pace.chunkMs, (reply) => ({ ...reply, text: reply.text + piece }))
  }

  push(pace.chunkMs, (reply) => ({
    ...reply,
    status: 'complete',
    asking: turn.approval !== undefined,
    cited: turn.sources !== undefined,
  }))
  return frames
}

/**
 * The reply as it is left when the person stops it. A tool call or a plan step that was running
 * is stopped, and a step that had not started is skipped. No approval is asked and no source is
 * cited, because the reply did not reach them.
 */
export function stopReply(reply: Reply): Reply {
  if (reply.status !== 'streaming') return reply
  return {
    ...reply,
    status: 'stopped',
    reasoning: reply.reasoning === null ? null : { ...reply.reasoning, streaming: false },
    plan:
      reply.plan === null
        ? null
        : {
            ...reply.plan,
            steps: reply.plan.steps.map((step) =>
              step.status === 'done'
                ? step
                : { ...step, status: step.status === 'running' ? 'stopped' : 'skipped' },
            ),
          },
    tools: reply.tools.map((tool) =>
      tool.status === 'running' ? { ...tool, status: 'stopped' } : tool,
    ),
  }
}

/**
 * The reply once the person answers its approval. Approved, the steps that waited on the answer
 * are done. Denied, they are skipped.
 */
export function decideReply(reply: Reply, decision: Decision): Reply {
  if (!reply.asking || reply.decision !== null) return reply
  return {
    ...reply,
    decision,
    plan:
      reply.plan === null
        ? null
        : {
            ...reply.plan,
            steps: reply.plan.steps.map((step) =>
              step.status === 'done'
                ? step
                : { ...step, status: decision === 'approved' ? 'done' : 'skipped' },
            ),
          },
  }
}

/** The turn a prompt gets: the suggestion it is word for word, or the fallback. */
export function turnFor(
  prompt: string,
  suggestions: readonly { id: string; prompt: string }[],
): string {
  const asked = prompt.trim().toLowerCase()
  return (
    suggestions.find((suggestion) => suggestion.prompt.toLowerCase() === asked)?.id ?? 'fallback'
  )
}

export interface Player {
  /** Stops the stream. Frames not yet applied never are. */
  stop: () => void
}

export interface Clock {
  set: (run: () => void, ms: number) => unknown
  clear: (handle: unknown) => void
}

const TIMERS: Clock = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/**
 * Plays frames one after another on a clock, handing each to `onFrame`. The app owns the stream:
 * no member times or stores anything. A test passes its own clock.
 */
export function play(
  frames: readonly Frame[],
  onFrame: (frame: Frame, last: boolean) => void,
  clock: Clock = TIMERS,
): Player {
  let handle: unknown
  let stopped = false
  const step = (index: number) => {
    const frame = frames[index]
    if (frame === undefined || stopped) return
    handle = clock.set(() => {
      if (stopped) return
      onFrame(frame, index === frames.length - 1)
      step(index + 1)
    }, frame.after)
  }
  step(0)
  return {
    stop: () => {
      stopped = true
      clock.clear(handle)
    },
  }
}
