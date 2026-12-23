import { Text } from '@polymorph/react-ui'
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'

import {
  FRAME_PROTOCOL,
  readFrameMessage,
  type DrawMessage,
  type DrawnMessage,
  type EditedMessage,
  type FrameFault,
  type FrameMessage,
  type ParentMessage,
  type SnapshotMessage,
} from '../../screen/protocol'
import styles from './screen-frame.module.css'

/**
 * One screen of a design project, drawn live in the screen page (`screen.html`) inside a
 * sandboxed frame, at a device's width and scaled down to fit the space it is given, with the
 * device's name under it.
 *
 * The frame is `sandbox="allow-scripts"` and nothing more, so its document has an opaque origin:
 * it cannot reach Studio's page, its storage or its cookies, whatever the screen holds. The two
 * talk by `postMessage` in the protocol `protocol.ts` writes down, and each side reads every
 * message it is sent and takes one only from the other's window.
 *
 * A change to what is drawn is sent as a `draw`. A change to the look alone (the theme sheet, the
 * fonts, the pairing's names, the mode or the views the screen is seen through, with the same
 * screen, blocks, assets, direction, state and data as before, by identity) is sent as a `patch`,
 * which swaps the sheet in the frame and draws nothing again.
 *
 * As a still picture (`still`), the frame draws once, takes a picture of its page
 * (`snapshot.ts`) and is removed, and the picture is shown in its place: a canvas of many screens
 * keeps one live document. A new request draws again in a frame under the picture, and the new
 * picture replaces the old one.
 *
 * Over the frame, at its scale, the caller may draw a layer of its own (`overlay`): Studio's
 * marks of the selection and what is under the pointer, placed from the `layout` each drawing
 * reports. Nothing of it enters the frame.
 *
 * Harness, because no member draws another document at a device's size.
 */

/** The devices a screen is drawn at, with the size of their window in CSS pixels. */
export const DEVICES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 834, height: 1194 },
  desktop: { width: 1280, height: 800 },
} as const

export type Device = keyof typeof DEVICES

/** What a frame is asked to draw: a `draw` message without its envelope. */
export type FrameRequest = Omit<DrawMessage, 'protocol' | 'kind' | 'id'>

/** What a frame says once it has drawn or patched: its page's size and where each element is. */
export type FrameDrawn = Omit<DrawnMessage, 'protocol'>

export interface ScreenFrameHandle {
  /**
   * Computed values in the frame: custom properties or CSS properties of the page's root, or of
   * the element with a lasting id.
   */
  read: (properties: string[], element?: string) => Promise<Record<string, string>>
  /** A still picture of what is drawn, as an SVG document. */
  snapshot: () => Promise<Omit<SnapshotMessage, 'protocol' | 'kind' | 'id'>>
  /**
   * Lets a person edit the text `text` that the element with a lasting id draws, where it is
   * drawn, with focus in the frame. Resolves with the text once they finish, or `null` when they
   * keep nothing; rejects when the element draws no such text.
   */
  edit: (element: string, text: string, multiline: boolean) => Promise<string | null>
}

/** Where the drawing is, for what the caller draws over it: its scale and the page's size. */
export interface FrameOverlay {
  /** How much the page is scaled down to fit: 1 is the device's own size. */
  scale: number
  /** The page's width and height in its own CSS pixels, as drawn in the frame. */
  width: number
  height: number
}

export interface ScreenFrameProps {
  /** What to draw. Nothing is drawn while it is `null`. */
  request: FrameRequest | null
  /** The device whose width the screen is drawn at, or a width in CSS pixels. */
  device: Device | number
  /**
   * How tall the frame is, in the device's CSS pixels: the device's window when absent, as tall
   * as the page (`page`), or a number.
   */
  height?: number | 'page'
  /**
   * How it fits the space it is given: scaled to its width (`width`, the default), to its width
   * and height (`contain`), for a space whose height its parent sets, or not at all (`none`), at
   * the device's own size, for a canvas that scales what it holds.
   */
  fit?: 'width' | 'contain' | 'none'
  /** The frame's name, which a screen reader says: "Inbox, as a phone draws it". */
  title: string
  /** The words under the frame that name its device: "Phone, 390 wide". None when absent. */
  label?: string
  /** Shows a still picture in place of a live frame. */
  still?: boolean
  /** The address of the screen page. */
  src?: string
  /** Each `drawn` and `patched` the frame sends, with the id of the request it answers. */
  onDrawn?: (drawn: FrameDrawn) => void
  /** What the last drawing could not draw. */
  onFaults?: (faults: FrameFault[]) => void
  /** A message the frame did not take, and why. */
  onRefused?: (reason: string) => void
  /**
   * Where each element is, each time the frame says: after a drawing, a patch, and a move with no
   * message, such as an image that loads.
   */
  onLayout?: (drawn: FrameDrawn) => void
  /** A layer drawn over the frame, at its scale, in the page's own pixels times `scale`. */
  overlay?: (frame: FrameOverlay) => ReactNode
  ref?: Ref<ScreenFrameHandle>
}

/** The fields whose change is a new drawing. A change to any other is a patch. */
const DRAWN_FIELDS = ['screen', 'blocks', 'assets', 'dir', 'state', 'data'] as const

const samePicture = (a: FrameRequest, b: FrameRequest) =>
  DRAWN_FIELDS.every((field) => a[field] === b[field])

type Waiting = (message: FrameMessage) => void

export function ScreenFrame({
  request,
  device,
  height,
  fit = 'width',
  title,
  label,
  still = false,
  src = '/screen.html',
  onDrawn,
  onFaults,
  onRefused,
  onLayout,
  overlay,
  ref,
}: ScreenFrameProps) {
  const size = typeof device === 'number' ? { width: device, height: 800 } : DEVICES[device]
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null)
  const [pageHeight, setPageHeight] = useState<number | null>(null)
  // The still picture shown, and the request it was made from.
  const [picture, setPicture] = useState<{ url: string; request: FrameRequest } | null>(null)
  // The frame is there while it is live, and while a still picture of the request is being made.
  const live = !still || picture === null || picture.request !== request

  const ready = useRef(false)
  const nextId = useRef(1)
  const sent = useRef<{ id: number; request: FrameRequest } | null>(null)
  // The last request the frame said it drew or patched.
  const drawnId = useRef<number | null>(null)
  const waiting = useRef(new Map<number, Waiting>())
  const callbacks = useRef({ onDrawn, onFaults, onRefused, onLayout })
  const stillRef = useRef(still)
  // The request to draw, kept for a frame that becomes ready after it changed.
  const latest = useRef(request)
  useLayoutEffect(() => {
    callbacks.current = { onDrawn, onFaults, onRefused, onLayout }
    stillRef.current = still
    latest.current = request
  })

  const post = useCallback((message: ParentMessage) => {
    frame.current?.contentWindow?.postMessage(message, '*')
  }, [])

  const ask = useCallback(
    <T extends FrameMessage>(message: ParentMessage): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        if (!ready.current) {
          reject(new Error('the frame is not ready'))
          return
        }
        waiting.current.set(message.id, (answer) => {
          if (answer.kind === 'refused') reject(new Error(answer.reason))
          else resolve(answer as T)
        })
        post(message)
      }),
    [post],
  )

  /**
   * Takes a picture of what the frame drew for the request sent as `id`, and shows it when a
   * picture is still wanted and nothing newer was sent meanwhile. The frame is removed then,
   * because the picture is of the request shown.
   */
  const takePicture = useCallback(
    (id: number) => {
      const shown = sent.current
      if (shown === null || shown.id !== id) return
      ask<SnapshotMessage>({ protocol: FRAME_PROTOCOL, kind: 'snapshot', id: nextId.current++ })
        .then((shot) => {
          if (sent.current?.id !== id || !stillRef.current) return
          const url = URL.createObjectURL(new Blob([shot.svg], { type: 'image/svg+xml' }))
          setPicture({ url, request: shown.request })
        })
        .catch(() => {})
    },
    [ask],
  )

  /** Sends what is to be drawn, as a draw or as a patch. */
  const send = useCallback(
    (next: FrameRequest) => {
      if (!ready.current) return
      const id = nextId.current++
      const before = sent.current
      sent.current = { id, request: next }
      if (before !== null && samePicture(before.request, next)) {
        const { pairing, themeCSS, fonts, mode, views } = next
        post({
          protocol: FRAME_PROTOCOL,
          kind: 'patch',
          id,
          pairing,
          themeCSS,
          fonts,
          mode,
          ...(views === undefined ? {} : { views }),
        })
      } else {
        post({ protocol: FRAME_PROTOCOL, kind: 'draw', id, ...next })
      }
    },
    [post],
  )

  // The frame's messages: only from its own window, and only as the protocol writes them.
  useEffect(() => {
    const listen = (event: MessageEvent<unknown>) => {
      const source = frame.current?.contentWindow
      if (source === null || source === undefined || event.source !== source) return
      const read = readFrameMessage(event.data)
      if ('refusal' in read) {
        callbacks.current.onRefused?.(
          `the frame sent a message Studio does not read: ${read.refusal}`,
        )
        return
      }
      const message = read.message
      switch (message.kind) {
        case 'ready':
          ready.current = true
          sent.current = null
          drawnId.current = null
          if (latest.current !== null) send(latest.current)
          return
        case 'drawn':
        case 'patched': {
          if (message.id !== sent.current?.id) return
          const { protocol: _protocol, ...drawn } = message
          drawnId.current = message.id
          setPageHeight(message.height)
          callbacks.current.onDrawn?.(drawn)
          callbacks.current.onLayout?.(drawn)
          if (stillRef.current) takePicture(message.id)
          return
        }
        case 'layout': {
          // A move of what the frame drew last; one of a drawing since replaced says nothing.
          if (message.id !== drawnId.current || message.id !== sent.current?.id) return
          const { protocol: _protocol, ...drawn } = message
          setPageHeight(message.height)
          callbacks.current.onLayout?.(drawn)
          return
        }
        case 'faults':
          if (message.id === sent.current?.id) callbacks.current.onFaults?.(message.faults)
          return
        case 'refused':
          if (message.id === null || !waiting.current.has(message.id)) {
            callbacks.current.onRefused?.(message.reason)
            return
          }
          break
        default:
          break
      }
      if (message.id === null) return
      const answer = waiting.current.get(message.id)
      if (answer === undefined) return
      waiting.current.delete(message.id)
      answer(message)
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [send, takePicture])

  // Each new request is sent to a frame that is ready. A frame that is not says when it is.
  useEffect(() => {
    if (request !== null && live) send(request)
  }, [request, live, send])

  // A still picture asked for of what a live frame has drawn already.
  useEffect(() => {
    if (still && drawnId.current !== null) takePicture(drawnId.current)
  }, [still, takePicture])

  // A frame that is removed is no longer ready, and what waited on it is refused.
  useEffect(() => {
    if (!live) return
    const pending = waiting.current
    return () => {
      ready.current = false
      sent.current = null
      drawnId.current = null
      for (const answer of pending.values()) {
        answer({
          protocol: FRAME_PROTOCOL,
          kind: 'refused',
          id: null,
          reason: 'the frame was removed',
        })
      }
      pending.clear()
    }
  }, [live])

  useEffect(
    () => () => {
      if (picture !== null) URL.revokeObjectURL(picture.url)
    },
    [picture],
  )

  useImperativeHandle(
    ref,
    () => ({
      read: async (properties, element) => {
        const id = nextId.current++
        const answer = await ask<FrameMessage>({
          protocol: FRAME_PROTOCOL,
          kind: 'read',
          id,
          properties,
          ...(element === undefined ? {} : { element }),
        })
        return answer.kind === 'values' ? answer.values : {}
      },
      snapshot: async () => {
        const answer = await ask<SnapshotMessage>({
          protocol: FRAME_PROTOCOL,
          kind: 'snapshot',
          id: nextId.current++,
        })
        return { svg: answer.svg, width: answer.width, height: answer.height }
      },
      edit: async (element, text, multiline) => {
        // Focus goes into the frame first, so the frame may give it to the text it makes editable.
        frame.current?.focus()
        const answer = await ask<EditedMessage>({
          protocol: FRAME_PROTOCOL,
          kind: 'edit',
          id: nextId.current++,
          element,
          text,
          multiline,
        })
        return answer.text
      },
    }),
    [ask],
  )

  // The room the stage gives, measured as it changes. A frame drawn at its own size needs none.
  useLayoutEffect(() => {
    const element = stage.current
    if (element === null || fit === 'none') return
    const measure = () => {
      const box = element.getBoundingClientRect()
      setRoom((before) =>
        before !== null && before.width === box.width && before.height === box.height
          ? before
          : { width: box.width, height: box.height },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [fit])

  const frameHeight =
    typeof height === 'number'
      ? height
      : height === 'page'
        ? Math.max(pageHeight ?? size.height, 1)
        : size.height
  const widthScale = room === null || room.width <= 0 ? 1 : room.width / size.width
  const heightScale =
    fit === 'contain' && room !== null && room.height > 0 ? room.height / frameHeight : Infinity
  const scale = fit === 'none' ? 1 : Math.min(1, widthScale, heightScale)

  return (
    <div className={styles.frame} data-fit={fit}>
      <div ref={stage} className={styles.stage}>
        <div className={styles.holder}>
          <div
            className={styles.box}
            style={{ inlineSize: size.width * scale, blockSize: frameHeight * scale }}
            data-still={still ? '' : undefined}
          >
            {live ? (
              <iframe
                ref={frame}
                className={styles.page}
                title={title}
                src={src}
                sandbox="allow-scripts"
                style={{
                  width: size.width,
                  height: frameHeight,
                  transform: `scale(${String(scale)})`,
                }}
              />
            ) : null}
            {still && picture !== null ? (
              <img
                className={styles.picture}
                src={picture.url}
                alt={title}
                style={{ transform: `scale(${String(scale)})` }}
              />
            ) : null}
          </div>
          {overlay === undefined ? null : (
            <div className={styles.overlay}>
              {overlay({ scale, width: size.width, height: frameHeight })}
            </div>
          )}
        </div>
      </div>
      {label === undefined ? null : (
        <Text size="sm" tone="secondary">
          {label}
        </Text>
      )}
    </div>
  )
}
