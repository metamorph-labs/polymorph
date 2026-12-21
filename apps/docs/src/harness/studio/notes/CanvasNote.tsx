import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import styles from './canvas-note.module.css'

/**
 * One note or label on Studio's canvas: a card of text a designer leaves beside the screens, or
 * larger text with no card. It is drawn at its canvas place and scaled with the canvas, so it
 * reads at the size of the screens around it.
 *
 * A press selects it, with Shift adds it to the selection or takes it out, and a drag moves it; a
 * drag of its end edge sets its width; a double press edits its text where it is. Its face is a
 * focusable control that says what it is and what its keys do, and it hands its keys to its owner.
 * While its text is edited, a text area takes the face's place: Escape or a press elsewhere keeps
 * the text, as does Enter on a label and Command or Control with Enter on a note.
 *
 * The owner keeps the note in the project and draws what the face says (`children`) with members.
 * Every place and width it is given or reports is in canvas units; the canvas point `p` is drawn
 * at `origin + p × zoom`.
 *
 * Harness, because no member is drawn on a surface that pans and zooms, and no member edits text
 * in place at the canvas's scale.
 */
export interface CanvasNoteProps {
  kind: 'note' | 'label'
  /** The note's top start corner and width, in canvas units. */
  x: number
  y: number
  width: number
  zoom: number
  origin: { x: number; y: number }
  /** How far a drag under way has moved the note, in canvas units, or `null`. */
  offset?: { x: number; y: number } | null
  /** The least and most width a drag of the end edge gives. */
  minWidth: number
  maxWidth: number
  /** The face's accessible name: "Note: Ask Ana about the empty state". */
  name: string
  /** What the face is, as a screen reader says it: "note", "label". */
  roleDescription: string
  /** What its keys do, read as its description. */
  description: string
  /** The name of the text area that edits its text. */
  editorLabel: string
  selected: boolean
  editing: boolean
  /** The text, which an edit starts from. */
  text: string
  /** A press goes down on the note; `extend` when Shift is held. */
  onPress: (extend: boolean) => void
  /** A press lifted where it went down, with no drag; `extend` when Shift is held. */
  onTap: (extend: boolean) => void
  /** A double press. */
  onOpen: () => void
  /** A drag under way, in canvas units, or `null` once it ends or is called off. */
  onDrag: (offset: { x: number; y: number } | null) => void
  /** A drag that ended, by how far it moved the note, in canvas units. */
  onDrop: (dx: number, dy: number) => void
  /** A drag of the end edge that ended, with the width it gave. */
  onResize: (width: number) => void
  /** An edit that ended, with the text as it is. */
  onCommit: (text: string) => void
  /** A key on the face. A key the owner takes, by preventing its default, goes no further. */
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  /** How tall the note is drawn, in canvas units, each time that changes. */
  onHeight?: (height: number) => void
  /** What the face shows. */
  children: ReactNode
}

/** How far a pointer moves, in pixels, before a press becomes a drag. */
const DRAG_AFTER = 4

export function CanvasNote({
  kind,
  x,
  y,
  width,
  zoom,
  origin,
  offset = null,
  minWidth,
  maxWidth,
  name,
  roleDescription,
  description,
  editorLabel,
  selected,
  editing,
  text,
  onPress,
  onTap,
  onOpen,
  onDrag,
  onDrop,
  onResize,
  onCommit,
  onKeyDown,
  onHeight,
  children,
}: CanvasNoteProps) {
  const root = useRef<HTMLDivElement>(null)
  const face = useRef<HTMLDivElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const descriptionId = useId()
  const [draft, setDraft] = useState(text)
  const [liveWidth, setLiveWidth] = useState<number | null>(null)
  const grip = useRef<{ pointer: number; from: { x: number; y: number }; moved: boolean } | null>(
    null,
  )
  const sizing = useRef<{ pointer: number; from: number; width: number } | null>(null)
  const committed = useRef(false)
  const editedHere = useRef(false)

  // The height is reported in canvas units: the layout's own, before the canvas's scale.
  const reportHeight = useRef(onHeight)
  useLayoutEffect(() => {
    reportHeight.current = onHeight
  })
  useLayoutEffect(() => {
    const element = root.current
    if (element === null) return
    const measure = () => reportHeight.current?.(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // An edit starts from the text as it is, with focus in the text area and the caret at its end.
  // The text is read through a ref, so a change to it while the edit is on does not restart it.
  const latestText = useRef(text)
  useLayoutEffect(() => {
    latestText.current = text
  })
  useLayoutEffect(() => {
    if (!editing) return
    committed.current = false
    editedHere.current = true
    setDraft(latestText.current)
  }, [editing])
  useEffect(() => {
    const area = editor.current
    if (!editing || area === null) return
    area.focus()
    area.setSelectionRange(area.value.length, area.value.length)
  }, [editing])

  // Once an edit ends from the text area, focus goes back to the face, so the keys go on working.
  useEffect(() => {
    if (editing || !editedHere.current) return
    editedHere.current = false
    if (document.activeElement === null || document.activeElement === document.body) {
      face.current?.focus()
    }
  }, [editing])

  function commit() {
    if (committed.current) return
    committed.current = true
    const area = editor.current
    const refocus = area !== null && document.activeElement === area
    onCommit(area?.value ?? draft)
    if (refocus) face.current?.focus()
  }

  function onFacePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    onPress(event.shiftKey)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* a pointer the browser does not track still drags while it stays over the note */
    }
    grip.current = {
      pointer: event.pointerId,
      from: { x: event.clientX, y: event.clientY },
      moved: false,
    }
  }

  function onFacePointerMove(event: PointerEvent<HTMLDivElement>) {
    const held = grip.current
    if (held === null || held.pointer !== event.pointerId) return
    const dx = event.clientX - held.from.x
    const dy = event.clientY - held.from.y
    if (!held.moved && Math.hypot(dx, dy) < DRAG_AFTER) return
    held.moved = true
    onDrag({ x: dx / zoom, y: dy / zoom })
  }

  function onFacePointerUp(event: PointerEvent<HTMLDivElement>) {
    const held = grip.current
    if (held === null || held.pointer !== event.pointerId) return
    grip.current = null
    if (!held.moved) {
      onTap(event.shiftKey)
      return
    }
    onDrag(null)
    onDrop((event.clientX - held.from.x) / zoom, (event.clientY - held.from.y) / zoom)
  }

  function onFacePointerCancel() {
    if (grip.current?.moved) onDrag(null)
    grip.current = null
  }

  const clamp = (value: number) => Math.min(maxWidth, Math.max(minWidth, value))

  function onEdgePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.stopPropagation()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* as for a drag of the face */
    }
    sizing.current = { pointer: event.pointerId, from: event.clientX, width }
    setLiveWidth(width)
  }

  function onEdgePointerMove(event: PointerEvent<HTMLDivElement>) {
    const held = sizing.current
    if (held === null || held.pointer !== event.pointerId) return
    setLiveWidth(clamp(held.width + (event.clientX - held.from) / zoom))
  }

  function onEdgePointerUp(event: PointerEvent<HTMLDivElement>) {
    const held = sizing.current
    if (held === null || held.pointer !== event.pointerId) return
    sizing.current = null
    setLiveWidth(null)
    const next = Math.round(clamp(held.width + (event.clientX - held.from) / zoom))
    if (next !== width) onResize(next)
  }

  function onEditorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // The canvas and the page take none of the keys typed into the note.
    event.stopPropagation()
    if (event.nativeEvent.isComposing) return
    const enter = event.key === 'Enter'
    const ends =
      event.key === 'Escape' ||
      (enter && (event.metaKey || event.ctrlKey)) ||
      (enter && kind === 'label' && !event.shiftKey)
    if (!ends) return
    event.preventDefault()
    commit()
  }

  const shownWidth = liveWidth ?? width
  const moved = offset === null ? { x: 0, y: 0 } : { x: offset.x * zoom, y: offset.y * zoom }

  return (
    <div
      ref={root}
      className={styles.note}
      data-kind={kind}
      data-selected={selected ? '' : undefined}
      data-editing={editing ? '' : undefined}
      data-moving={offset === null ? undefined : ''}
      style={{
        left: origin.x + x * zoom,
        top: origin.y + y * zoom,
        width: shownWidth,
        transform: `translate(${String(moved.x)}px, ${String(moved.y)}px) scale(${String(zoom)})`,
      }}
    >
      {editing ? (
        <textarea
          ref={editor}
          className={styles.editor}
          aria-label={editorLabel}
          value={draft}
          rows={Math.max(kind === 'note' ? 3 : 1, draft.split('\n').length)}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onEditorKeyDown}
          onBlur={commit}
        />
      ) : (
        <div
          ref={face}
          className={styles.face}
          role="button"
          tabIndex={0}
          aria-roledescription={roleDescription}
          aria-label={name}
          aria-describedby={descriptionId}
          onPointerDown={onFacePointerDown}
          onPointerMove={onFacePointerMove}
          onPointerUp={onFacePointerUp}
          onPointerCancel={onFacePointerCancel}
          onDoubleClick={onOpen}
          onKeyDown={(event) => {
            onKeyDown(event)
            // A key the owner took does not also move the canvas or reach the page.
            if (event.defaultPrevented) event.stopPropagation()
          }}
        >
          {children}
        </div>
      )}
      {selected && !editing ? (
        <div
          className={styles.edge}
          aria-hidden="true"
          onPointerDown={onEdgePointerDown}
          onPointerMove={onEdgePointerMove}
          onPointerUp={onEdgePointerUp}
          onPointerCancel={() => {
            sizing.current = null
            setLiveWidth(null)
          }}
        />
      ) : null}
      <p id={descriptionId} hidden>
        {description}
      </p>
    </div>
  )
}
