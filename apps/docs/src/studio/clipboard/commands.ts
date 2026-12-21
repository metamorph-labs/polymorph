import {
  applyAll,
  copyNodes,
  outermost,
  pasteNodes,
  removeElement,
  type Operation,
  type Project,
  type ProjectRegistry,
} from '@polymorph/project'
import { toast } from '@polymorph/react-ui'
import { useEffect, useLayoutEffect, useRef } from 'react'

import { dispatchThroughBlocks } from '../blocks/dispatch'
import { counted, faultWords, screenWords, selectionOnScreen } from '../blocks/words'
import { typingIn, type Keys } from '../shell/keys'
import type { Dispatch } from '../state/context'
import type { Notice } from '../state/session'
import type { StudioView } from '../state/view-store'
import { decodeClip, encodeClip, heldClip, holdClip } from './format'

/**
 * Copy, cut and paste of elements, within a screen and between screens, tabs and projects. A copy
 * carries what its elements need: the blocks they place, the inputs they read and the states they
 * show in. A paste goes just after the selection, or at the end of the screen, with ids of its own,
 * and selects what it put there. A paste the screen cannot hold is refused with the reason, and
 * makes no step.
 *
 * Each command runs on the selection on its screen. The keys are Command or Control with C, X and
 * V. On a page, the browser's own copy, cut and paste events carry them (`useClipboardEvents`), so
 * the system clipboard holds the copy and another tab reads it; a menu runs a command with
 * `runClipboardCommand`, which reads and writes the clipboard where the browser allows it.
 */

/** What a command reads and changes: the open project, the view and the means to change both. */
export interface ClipboardContext {
  project: Project
  view: StudioView
  writable: boolean
  registry: ProjectRegistry
  dispatch: Dispatch
  setView: (change: Partial<StudioView>) => void
}

/** What a command did: its step's label and, for copy and cut, the clipboard's text; or why not. */
export type ClipboardOutcome =
  { ok: true; label: string; text?: string } | { ok: false; reason: string }

export type ClipboardCommandId = 'copy' | 'cut' | 'paste'

export interface ClipboardCommand {
  id: ClipboardCommandId
  /** The command's name in a menu. */
  label: string
  /** The key pressed with Command, or Control off a Mac. */
  key: 'c' | 'x' | 'v'
  /** Whether the command can run on the view as it is. */
  enabled(context: ClipboardContext): boolean
  /** Runs it. Paste takes the clipboard's text; with none, it pastes the last copy made here. */
  run(context: ClipboardContext, text?: string | null): ClipboardOutcome
}

/** The copy of the selection on its screen, as the clipboard's text. */
function copied(context: ClipboardContext): ClipboardOutcome & { ids?: string[]; screen?: string } {
  const target = selectionOnScreen(context.project, context.view)
  if (target === null || target.ids.length === 0) {
    return { ok: false, reason: 'Select elements on a screen to copy them.' }
  }
  const copy = copyNodes(context.project, target.screen.id, target.ids)
  if (!copy.ok) return { ok: false, reason: faultWords(copy.faults) }
  const text = encodeClip(copy.fragment)
  if (text === null) return { ok: false, reason: 'That is too much to copy at once.' }
  const count = copy.fragment.nodes.length
  return {
    ok: true,
    label: `Copy ${counted(count, 'element')}`,
    text,
    ids: target.ids,
    screen: target.screen.id,
  }
}

const COPY: ClipboardCommand = {
  id: 'copy',
  label: 'Copy',
  key: 'c',
  enabled: (context) => (selectionOnScreen(context.project, context.view)?.ids.length ?? 0) > 0,
  run(context) {
    const copy = copied(context)
    if (copy.ok && copy.text !== undefined) holdClip(copy.text)
    return copy.ok
      ? { ok: true, label: copy.label, ...(copy.text === undefined ? {} : { text: copy.text }) }
      : copy
  },
}

const CUT: ClipboardCommand = {
  id: 'cut',
  label: 'Cut',
  key: 'x',
  enabled: (context) => context.writable && COPY.enabled(context),
  run(context) {
    if (!context.writable) return { ok: false, reason: 'This tab only reads the project.' }
    const copy = copied(context)
    if (!copy.ok || copy.ids === undefined || copy.screen === undefined) return copy
    const { project } = context
    const screen = project.screens[copy.screen]
    if (screen === undefined) return { ok: false, reason: 'The screen is gone.' }
    // Each outermost element goes, and a part of a placed block goes from the block.
    const own = copy.ids.filter((id) => !id.includes('/'))
    const ops: Operation[] = []
    for (const place of outermost(screen, own)) {
      const removed = removeElement(project, screen.id, place.node.id)
      if (!removed.ok) return { ok: false, reason: faultWords(removed.faults) }
      ops.push(...removed.ops)
    }
    for (const address of copy.ids.filter((id) => id.includes('/'))) {
      if (own.includes(address.split('/')[0] as string)) continue
      ops.push({ type: 'element.remove', screen: screen.id, id: address })
    }
    const count = copy.ids.length
    const label = `Cut ${counted(count, 'element')}`
    const result = dispatchThroughBlocks(
      project,
      context.registry,
      context.dispatch,
    )(ops, { label })
    if (!result.ok) return { ok: false, reason: faultWords(result.faults) }
    if (copy.text !== undefined) holdClip(copy.text)
    context.setView({ selection: [] })
    return { ok: true, label, ...(copy.text === undefined ? {} : { text: copy.text }) }
  },
}

const PASTE: ClipboardCommand = {
  id: 'paste',
  label: 'Paste',
  key: 'v',
  enabled: (context) =>
    context.writable && selectionOnScreen(context.project, context.view) !== null,
  run(context, text) {
    if (!context.writable) return { ok: false, reason: 'This tab only reads the project.' }
    const source = text === undefined || text === null || text === '' ? heldClip() : text
    if (source === null) return { ok: false, reason: 'Copy elements first, then paste them here.' }
    const fragment = decodeClip(source)
    if (fragment === null) {
      return {
        ok: false,
        reason:
          'What you copied isn’t elements from Studio. Copy elements in Studio, then paste them here.',
      }
    }
    const { project } = context
    const target = selectionOnScreen(project, context.view)
    if (target === null) return { ok: false, reason: 'Open a screen to paste onto.' }
    const after = target.ids[target.ids.length - 1]
    const pasted = pasteNodes(project, fragment, {
      screen: target.screen.id,
      ...(after === undefined ? {} : { after }),
    })
    if (!pasted.ok) return { ok: false, reason: faultWords(pasted.faults) }
    // The paste is checked before it is a step, so a refusal says why here and makes no step.
    const checked = applyAll(project, pasted.ops, { registry: context.registry })
    if (!checked.ok) return { ok: false, reason: faultWords(checked.faults) }
    const label = `Paste ${counted(pasted.ids.length, 'element')} on “${screenWords(target.screen)}”`
    const result = context.dispatch(pasted.ops, { label })
    if (!result.ok) return { ok: false, reason: faultWords(result.faults) }
    context.setView({ screen: target.screen.id, selection: pasted.ids })
    return { ok: true, label }
  },
}

/** Copy, cut and paste, in a menu's order. */
export const CLIPBOARD_COMMANDS: readonly ClipboardCommand[] = [CUT, COPY, PASTE]

/**
 * The command the keys ask for, or `null`: Command or Control with C, X or V, and no other
 * modifier. In a text field the keys are the field's own.
 */
export function clipboardCommandFor(
  keys: Keys,
  target: EventTarget | null = null,
): ClipboardCommand | null {
  if (!(keys.metaKey || keys.ctrlKey) || keys.altKey || keys.shiftKey) return null
  if (typingIn(target)) return null
  const key = keys.key.toLowerCase()
  return CLIPBOARD_COMMANDS.find((command) => command.key === key) ?? null
}

/** The notice for a command that could not run, as the page shows it. */
function refusalNotice(command: ClipboardCommand, reason: string): Notice {
  return {
    tone: 'warning',
    title:
      command.id === 'paste'
        ? 'This can’t be pasted here'
        : `This can’t be ${command.id === 'cut' ? 'cut' : 'copied'}`,
    description: reason,
  }
}

/** Shows a notice as a toast, as the page shows the session's. */
const toastNotice = (notice: Notice) =>
  toast({
    tone: notice.tone,
    title: notice.title,
    ...(notice.description === undefined ? {} : { description: notice.description }),
  })

/**
 * Runs a command from a menu: copy and cut write the system clipboard where the browser lets the
 * page, and paste reads it, or the last copy made here when the browser does not.
 */
export async function runClipboardCommand(
  command: ClipboardCommand,
  context: ClipboardContext,
  notify: (notice: Notice) => void = toastNotice,
): Promise<ClipboardOutcome> {
  let text: string | null = null
  if (command.id === 'paste') {
    try {
      text = await navigator.clipboard.readText()
    } catch {
      text = null
    }
    // Text that is not Studio's copy, read from the system clipboard, gives way to the copy here.
    if (text !== null && decodeClip(text) === null && heldClip() !== null) text = null
  }
  const outcome = command.run(context, text)
  if (!outcome.ok) {
    notify(refusalNotice(command, outcome.reason))
    return outcome
  }
  if (outcome.text !== undefined) {
    try {
      await navigator.clipboard.writeText(outcome.text)
    } catch {
      // The copy is kept here; a paste in this page still reads it.
    }
  }
  return outcome
}

/**
 * Copy, cut and paste of the selection on the page's own clipboard events, which Command or Control
 * with C, X and V raise. The events leave a text field's own copy and paste alone, and a copy with
 * no element selected, such as of words on the page. `context` is read when an event comes, so the
 * listener is added once.
 */
export function useClipboardEvents(
  context: ClipboardContext | null,
  notify: (notice: Notice) => void = toastNotice,
): void {
  const latest = useRef(context)
  const told = useRef(notify)
  // Kept as each render commits, so an event right after a change reads the change.
  useLayoutEffect(() => {
    latest.current = context
    told.current = notify
  })
  useEffect(() => {
    const handle = (command: ClipboardCommand) => (event: ClipboardEvent) => {
      const current = latest.current
      if (current === null || typingIn(event.target)) return
      // Words selected on the page are the browser's to copy.
      if (command.id !== 'paste' && (window.getSelection()?.toString() ?? '') !== '') return
      if (command.id !== 'paste' && !COPY.enabled(current)) return
      event.preventDefault()
      const text =
        command.id === 'paste' ? (event.clipboardData?.getData('text/plain') ?? null) : null
      const outcome = command.run(current, text)
      if (!outcome.ok) {
        told.current(refusalNotice(command, outcome.reason))
        return
      }
      if (outcome.text !== undefined) event.clipboardData?.setData('text/plain', outcome.text)
    }
    const copy = handle(COPY)
    const cut = handle(CUT)
    const paste = handle(PASTE)
    document.addEventListener('copy', copy)
    document.addEventListener('cut', cut)
    document.addEventListener('paste', paste)
    return () => {
      document.removeEventListener('copy', copy)
      document.removeEventListener('cut', cut)
      document.removeEventListener('paste', paste)
    }
  }, [])
}
