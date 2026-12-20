'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { parsePartial } from '@polymorph/screen/partial'
import {
  createScreen,
  type ScreenOptions,
  type Screen,
  type ScreenAction,
  type ScreenFault,
  type ScreenUpdate,
} from '@polymorph/screen/walk'
import type { ScreenVocabulary } from '@polymorph/screen'

import { ScreenDrawing, type DrawOptions } from './draw'
import { selectionFor, vocabularyFor } from './members'

/**
 * `process.env.NODE_ENV` is the bare member expression a bundler replaces, so
 * the warning drops out of a production build, as `useDevWarning`'s does. It
 * is declared here and not taken from the engine's `devWarning`, because the
 * screen's modules are also checked for a server with no DOM types, which the
 * engine's index needs.
 */
declare const process: { env: { NODE_ENV?: string } }

/**
 * The frame timer, declared for the same reason: the browser's, which an effect calls, and no
 * render on a server does.
 */
declare function requestAnimationFrame(callback: () => void): number
declare function cancelAnimationFrame(handle: number): void

/**
 * A screen kept for a component's life, and `ScreenView`, which draws one.
 *
 * The screen is made once, from the first render's props, with no handler: a
 * render runs nothing a host sees, so a render React discards, a second one
 * in strict mode or one on a server tells the host nothing. After each
 * commit the screen is brought to the props: the host's handlers, then the
 * document, the data, the design project's blocks, assets and state, whether
 * more is to come and where the text ends. A change the screen draws
 * notifies the drawing, which redraws the nodes it reached before the browser
 * paints.
 */

/** What a screen is drawn from. Each field may change between renders. */
export interface ScreenSource {
  /**
   * The run-time vocabulary to resolve the document against. `ScreenView`
   * reads it from a map made by `createScreenMembers`; `useScreen` uses the
   * complete generated vocabulary when this is absent.
   */
  vocabulary?: ScreenVocabulary
  /**
   * The document, whole or as far as it has arrived: a `polymorph-screen/1`
   * screen spec. Give `document` or `text`.
   */
  document?: unknown
  /**
   * A model's answer so far, as text. The document is read from it
   * (`parsePartial`), and the screen draws what has arrived: an element once
   * every prop it requires is written and the text has moved past its own
   * fields, never with part of them.
   */
  text?: string
  /** The host's data, by input name. A new object with the same values redraws nothing. */
  data?: Readonly<Record<string, unknown>>
  /**
   * The design project's blocks, by id, for a document that places them
   * (`$block`). A block the host does not give is a fault, and is drawn as
   * nothing.
   */
  blocks?: ScreenOptions['blocks']
  /** The text each of the design project's assets is drawn as, by id (`$asset`). */
  assets?: ScreenOptions['assets']
  /**
   * The id of the state to draw a document with states in: the first it
   * declares when absent. Its data fills each input `data` leaves out.
   */
  state?: string
  /**
   * Whether more of the document is still to come: no fault is reported for
   * what has not arrived yet. With `text`, it is whether the text's document
   * has not yet closed, unless given.
   */
  streaming?: boolean
  /**
   * Where the text ends, beside a `document` a host read with `parsePartial`
   * itself: its `cut`. While `streaming`, an element the cut is still inside
   * waits until its props are written, as it does with `text`. A streaming
   * `document` with no `cut` draws every element that has arrived, with the
   * props it has so far; a member that throws for one that has not arrived
   * draws nothing until the document is whole. Read from the text with `text`.
   */
  cut?: string | null
  /**
   * The path of the string still being written, beside a `document` a host
   * read with `parsePartial` itself: its `open`. That string is drawn only
   * where it reads as what it will say. Read from the text with `text`.
   */
  open?: string | null
  /**
   * The members and exception primitives the screen may draw, by name; a part
   * comes with its member. Every member React draws when absent, except one
   * that hosts another library's code (`ThirdParty`). The same list builds the
   * card the model writes from (`runtimeCard({ members })`) and checks its
   * answer (`checkScreen(document, { members })`). Read when the screen is
   * made: a different list makes a new screen.
   */
  allow?: readonly string[]
  /**
   * Whether the screen passes addresses: `allowed` (the default), each held
   * to the schemes a screen may hold, or `refused`, none. Under `refused`, no
   * link target, picture or recording the document writes or binds reaches a
   * member, each is a fault, and a member that cannot be drawn without one
   * (`Link`, `Image`, `Markdown`) is not drawn. The same value builds the card
   * (`runtimeCard({ members, addresses })`) and checks the answer. Read when
   * the screen is made: a different value makes a new screen.
   */
  addresses?: ScreenOptions['addresses']
  /**
   * What fills a data input the host gave no value for: nothing (`absent`, the
   * default), or a sample of its type (`sample`), which a picture of the screen
   * asks for. Read when the screen is made.
   */
  fill?: 'absent' | 'sample'
  /**
   * Told each action: a member called a callback input that returns nothing.
   * A promise it returns is what the member waits on (a ConfirmDialog stays
   * pending while the host saves).
   */
  onAction?: (action: ScreenAction) => unknown
  /**
   * Told each fault once, when it first appears: a prop the member does not
   * take, a component the screen may not draw, an address it may not hold, a
   * member that threw, and text that stops being JSON. Without it, a
   * development build warns once for each fault instead.
   */
  onFault?: (fault: ScreenFault) => void
}

/** Whether two data records hold the same values under the same names. */
function sameData(
  a: Readonly<Record<string, unknown>> | undefined,
  b: Readonly<Record<string, unknown>> | undefined,
): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && Object.is(a[key], b[key]))
  )
}

/**
 * Tells the host a fault through its `onFault`. A host that gives none is
 * told in a development build, as a warning, once for each fault as the
 * screen tells it, so a faulty document drawn with no listener is not silent
 * while the host is built.
 */
function tellFault(onFault: ((fault: ScreenFault) => void) | undefined, fault: ScreenFault): void {
  if (onFault !== undefined) onFault(fault)
  else if (process.env.NODE_ENV !== 'production')
    console.warn(
      `polymorph: ScreenView: a fault at ${fault.path}: ${fault.message}. Give \`onFault\` to handle a screen's faults.`,
    )
}

/** The fields of a screen a host can change after it is made. */
interface Given extends Required<
  Pick<ScreenUpdate, 'document' | 'data' | 'streaming' | 'open' | 'cut'>
> {
  blocks: ScreenOptions['blocks']
  assets: ScreenOptions['assets']
  state: ScreenOptions['state']
}

/**
 * The latest text admitted to parsing. While a stream is active, many network
 * chunks can arrive in one paint; only the newest one is parsed and walked.
 * Ending a stream is immediate, so its final faults and complete document are
 * never left waiting for another frame.
 */
function useFramedText(text: string | undefined, streaming: boolean): string | undefined {
  interface FramedText {
    given: string | undefined
    streaming: boolean
    framed: string | undefined
  }
  const [remembered, setRemembered] = useState<FramedText>({
    given: text,
    streaming,
    framed: text,
  })
  let current = remembered
  if (remembered.given !== text || remembered.streaming !== streaming) {
    current = {
      given: text,
      streaming,
      // The first chunk and the final flush are immediate. Only later chunks
      // in the same active stream wait for its next paint.
      framed: !streaming || !remembered.streaming ? text : remembered.framed,
    }
    setRemembered(current)
  }
  const frame = useRef<number | null>(null)

  useLayoutEffect(() => {
    if (!current.streaming) {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
      return
    }
    if (current.given === current.framed) return
    if (frame.current !== null) return
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      setRemembered((latest) => ({ ...latest, framed: latest.given }))
    })
  }, [current.framed, current.given, current.streaming])
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    },
    [],
  )

  return current.framed
}

/**
 * A screen for the component's life, kept up to date with `source`: what
 * `ScreenView` draws. Use it to draw the screen with `ScreenDrawing`
 * elsewhere, or to read what the screen knows (`values`, `fills`, `faults`).
 */
export function useScreenWithVocabulary(
  source: ScreenSource,
  vocabulary: ScreenVocabulary,
): Screen {
  const text = useFramedText(source.text, source.streaming === true)
  const read = useMemo(() => (text === undefined ? null : parsePartial(text)), [text])
  const given: Given = {
    document: read === null ? source.document : read.document,
    data: source.data ?? {},
    blocks: source.blocks,
    assets: source.assets,
    state: source.state,
    streaming: source.streaming ?? (read !== null && !read.complete),
    open: read === null ? (source.open ?? null) : read.open,
    cut: read === null ? (source.cut ?? null) : read.cut,
  }

  // A screen depends on the members it may draw, the addresses it passes and how it fills an
  // input, so a change to any makes a new one. The key is the three as text.
  const key = JSON.stringify([
    source.fill ?? 'absent',
    source.allow ?? null,
    source.addresses ?? 'allowed',
  ])
  const make = () => ({
    key,
    vocabulary,
    given,
    screen: createScreen({
      ...given,
      vocabulary,
      framework: 'react',
      fill: source.fill ?? 'absent',
      addresses: source.addresses ?? 'allowed',
      ...(source.allow === undefined ? {} : { members: source.allow }),
    }),
  })
  const [made, setMade] = useState(make)
  let current = made
  if (made.key !== key || made.vocabulary !== vocabulary) {
    current = make()
    setMade(current)
  }
  const { screen } = current

  // The host's handlers, as they are at the last commit. The screen calls them through these.
  const handlers = useRef({ onAction: source.onAction, onFault: source.onFault })
  useLayoutEffect(() => {
    handlers.current = { onAction: source.onAction, onFault: source.onFault }
  })

  // What the screen was last given, so a render that changes nothing changes nothing.
  const last = useRef<{ screen: Screen; given: Given }>({ screen, given: current.given })
  const told = useRef<Screen | null>(null)

  useLayoutEffect(() => {
    screen.update({
      onAction: (action) => handlers.current.onAction?.(action),
      onFault: (fault) => tellFault(handlers.current.onFault, fault),
    })
    // The faults found before the host listened: the first drawing's, and those its nodes
    // reported. Told once for each screen, though strict mode runs this twice.
    if (told.current !== screen) {
      told.current = screen
      for (const fault of screen.faults) tellFault(handlers.current.onFault, fault)
    }
    return () => screen.update({ onAction: undefined, onFault: undefined })
  }, [screen])

  useLayoutEffect(() => {
    // A screen made in this render was made with what this render gives it.
    const before = last.current.screen === screen ? last.current.given : current.given
    const change: ScreenUpdate = {}
    if (!Object.is(before.document, given.document)) change.document = given.document
    if (!sameData(before.data, given.data)) change.data = given.data
    if (before.blocks !== given.blocks) change.blocks = given.blocks
    if (before.assets !== given.assets) change.assets = given.assets
    if (before.state !== given.state) change.state = given.state
    if (before.streaming !== given.streaming) change.streaming = given.streaming
    if (before.open !== given.open) change.open = given.open
    if (before.cut !== given.cut) change.cut = given.cut
    last.current = { screen, given }
    if (Object.keys(change).length > 0) screen.update(change)
  })

  // Text that stops being JSON before it ends is a fault of the answer, not of a node. It is told
  // once, though strict mode runs this twice.
  const error = read?.error ?? null
  const fault =
    error === null ? null : `the answer stops being JSON at character ${error.at}: ${error.message}`
  const toldError = useRef<string | null>(null)
  useEffect(() => {
    if (fault === null || toldError.current === fault) return
    toldError.current = fault
    tellFault(handlers.current.onFault, { path: '$', message: fault })
  }, [fault])

  return screen
}

export interface ScreenViewProps extends ScreenSource, DrawOptions {}

/**
 * Draws `props` against `vocabulary`: what each view does once it has chosen one. It is a hook,
 * since it keeps the screen in state, so the module of a view that calls it runs on the client.
 */
export function useScreenDrawing(
  props: ScreenViewProps,
  vocabulary: ScreenVocabulary,
  allow: readonly string[] | undefined,
): ReactNode {
  const source: ScreenSource = {
    ...props,
    vocabulary,
    ...(props.allow === undefined && allow !== undefined ? { allow } : {}),
  }
  const screen = useScreenWithVocabulary(source, vocabulary)
  return (
    <ScreenDrawing
      screen={screen}
      members={props.members}
      faults={props.faults}
      renderFault={props.renderFault}
      renderBinding={props.renderBinding}
      decorate={props.decorate}
      fallback={props.fallback}
    />
  )
}

/**
 * A screen a model wrote, drawn with only the members the host selected, in
 * the host's theme. It is `ScreenView` without the complete vocabulary: the
 * map `createScreenMembers` makes carries the metadata of the members it
 * names, and that map is the allowlist, so an application ships the members
 * and the metadata it imports and no others.
 *
 * ```tsx
 * import { Button, Heading, Stack } from '@polymorph/react-ui/screen'
 * import { createScreenMembers, SelectiveScreenView } from '@polymorph/react/screen'
 *
 * const members = createScreenMembers({ Button, Heading, Stack })
 *
 * <SelectiveScreenView
 *   text={answer}
 *   streaming={!done}
 *   members={members}
 *   data={{ tickets }}
 *   onAction={({ name, args, values }) => agent.send({ name, args, values })}
 * />
 * ```
 *
 * It throws for a member map that carries no vocabulary, because it has none
 * to fall back on: pass a map made by `createScreenMembers`, a `vocabulary`,
 * or draw with `ScreenView`, which holds the complete one.
 */
export function SelectiveScreenView(props: ScreenViewProps): ReactNode {
  const selection = selectionFor(props.members)
  const vocabulary = props.vocabulary ?? selection?.vocabulary ?? vocabularyFor(props.members)
  if (vocabulary === null) {
    throw new Error(
      'SelectiveScreenView: pass a map made by createScreenMembers, or a vocabulary beside a custom member map; ScreenView draws any map with the complete vocabulary',
    )
  }
  return useScreenDrawing(props, vocabulary, selection?.names)
}
