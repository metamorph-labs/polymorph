import type { IconRole } from '@polymorph/react-ui'

import type {
  Artifact,
  ArtifactKind,
  ArtifactMeta,
  Cite,
  Conversation,
  Decision,
  Message,
  Part,
  StepStatus,
  Workspace,
} from '../../data/types'
import { amend } from '../tree'

/**
 * What an assistant's turn is made of. A reply arrives as events, each one a small change to the
 * reply's message or to the artifact it is writing, and `apply` makes that change. The same
 * events come from a script played on a timer and from the seed, which plays them all at once.
 */

export type TurnEvent =
  /** Reasoning that arrives. The first one opens the reasoning. */
  | { type: 'reasoning'; text: string }
  /** The reasoning is over, after this many seconds. */
  | { type: 'reasoned'; seconds: number }
  | { type: 'plan'; steps: { id: string; title: string }[] }
  | { type: 'step'; id: string; status: StepStatus; description?: string }
  /** A tool call starts. With `approval`, it waits for the person's answer first. */
  | {
      type: 'tool'
      id: string
      name: string
      summary: string
      icon?: IconRole
      input?: unknown
      approval?: boolean
    }
  | {
      type: 'tooled'
      id: string
      status: 'done' | 'error' | 'denied' | 'running'
      output?: string
      duration?: string
      message?: string
    }
  /** The passages the reply cites, in the order its `[n]` marks number them. */
  | { type: 'sources'; cites: Cite[] }
  | { type: 'text'; text: string }
  /** An artifact opens: a new one, or with `artifactId` a new version of one that exists. */
  | {
      type: 'artifact'
      artifactId?: string
      title: string
      kind: ArtifactKind
      meta?: ArtifactMeta
      note: string
    }
  | { type: 'artifactText'; text: string }
  | { type: 'artifactDone' }
  /** A request for the person's permission. The run waits after it. */
  | {
      type: 'approval'
      id: string
      title: string
      description: string
      detail: string
      tone: 'neutral' | 'warning'
      approveLabel: string
      denyLabel: string
    }
  | { type: 'fail' }
  | { type: 'done' }

/** An event and how long after the one before it happens, in milliseconds. */
export interface Timed {
  wait: number
  event: TurnEvent
}

/** A turn: what happens, and after an approval what happens on each answer. */
export interface Script {
  /** The intent the library matched, for a test and for the reasoning's words. */
  intent: string
  steps: Timed[]
  /** What follows an approval. A script that asks for one names both. */
  after?: Record<Decision, Timed[]>
}

/** The message a turn's events change. */
export interface Ref {
  conversationId: string
  messageId: string
}

function onConversation(
  workspace: Workspace,
  id: string,
  change: (conversation: Conversation) => Conversation,
): Workspace {
  let changed = false
  const conversations = workspace.conversations.map((conversation) => {
    if (conversation.id !== id) return conversation
    const next = change(conversation)
    changed ||= next !== conversation
    return next
  })
  return changed ? { ...workspace, conversations } : workspace
}

function onMessage(workspace: Workspace, ref: Ref, change: (message: Message) => Message) {
  return onConversation(workspace, ref.conversationId, (conversation) =>
    amend(conversation, ref.messageId, change),
  )
}

const messageOf = (workspace: Workspace, ref: Ref): Message | undefined =>
  workspace.conversations
    .find((conversation) => conversation.id === ref.conversationId)
    ?.messages.find((message) => message.id === ref.messageId)

function onParts(message: Message, change: (part: Part) => Part): Message {
  return { ...message, parts: message.parts.map(change) }
}

/** The artifact part a reply wrote last, which is the one its artifact events write to. */
function openArtifact(message: Message): Extract<Part, { type: 'artifact' }> | undefined {
  for (let index = message.parts.length - 1; index >= 0; index -= 1) {
    const part = message.parts[index]
    if (part?.type === 'artifact') return part
  }
  return undefined
}

function onVersion(
  workspace: Workspace,
  message: Message | undefined,
  change: (artifact: Artifact, number: number) => Artifact | null,
): Workspace {
  const part = message === undefined ? undefined : openArtifact(message)
  if (part === undefined) return workspace
  const artifacts: Artifact[] = []
  for (const artifact of workspace.artifacts) {
    if (artifact.id !== part.artifactId) artifacts.push(artifact)
    else {
      const next = change(artifact, part.version)
      if (next !== null) artifacts.push(next)
    }
  }
  return { ...workspace, artifacts }
}

/** The artifact id a reply's new artifact takes. A reply writes at most one new artifact. */
export const artifactIdFor = (messageId: string) => `art-${messageId}`

/** The workspace after one event of a reply. An event for a message that is gone changes nothing. */
export function apply(workspace: Workspace, ref: Ref, event: TurnEvent, at: string): Workspace {
  const message = messageOf(workspace, ref)
  if (message === undefined) return workspace

  switch (event.type) {
    case 'reasoning':
      return onMessage(workspace, ref, (held) => {
        const last = held.parts[held.parts.length - 1]
        if (last?.type === 'reasoning' && last.seconds === null) {
          return {
            ...held,
            parts: [...held.parts.slice(0, -1), { ...last, text: last.text + event.text }],
          }
        }
        return {
          ...held,
          parts: [...held.parts, { type: 'reasoning', text: event.text, seconds: null }],
        }
      })
    case 'reasoned':
      return onMessage(workspace, ref, (held) =>
        onParts(held, (part) =>
          part.type === 'reasoning' && part.seconds === null
            ? { ...part, seconds: event.seconds }
            : part,
        ),
      )
    case 'plan':
      return onMessage(workspace, ref, (held) => ({
        ...held,
        parts: [
          ...held.parts,
          { type: 'plan', steps: event.steps.map((step) => ({ ...step, status: 'pending' })) },
        ],
      }))
    case 'step':
      return onMessage(workspace, ref, (held) =>
        onParts(held, (part) =>
          part.type !== 'plan'
            ? part
            : {
                ...part,
                steps: part.steps.map((step) =>
                  step.id !== event.id
                    ? step
                    : {
                        ...step,
                        status: event.status,
                        ...(event.description === undefined
                          ? {}
                          : { description: event.description }),
                      },
                ),
              },
        ),
      )
    case 'tool':
      return onMessage(workspace, ref, (held) => ({
        ...held,
        parts: [
          ...held.parts,
          {
            type: 'tool',
            id: event.id,
            name: event.name,
            summary: event.summary,
            icon: event.icon ?? 'tool',
            status: event.approval === true ? 'approval' : 'running',
            ...(event.input === undefined ? {} : { input: event.input }),
          },
        ],
      }))
    case 'tooled':
      return onMessage(workspace, ref, (held) =>
        onParts(held, (part) =>
          part.type !== 'tool' || part.id !== event.id
            ? part
            : {
                ...part,
                status: event.status,
                ...(event.output === undefined ? {} : { output: event.output }),
                ...(event.duration === undefined ? {} : { duration: event.duration }),
                ...(event.message === undefined ? {} : { message: event.message }),
              },
        ),
      )
    case 'sources':
      return onMessage(workspace, ref, (held) => ({ ...held, cites: event.cites }))
    case 'text':
      return onMessage(workspace, ref, (held) => {
        const last = held.parts[held.parts.length - 1]
        if (last?.type === 'text') {
          return {
            ...held,
            parts: [...held.parts.slice(0, -1), { ...last, text: last.text + event.text }],
          }
        }
        return { ...held, parts: [...held.parts, { type: 'text', text: event.text }] }
      })
    case 'artifact': {
      const conversation = workspace.conversations.find(({ id }) => id === ref.conversationId)
      if (conversation === undefined) return workspace
      const existing =
        event.artifactId === undefined
          ? undefined
          : workspace.artifacts.find((artifact) => artifact.id === event.artifactId)
      const id = existing?.id ?? artifactIdFor(ref.messageId)
      const last = existing?.versions[existing.versions.length - 1]
      const number = (last?.number ?? 0) + 1
      const version = {
        number,
        at,
        by: 'assistant' as const,
        note: event.note,
        text: '',
        meta: { ...last?.meta, ...event.meta },
        streaming: true,
      }
      const artifacts =
        existing === undefined
          ? [
              ...workspace.artifacts,
              {
                id,
                projectId: conversation.projectId,
                conversationId: conversation.id,
                title: event.title,
                kind: event.kind,
                versions: [version],
              },
            ]
          : workspace.artifacts.map((artifact) =>
              artifact.id === id
                ? { ...artifact, versions: [...artifact.versions, version] }
                : artifact,
            )
      return onMessage({ ...workspace, artifacts }, ref, (held) => ({
        ...held,
        parts: [...held.parts, { type: 'artifact', artifactId: id, version: number }],
      }))
    }
    case 'artifactText':
      return onVersion(workspace, message, (artifact, number) => ({
        ...artifact,
        versions: artifact.versions.map((version) =>
          version.number === number ? { ...version, text: version.text + event.text } : version,
        ),
      }))
    case 'artifactDone':
      return onVersion(workspace, message, (artifact, number) => ({
        ...artifact,
        versions: artifact.versions.map((version) => {
          if (version.number !== number) return version
          const { streaming: _streaming, ...rest } = version
          return rest
        }),
      }))
    case 'approval':
      return onMessage(workspace, ref, (held) => ({
        ...held,
        status: 'waiting',
        parts: [
          ...held.parts,
          {
            type: 'approval',
            id: event.id,
            title: event.title,
            description: event.description,
            detail: event.detail,
            tone: event.tone,
            approveLabel: event.approveLabel,
            denyLabel: event.denyLabel,
          },
        ],
      }))
    case 'fail':
      return settle(workspace, ref, 'error')
    case 'done':
      return onMessage(workspace, ref, (held) => ({
        ...onParts(held, (part) =>
          part.type === 'reasoning' && part.seconds === null ? { ...part, seconds: 1 } : part,
        ),
        status: 'complete',
      }))
  }
}

/**
 * The workspace after a reply ends before its script does: the person stopped it, or it failed.
 * Nothing keeps a running mark. A tool that was running is stopped, a step that was running is
 * stopped and the steps after it are skipped, and a version being written is kept as far as it
 * got, or dropped when nothing of it had arrived.
 */
export function settle(workspace: Workspace, ref: Ref, status: 'stopped' | 'error'): Workspace {
  const message = messageOf(workspace, ref)
  if (message === undefined) return workspace
  if (message.status !== 'streaming' && message.status !== 'waiting') return workspace

  let dropped: { artifactId: string; version: number } | null = null
  const closed = onVersion(workspace, message, (artifact, number) => {
    const version = artifact.versions.find((held) => held.number === number)
    if (version?.streaming !== true) return artifact
    if (version.text.trim() === '') {
      dropped = { artifactId: artifact.id, version: number }
      const versions = artifact.versions.filter((held) => held.number !== number)
      return versions.length === 0 ? null : { ...artifact, versions }
    }
    return {
      ...artifact,
      versions: artifact.versions.map((held) => {
        if (held.number !== number) return held
        const { streaming: _streaming, ...rest } = held
        return { ...rest, partial: true }
      }),
    }
  })

  return onMessage(closed, ref, (held) => ({
    ...held,
    status,
    parts: held.parts
      .filter(
        (part) =>
          !(
            part.type === 'artifact' &&
            dropped !== null &&
            part.artifactId === dropped.artifactId &&
            part.version === dropped.version
          ),
      )
      .map((part): Part => {
        switch (part.type) {
          case 'reasoning':
            return part.seconds === null ? { ...part, seconds: 1 } : part
          case 'tool':
            return part.status === 'running' || part.status === 'approval'
              ? { ...part, status: 'stopped' }
              : part
          case 'plan':
            return {
              ...part,
              steps: part.steps.map((step) =>
                step.status === 'running'
                  ? { ...step, status: status === 'error' ? 'error' : 'stopped' }
                  : step.status === 'pending'
                    ? { ...step, status: 'skipped' }
                    : step,
              ),
            }
          case 'approval':
            return part.decision === undefined ? { ...part, decision: 'denied' } : part
          default:
            return part
        }
      }),
  }))
}

/** The workspace after the person answers the approval a reply waits on. The reply goes on. */
export function decide(workspace: Workspace, ref: Ref, decision: Decision): Workspace {
  return onMessage(workspace, ref, (held) =>
    held.status !== 'waiting'
      ? held
      : {
          ...onParts(held, (part) =>
            part.type === 'approval' && part.decision === undefined ? { ...part, decision } : part,
          ),
          status: 'streaming',
        },
  )
}

/** Every event of a script, as the answer `decision` gives it, with no waits. */
export function unroll(script: Script, decision: Decision = 'approved'): TurnEvent[] {
  return [...script.steps, ...(script.after?.[decision] ?? [])].map(({ event }) => event)
}

/** The workspace after a whole script, as the seed plays it. */
export function play(
  workspace: Workspace,
  ref: Ref,
  script: Script,
  at: string,
  decision: Decision = 'approved',
): Workspace {
  let next = workspace
  for (const { event } of script.steps) next = apply(next, ref, event, at)
  if (script.after !== undefined) {
    next = decide(next, ref, decision)
    for (const { event } of script.after[decision]) next = apply(next, ref, event, at)
  }
  return next
}
