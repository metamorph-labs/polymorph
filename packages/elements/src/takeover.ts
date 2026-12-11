/**
 * What a reader did to a server's rendering of an element before the element
 * took it over (`polymorph prerender`): the text typed into a field, a box or
 * a radio checked, an option chosen, the focus and the selection in a field.
 * The element reads it from the server's rendering before it removes it, and
 * gives it to its member's rendering once that has rendered (`element.ts`).
 */

/** The controls a reader changes without a script, in document order. A hidden or file input is left out. */
const CONTROLS = 'input:not([type="hidden"]):not([type="file"]),textarea,select'

/** The elements that take the focus, in document order. */
const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]'

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

/** One control the reader changed: its place among the controls, its name, its kind, and what it holds. */
interface Changed {
  readonly at: number
  readonly name: string
  readonly kind: string
  readonly value?: string
  readonly checked?: boolean
  readonly selected?: readonly boolean[]
}

/** The element that held the focus, by its place, and the selection in it. */
interface Focus {
  readonly at: number
  readonly among: 'controls' | 'focusable'
  readonly name: string
  readonly kind: string
  readonly selection: readonly [number, number, 'forward' | 'backward' | 'none'] | null
}

export interface ReaderInput {
  readonly changed: readonly Changed[]
  readonly focus: Focus | null
}

const ticks = (control: Control): control is HTMLInputElement =>
  control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio')

const kindOf = (element: Element): string =>
  element instanceof HTMLInputElement ? `input:${element.type}` : element.localName

/** A control's name; a checkbox's or a radio's with its value, as several share a name. */
function nameOf(element: Element): string {
  const name = element.getAttribute('name') ?? ''
  if (name === '' || !(element instanceof HTMLInputElement) || !ticks(element)) return name
  return `${name}=${element.value}`
}

/** The options a select shows chosen when the page loads, as its markup sets them. */
function chosenByMarkup(select: HTMLSelectElement): boolean[] {
  const chosen = [...select.options].map((option) => option.defaultSelected)
  if (!select.multiple && !chosen.includes(true)) {
    const first = [...select.options].findIndex((option) => !option.disabled)
    if (first !== -1) chosen[first] = true
  }
  return chosen
}

/** What a control holds that differs from its markup, or `null`. */
function changeOf(control: Control): Omit<Changed, 'at' | 'name' | 'kind'> | null {
  if (control instanceof HTMLSelectElement) {
    const selected = [...control.options].map((option) => option.selected)
    const markup = chosenByMarkup(control)
    return selected.some((one, index) => one !== markup[index]) ? { selected } : null
  }
  if (ticks(control)) {
    return control.checked === control.defaultChecked ? null : { checked: control.checked }
  }
  return control.value === control.defaultValue ? null : { value: control.value }
}

/** The selection in a field that holds one, or `null`. */
function selectionOf(element: Element): Focus['selection'] {
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) return null
  try {
    const { selectionStart, selectionEnd, selectionDirection } = element
    if (selectionStart === null || selectionEnd === null) return null
    return [selectionStart, selectionEnd, selectionDirection ?? 'none']
  } catch {
    return null
  }
}

/** What a reader did to the rendering inside `root`; `null` when they did nothing. */
export function readerInput(root: Element): ReaderInput | null {
  const controls = [...root.querySelectorAll<Control>(CONTROLS)]
  const changed = controls.flatMap((control, at) => {
    const change = changeOf(control)
    return change === null ? [] : [{ at, name: nameOf(control), kind: kindOf(control), ...change }]
  })
  const active = root.ownerDocument.activeElement
  let focus: Focus | null = null
  if (active !== null && active !== root && root.contains(active)) {
    const at = controls.indexOf(active as Control)
    focus =
      at === -1
        ? {
            at: [...root.querySelectorAll(FOCUSABLE)].indexOf(active),
            among: 'focusable',
            name: '',
            kind: kindOf(active),
            selection: null,
          }
        : {
            at,
            among: 'controls',
            name: nameOf(active),
            kind: kindOf(active),
            selection: selectionOf(active),
          }
  }
  return changed.length === 0 && focus === null ? null : { changed, focus }
}

/**
 * The element in `candidates` that stands where a reader's element stood: the
 * one of its name, when one alone has it, and otherwise the one at its place,
 * if that is of its kind.
 */
function counterpart<T extends Element>(
  candidates: readonly T[],
  { at, name, kind }: { at: number; name: string; kind: string },
): T | null {
  const named = name === '' ? [] : candidates.filter((candidate) => nameOf(candidate) === name)
  const found = named.length === 1 ? named[0] : candidates[at]
  return found !== undefined && kindOf(found) === kind ? found : null
}

/** Fires what a person's input fires on a control: `input`, and `change` once they have left it. */
function notify(control: Control, left: boolean): void {
  control.dispatchEvent(
    control instanceof HTMLSelectElement
      ? new Event('input', { bubbles: true, composed: true })
      : new InputEvent('input', {
          bubbles: true,
          composed: true,
          inputType: 'insertReplacementText',
        }),
  )
  if (left) control.dispatchEvent(new Event('change', { bubbles: true }))
}

/** Chooses a select's options as a reader left them; whether that changed any. */
function choose(select: HTMLSelectElement, selected: readonly boolean[]): boolean {
  const options = [...select.options]
  if (options.length !== selected.length) return false
  let changed = false
  options.forEach((option, index) => {
    if (option.selected === selected[index]) return
    option.selected = selected[index] === true
    changed = true
  })
  return changed
}

/**
 * Gives what a reader did to the member's rendering inside `root`. Each control
 * takes the value, the check or the options the reader left, through what a
 * person's input fires, so the member and a value the page holds for it follow:
 * a field `input`, and `change` when the reader has left it; a checkbox or a
 * radio a click; a select `input` and `change`. Then the element that held the
 * focus takes it, with its selection.
 */
export function giveReaderInput(root: Element, input: ReaderInput): void {
  const controls = [...root.querySelectorAll<Control>(CONTROLS)]
  const focus =
    input.focus === null
      ? null
      : input.focus.among === 'controls'
        ? counterpart(controls, input.focus)
        : counterpart([...root.querySelectorAll(FOCUSABLE)], input.focus)
  for (const change of input.changed) {
    const control = counterpart(controls, change)
    if (control === null || control.disabled) continue
    if (change.checked !== undefined) {
      if (ticks(control) && control.checked !== change.checked) control.click()
    } else if (change.selected !== undefined) {
      if (control instanceof HTMLSelectElement && choose(control, change.selected)) {
        notify(control, true)
      }
    } else if (
      change.value !== undefined &&
      !(control instanceof HTMLSelectElement) &&
      control.value !== change.value
    ) {
      control.value = change.value
      notify(control, control !== focus)
    }
  }
  if (!(focus instanceof HTMLElement)) return
  focus.focus({ preventScroll: true })
  const selection = input.focus?.selection
  if (selection === null || selection === undefined) return
  try {
    ;(focus as HTMLInputElement).setSelectionRange(...selection)
  } catch {
    // A field whose type holds no selection (`email`, `number`) keeps the browser's.
  }
}
