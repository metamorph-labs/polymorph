import type { ScreenCheck } from '@polymorph/screen/check'
import type { AddressPolicy, JsonValue } from '@polymorph/screen'

import type { FaultDisplay } from './draw'
import type { Controller, ScreenState } from './drawing'

/**
 * `<poly-screen>`: a run-time screen as an element. It is written by hand, as
 * `poly-icon` is; it is not a member, has no Solid member behind it, and no
 * description generates it.
 *
 * It draws a `polymorph-screen/1` document from one of three places, the
 * first that holds one: its `spec` property (the document as an object), its
 * `text` property (a model's answer so far, read with `parsePartial`), or a
 * `<script type="application/json">` child, for a page a server renders.
 *
 * - **Attributes and properties.** `data` (property) is the host's data by
 *   input name. `streaming` (attribute and property) says more of the
 *   document is to come. `members` (attribute, a JSON array or names separated
 *   by spaces, and property) is the members the host allows; a value that
 *   cannot be read allows none and is a fault at the path `members`.
 *   `addresses` (attribute and property) is `allowed`, the default, or
 *   `refused`, which passes no address the document writes or binds and draws
 *   no member that needs one. `faults` (attribute and property) is `hidden`,
 *   the default, or `inline`, which draws a fault in its node's place. A
 *   property set before the element is defined is read when it is.
 * - **Events.** `poly-action` when a member calls one of the document's
 *   callback inputs, with `detail` `{ name, args, values, changed }`
 *   (`changed` names the controls the person changed); a listener hands
 *   the member a promise with `event.waitUntil`. `poly-fault` when something
 *   cannot be drawn, with `detail` `{ path, message, component? }`. Both bubble
 *   and are composed.
 * - **Script.** `values` is each named control's current value, and
 *   `changed` the names of those the person changed. `check()`
 *   resolves to what `checkScreen` says of the document it draws, and, for
 *   `text` once `streaming` is off, what `checkAnswer` says of the answer, so
 *   an answer that ended before its document did is a fault.
 * - **Box.** It draws in the light DOM and, while it draws, carries the custom
 *   state `poly-host`, which the foundation's host rule gives `display:
 *   contents`: the screen lays out as content of the element's parent, as a
 *   member's element does, and a host sizes the screen by the element around
 *   it.
 * - **Code.** This module imports nothing at once. The renderer, the small
 *   member catalogue, the admitted metadata fragments and `parsePartial` load
 *   the first time an element connects; the validator loads the first time
 *   `check()` is called.
 */

/** The tag. */
export const SCREEN_TAG = 'poly-screen'

const loadDrawing = () => import('./drawing')
const loadCheck = () => import('./check')

/** The properties a page may set before the element is defined. */
const PROPERTIES = ['spec', 'text', 'data', 'streaming', 'members', 'addresses', 'faults'] as const

/** `HTMLElement`, or a stand-in where there is no DOM, so the module loads in Node. */
const Base: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as unknown as typeof HTMLElement) : HTMLElement

/** A boolean attribute: present, unless it says `false`. */
const present = (value: string | null): boolean => value !== null && value !== 'false'

/** Members read from the page, or why they cannot be read: then the element allows none. */
interface Members {
  members: readonly string[] | undefined
  fault: string | null
}

/** A list of names, or a fault for anything else. */
function listed(value: unknown, source: string): Members {
  if (Array.isArray(value) && value.every((name) => typeof name === 'string')) {
    return { members: [...(value as string[])], fault: null }
  }
  return {
    members: [],
    fault: `${source} is not a list of member names, so no member is drawn`,
  }
}

/**
 * The `members` attribute: a JSON array of names, or names separated by
 * spaces. An absent attribute allows the elements' default members; one that
 * cannot be read allows none.
 */
function membersOf(value: string | null): Members {
  if (value === null) return { members: undefined, fault: null }
  const text = value.trim()
  if (!text.startsWith('[')) return { members: text === '' ? [] : text.split(/\s+/), fault: null }
  try {
    return listed(JSON.parse(text) as unknown, `the members attribute ${JSON.stringify(value)}`)
  } catch {
    return listed(undefined, `the members attribute ${JSON.stringify(value)}`)
  }
}

const displayOf = (value: unknown): FaultDisplay => (value === 'inline' ? 'inline' : 'hidden')

/** The address policy a page gave: `refused`, or `allowed` for anything else. */
const policyOf = (value: unknown): AddressPolicy => (value === 'refused' ? 'refused' : 'allowed')

export class PolyScreen extends Base {
  static get observedAttributes(): string[] {
    return ['streaming', 'members', 'addresses', 'faults']
  }

  #spec: unknown = undefined
  #text: string | undefined = undefined
  #data: Readonly<Record<string, unknown>> | undefined = undefined
  #streaming = false
  #members: readonly string[] | undefined = undefined
  #membersFault: string | null = null
  #addresses: AddressPolicy = 'allowed'
  #faults: FaultDisplay = 'hidden'
  #controller: Controller | null = null
  #loading = false
  #frame: number | null = null
  readonly #internals: ElementInternals | null = null

  constructor() {
    super()
    try {
      const internals = this.attachInternals()
      // Tried once here, so an engine that refuses the state fails here and not at each drawing.
      internals.states.add('poly-host')
      internals.states.delete('poly-host')
      this.#internals = internals
    } catch {
      // An engine without custom states draws the element as an inline box.
    }
    // A property a script set before the element was defined is set again through its accessor.
    for (const name of PROPERTIES) {
      if (!Object.prototype.hasOwnProperty.call(this, name)) continue
      const value = (this as unknown as Record<string, unknown>)[name]
      delete (this as unknown as Record<string, unknown>)[name]
      ;(this as unknown as Record<string, unknown>)[name] = value
    }
  }

  /** The document, as an object. */
  get spec(): unknown {
    return this.#spec
  }
  set spec(value: unknown) {
    this.#spec = value
    this.#sync()
  }

  /** A model's answer so far: prose, then a fenced `json` block, or the document alone. */
  get text(): string | undefined {
    return this.#text
  }
  set text(value: string | undefined) {
    this.#text = typeof value === 'string' ? value : undefined
    this.#sync(true)
  }

  /** The host's data, by input name. */
  get data(): Readonly<Record<string, unknown>> | undefined {
    return this.#data
  }
  set data(value: Readonly<Record<string, unknown>> | undefined) {
    this.#data = typeof value === 'object' && value !== null ? value : undefined
    this.#sync()
  }

  /** Whether more of the document is to come. */
  get streaming(): boolean {
    return this.#streaming
  }
  set streaming(value: boolean) {
    this.#streaming = value === true
    this.#sync()
  }

  /**
   * The members the host allows, by name; every member the elements draw but
   * the code hosts when absent (`undefined` or `null`). A value that is not a
   * list of names allows none, and is a fault.
   */
  get members(): readonly string[] | undefined {
    return this.#members
  }
  set members(value: readonly string[] | undefined) {
    const read: Members =
      value === undefined || value === null
        ? { members: undefined, fault: null }
        : listed(value, `the members property ${JSON.stringify(value)}`)
    this.#members = read.members
    this.#membersFault = read.fault
    this.#sync()
  }

  /**
   * `allowed`: an address the document writes or binds is passed when it is one a screen may
   * hold. `refused`: none is passed, and a member that cannot be drawn without one is not drawn.
   * A change starts the drawing again.
   */
  get addresses(): AddressPolicy {
    return this.#addresses
  }
  set addresses(value: AddressPolicy) {
    this.#addresses = policyOf(value)
    this.#sync()
  }

  /** `hidden`: a node that cannot be drawn draws nothing. `inline`: its fault is drawn in its place. */
  get faults(): FaultDisplay {
    return this.#faults
  }
  set faults(value: FaultDisplay) {
    this.#faults = displayOf(value)
    this.#sync()
  }

  /** Each named control's current value, by its name. */
  get values(): Readonly<Record<string, JsonValue>> {
    return this.#controller?.values ?? {}
  }

  /** The names in `values` whose value the person chose, in document order. */
  get changed(): readonly string[] {
    return this.#controller?.changed ?? []
  }

  /**
   * What `checkScreen` says of the document the element draws, with its members and its address
   * policy. For a model's answer set as `text`, once `streaming` is off, it is what `checkAnswer`
   * says, so an answer that ended before its document did is a fault.
   */
  async check(): Promise<ScreenCheck> {
    const [{ checkAnswer, checkScreen }, { sourceOf }, { loadScreenVocabulary }] =
      await Promise.all([loadCheck(), loadDrawing(), import('./vocabulary.gen')])
    const { document, fault } = sourceOf(this, this.#state())
    if (fault !== null) return { ok: false, faults: [{ path: '$', message: fault }] }
    const options = {
      addresses: this.#addresses,
      vocabulary: await loadScreenVocabulary(this.#members),
      ...(this.#members === undefined ? {} : { members: this.#members }),
    }
    try {
      if (this.#spec === undefined && this.#text !== undefined && !this.#streaming) {
        const { ok, faults } = checkAnswer(this.#text, options)
        return { ok, faults }
      }
      return checkScreen(document, options)
    } catch (error) {
      // A document nested deeper than the validator reads.
      const message = `the document cannot be read: ${error instanceof Error ? error.message : String(error)}`
      return { ok: false, faults: [{ path: '$', message }] }
    }
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    if (name === 'streaming') this.#streaming = present(value)
    else if (name === 'members') {
      const read = membersOf(value)
      this.#members = read.members
      this.#membersFault = read.fault
    } else if (name === 'addresses') this.#addresses = policyOf(value)
    else if (name === 'faults') this.#faults = displayOf(value)
    this.#sync()
  }

  connectedCallback(): void {
    if (this.#controller !== null || this.#loading) return
    this.#loading = true
    loadDrawing().then(
      async ({ control }) => {
        if (!this.isConnected || this.#controller !== null) {
          this.#loading = false
          return
        }
        try {
          const controller = await control(this, () => this.#state())
          this.#loading = false
          if (!this.isConnected || this.#controller !== null) {
            controller.dispose()
            return
          }
          this.#controller = controller
        } catch (error) {
          this.#loading = false
          // Drawing never throws for a document; anything else is the page's to hear.
          reportError(error)
          return
        }
        this.#internals?.states.add('poly-host')
      },
      (error: unknown) => {
        this.#loading = false
        console.error('polymorph: the code that draws poly-screen did not load', error)
      },
    )
  }

  disconnectedCallback(): void {
    // A move within the document connects the element again in the same task.
    queueMicrotask(() => {
      if (this.isConnected || this.#controller === null) return
      if (this.#frame !== null) cancelAnimationFrame(this.#frame)
      this.#frame = null
      this.#controller.dispose()
      this.#controller = null
      this.#internals?.states.delete('poly-host')
    })
  }

  #state(): ScreenState {
    return {
      spec: this.#spec,
      text: this.#text,
      data: this.#data,
      streaming: this.#streaming,
      members: this.#members,
      membersFault: this.#membersFault,
      addresses: this.#addresses,
      faults: this.#faults,
    }
  }

  #sync(streamChunk = false): void {
    if (streamChunk && this.#streaming && this.#controller !== null) {
      if (this.#frame !== null) return
      this.#frame = requestAnimationFrame(() => {
        this.#frame = null
        this.#controller?.sync()
      })
      return
    }
    if (this.#frame !== null) cancelAnimationFrame(this.#frame)
    this.#frame = null
    this.#controller?.sync()
  }
}

/** Defines `<poly-screen>`, once. Defining it again keeps the element that holds the tag. */
export function definePolyScreen(): typeof PolyScreen {
  const existing = customElements.get(SCREEN_TAG)
  if (existing !== undefined) return existing as unknown as typeof PolyScreen
  customElements.define(SCREEN_TAG, PolyScreen)
  return PolyScreen
}

declare global {
  interface HTMLElementTagNameMap {
    'poly-screen': PolyScreen
  }
}
