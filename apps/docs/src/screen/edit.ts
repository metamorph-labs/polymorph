import { nodesOf } from './layout'
import type { EditRequest } from './protocol'

/**
 * A text of a drawn screen, edited where it is drawn (`edit` in `protocol.ts`).
 *
 * The frame finds the text node that holds the text among what the element draws, and moves it,
 * for the edit, into an editable span in its place. When the edit ends, the span is taken out and
 * the text node is put back as it was, with the text it had, because React drew it and will
 * change it when Studio draws the edited screen. So the drawing keeps the DOM React made, and the
 * edited text reaches the screen only through Studio's change to the screen.
 *
 * While the edit lasts, the keys and presses inside the span reach no member: a press on a link's
 * text does not follow it, and Enter in a button's text does not press it.
 */

export interface Editing {
  /** Ends the edit: keeps what the person typed, or keeps nothing. */
  finish: (keep: boolean) => void
}

/** The events kept from the members while a text is edited, besides the keys. */
const SHIELDED = [
  'keyup',
  'keypress',
  'pointerdown',
  'mousedown',
  'pointerup',
  'mouseup',
  'click',
] as const

/** The first text node among `roots` whose text is `text`, or that is `text` once trimmed. */
function textNodeOf(roots: readonly (Element | Text)[], text: string): Text | null {
  const nodes: Text[] = []
  for (const root of roots) {
    if (root instanceof Text) {
      nodes.push(root)
      continue
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      nodes.push(node as Text)
    }
  }
  return (
    nodes.find((node) => node.data === text) ??
    nodes.find((node) => node.data.trim() === text.trim() && text.trim() !== '') ??
    null
  )
}

/** Makes an element editable as plain text where the browser can, and as rich text otherwise. */
function editable(host: HTMLElement): void {
  try {
    host.contentEditable = 'plaintext-only'
  } catch {
    host.contentEditable = 'true'
  }
}

/**
 * Starts an edit of the text `request.text` that the element `request.element` draws, and calls
 * `done` once with the text it ends with, or `null` when the person keeps nothing. `null` when
 * the element draws no such text.
 */
export function startEdit(
  container: Element,
  request: Pick<EditRequest, 'element' | 'text' | 'multiline'>,
  done: (text: string | null) => void,
): Editing | null {
  const node = textNodeOf(nodesOf(container, request.element), request.text)
  if (node === null) return null
  const original = node.data
  const host = document.createElement('span')
  editable(host)
  host.setAttribute('role', 'textbox')
  host.setAttribute('aria-label', 'Text')
  if (request.multiline) host.setAttribute('aria-multiline', 'true')
  node.replaceWith(host)
  host.append(node)

  const inside = (event: Event) => event.target instanceof Node && host.contains(event.target)
  let finished = false

  const finish = (keep: boolean) => {
    if (finished) return
    finished = true
    window.removeEventListener('keydown', onKey, true)
    for (const type of SHIELDED) window.removeEventListener(type, shield, true)
    host.removeEventListener('blur', onBlur)
    const text = request.multiline ? host.innerText.replace(/\n$/, '') : (host.textContent ?? '')
    host.replaceWith(node)
    node.data = original
    done(keep ? text : null)
  }

  // Keys inside the span are the edit's: Enter ends it, Escape drops it, and no member hears them.
  const onKey = (event: KeyboardEvent) => {
    if (!inside(event)) return
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      finish(false)
    } else if (event.key === 'Enter' && !(event.shiftKey && request.multiline)) {
      event.preventDefault()
      finish(true)
    }
  }
  // Presses inside the span place the caret and reach no member: a link's text is not followed.
  const shield = (event: Event) => {
    if (!inside(event)) return
    event.stopPropagation()
    if (event.type === 'click') event.preventDefault()
  }
  const onBlur = () => finish(true)

  window.addEventListener('keydown', onKey, true)
  for (const type of SHIELDED) window.addEventListener(type, shield, true)
  host.addEventListener('blur', onBlur)

  host.focus()
  const range = document.createRange()
  range.selectNodeContents(host)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
  return { finish }
}
