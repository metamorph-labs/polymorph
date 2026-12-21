import {
  newId,
  placeOf,
  readAddress,
  type Comment,
  type CommentThread,
  type Frame,
  type Operation,
  type Project,
  type ScreenElement,
  type ThreadTarget,
} from '@polymorph/project'

import { firstWords, noteName } from '../notes/notes'
import { frameState } from '../pictures/request'
import { quoted } from '../screen/commands'
import { textTarget } from '../screen/layers'
import { screenTitle } from '../screen/names'

/**
 * Comment threads, as the core holds them (`comments.json`): each is pinned to a screen, to an
 * element of a screen and perhaps one of its states, or to a note, by ids that last. A thread is
 * open until someone resolves it, and reopened as easily. Each change here is the operations of
 * one step.
 */

/** The longest comment, in characters. */
export const COMMENT_LIMIT = 4000

/** Whether a thread is pinned to a note. */
export const onNote = (on: ThreadTarget): on is { note: string } => 'note' in on

/** Whether two targets are the same place. */
export function sameTarget(a: ThreadTarget, b: ThreadTarget): boolean {
  if (onNote(a) || onNote(b)) return onNote(a) && onNote(b) && a.note === b.note
  return a.screen === b.screen && a.element === b.element && a.state === b.state
}

/**
 * Whether a target still has its place: its note, its screen, its element (on the screen or
 * inside a block the screen places) and its state.
 */
export function inPlace(project: Project, on: ThreadTarget): boolean {
  if (onNote(on)) return project.canvas.notes.some((note) => note.id === on.note)
  const screen = project.screens[on.screen]
  if (screen === undefined) return false
  if (on.state !== undefined && !(screen.states ?? []).some((state) => state.id === on.state)) {
    return false
  }
  if (on.element === undefined) return true
  if (!on.element.includes('/')) return placeOf(screen.root, on.element) !== undefined
  return !Array.isArray(readAddress(project, screen.id, on.element))
}

/** An element of a screen, by its lasting id or its address inside a placed block. */
function elementOf(project: Project, screen: string, id: string): ScreenElement | null {
  const held = project.screens[screen]
  if (held === undefined) return null
  let root = held.root
  let element = id
  if (id.includes('/')) {
    const address = readAddress(project, screen, id)
    if (Array.isArray(address)) return null
    root = project.blocks[address.block]?.root ?? root
    element = address.element
  }
  const node = placeOf(root, element)?.node
  return node !== undefined && 'component' in node ? (node as ScreenElement) : null
}

/** An element in words: its member and the text it shows, `Button “Sign in”`. */
export function elementWords(project: Project, screen: string, id: string): string | null {
  const element = elementOf(project, screen, id)
  if (element === null) return null
  const text = textTarget(element)
  return text === null || text.text.trim() === ''
    ? element.component
    : `${element.component} ${quoted(text.text)}`
}

/**
 * Where a thread is, in words: "Sign in", "Button “Sign in” on Sign in", "Sign in, in Error",
 * "Note: Ask Ana". A place that is gone says so.
 */
export function targetWords(project: Project, on: ThreadTarget): string {
  if (onNote(on)) {
    const note = project.canvas.notes.find((each) => each.id === on.note)
    return note === undefined ? 'A note that is gone' : noteName(note)
  }
  const screen = project.screens[on.screen]
  if (screen === undefined) return 'A screen that is gone'
  const title = screenTitle(screen.name)
  const state =
    on.state === undefined ? null : (screen.states ?? []).find((each) => each.id === on.state)
  const where = state === undefined ? title : state === null ? title : `${title}, in ${state.name}`
  if (on.element === undefined) return where
  const element = elementWords(project, on.screen, on.element)
  return element === null ? `${where}: an element that is gone` : `${element} on ${where}`
}

/** A thread's first words: what its first comment says. */
export const threadWords = (thread: CommentThread) => firstWords(thread.comments[0]?.text ?? '', 80)

/** When a thread last changed: its latest comment's time. */
export const lastAt = (thread: CommentThread) => thread.comments.at(-1)?.at ?? ''

/** The open threads and the resolved ones, each with the latest activity first. */
export function threadsByState(project: Project): {
  open: CommentThread[]
  resolved: CommentThread[]
} {
  const latest = [...project.comments].sort((a, b) => lastAt(b).localeCompare(lastAt(a)))
  return {
    open: latest.filter((thread) => !thread.resolved),
    resolved: latest.filter((thread) => thread.resolved),
  }
}

/** A new comment, now unless `at` is given. */
export function newComment(author: string, text: string, at = new Date()): Comment {
  return {
    id: newId('comment'),
    author: author.trim(),
    at: at.toISOString(),
    text: text.trim().slice(0, COMMENT_LIMIT),
  }
}

/** The step that opens a thread on a place, with its first comment. */
export function startThread(
  on: ThreadTarget,
  comment: Comment,
): { ops: Operation[]; label: string; thread: CommentThread } {
  const thread: CommentThread = { id: newId('thread'), on, resolved: false, comments: [comment] }
  return { ops: [{ type: 'thread.add', thread }], label: 'Add a comment', thread }
}

/** The step that answers a thread. An answer reopens a resolved thread, as a reply asks again. */
export function replyTo(
  thread: CommentThread,
  comment: Comment,
): { ops: Operation[]; label: string } {
  return {
    ops: [
      { type: 'comment.add', thread: thread.id, comment },
      ...(thread.resolved
        ? [{ type: 'thread.resolve', id: thread.id, resolved: false } as Operation]
        : []),
    ],
    label: 'Reply to a comment',
  }
}

/** The step that resolves a thread or opens it again. */
export function resolveThread(
  thread: CommentThread,
  resolved: boolean,
): { ops: Operation[]; label: string } {
  return {
    ops: [{ type: 'thread.resolve', id: thread.id, resolved }],
    label: resolved ? 'Resolve a comment' : 'Reopen a comment',
  }
}

/** The step that deletes a comment; deleting a thread's only comment deletes the thread. */
export function deleteComment(
  thread: CommentThread,
  comment: string,
): { ops: Operation[]; label: string } {
  if (thread.comments.length <= 1) {
    return { ops: [{ type: 'thread.remove', id: thread.id }], label: 'Delete a comment' }
  }
  return {
    ops: [{ type: 'comment.remove', thread: thread.id, id: comment }],
    label: 'Delete a reply',
  }
}

/** The step that deletes a thread and every comment in it. */
export const deleteThread = (thread: CommentThread) => ({
  ops: [{ type: 'thread.remove', id: thread.id } as Operation],
  label: 'Delete a comment thread',
})

/**
 * The step that pins a thread to another place, where it keeps its order among the threads: a
 * thread whose element is gone is pinned to its screen this way.
 */
export function repin(
  project: Project,
  thread: CommentThread,
  on: ThreadTarget,
): { ops: Operation[]; label: string } {
  const index = project.comments.findIndex((each) => each.id === thread.id)
  return {
    ops: [
      { type: 'thread.remove', id: thread.id },
      { type: 'thread.add', thread: { ...thread, on }, index: Math.max(0, index) },
    ],
    label: 'Pin a comment again',
  }
}

/**
 * The frames a thread's pin is drawn on: each frame of its screen that shows its state, or every
 * frame of the screen when none shows it, so no open thread is out of sight.
 */
export function framesFor(project: Project, on: ThreadTarget): Frame[] {
  if (onNote(on)) return []
  const frames = project.canvas.frames.filter((frame) => frame.screen === on.screen)
  if (on.state === undefined) return frames
  const showing = frames.filter((frame) => frameState(project, frame) === on.state)
  return showing.length > 0 ? showing : frames
}

/** Whether a thread on a screen is shown on the stage while it shows `state`. */
export function onStage(project: Project, on: ThreadTarget, screen: string, state: string | null) {
  if (onNote(on) || on.screen !== screen) return false
  if (on.state === undefined) return true
  const states = project.screens[screen]?.states ?? []
  const shown = states.some((each) => each.id === state) ? state : (states[0]?.id ?? null)
  return on.state === shown
}

/** The initials-bearing name a pin shows: the first comment's author. */
export const pinAuthor = (thread: CommentThread) => thread.comments[0]?.author ?? ''

/** What a pin is called: "Comment by Ana: The button reads too quiet. 2 replies". */
export function pinName(thread: CommentThread): string {
  const replies = thread.comments.length - 1
  const author = pinAuthor(thread)
  const words = threadWords(thread)
  const more = replies === 0 ? '' : replies === 1 ? '. 1 reply' : `. ${String(replies)} replies`
  return `${author === '' ? 'Comment' : `Comment by ${author}`}: ${words}${more}`
}
