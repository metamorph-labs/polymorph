'use client'

import { useId, useRef, useState, type PointerEvent } from 'react'

import {
  type ControlKind,
  dataAttrs,
  dataFlag,
  drawSignatureStroke,
  Icon,
  memberAttr,
  signatureAspect,
  signaturePng,
  signatureStrokePath,
  signatureSvg,
  signatureView,
  useAgentMember,
  useFormControl,
  type SignatureDraft,
  type SignaturePoint,
  type SignatureStroke,
} from '@polymorph/react'
import styles from '@polymorph/recipes/controls/signature-pad.module.css'

import { Button } from './Button'

/**
 * A field a person signs with a finger, a pen or a mouse (`design/components/signature-pad.md`).
 *
 * The value is the strokes, never a picture: each stroke a list of points in units of the pad's
 * height, so the value is small, stores as JSON and draws sharp at every size. `signaturePng` and
 * `signatureSvg` make the picture a product stores, black on a transparent ground whatever the
 * theme. They are the engine's, so every framework's pad records, draws and exports the same
 * signature.
 *
 * It is not an ImageEditor, which frames an image a person already has, and not a drawing
 * canvas: one ink, no tools, no colours. The ink is SVG paths in a box of the pad's shape, so a
 * resize redraws it at the new size from the same value, at the screen's own resolution.
 */

export type { SignaturePoint, SignatureStroke }
export { signaturePng, signatureSvg }

/** Every word the pad writes itself. */
export interface SignaturePadMessages {
  /** The control that removes every stroke: "Clear". */
  clear: string
  /** The control that removes the last stroke: "Undo". */
  undo: string
  /** Shown on the line while the pad is empty: "Sign here". */
  hint: string
  /** Said while the pad holds no stroke: "Not signed". */
  empty: string
  /** Said while it holds one: "Signed". */
  signed: string
}

const DEFAULT_MESSAGES: SignaturePadMessages = {
  clear: 'Clear',
  undo: 'Undo',
  hint: 'Sign here',
  empty: 'Not signed',
  signed: 'Signed',
}

export interface SignaturePadProps {
  /** The surface's accessible name: "Signature". FormField's label replaces it inside a field. */
  label: string
  /** The strokes, controlled. Each change is a new array; a stroke is never changed in place. */
  value?: SignatureStroke[]
  defaultValue?: SignatureStroke[]
  /** Called when a stroke ends, and on Undo and Clear, with every stroke the pad then holds. */
  onChange?: (strokes: SignatureStroke[]) => void
  /** The pad's shape: `sm` 4:1, `md` 5:2, `lg` 2:1, each filling the width it is given. */
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  /** Shows the signature it holds, which cannot be changed. Undo and Clear are not drawn. */
  readOnly?: boolean
  invalid?: boolean
  /**
   * Posts the strokes under this name as JSON text, in the form `value` takes them. An empty pad
   * posts an empty string, and a disabled pad posts nothing.
   */
  name?: string
  /** Omit for the English defaults; a localized product passes its own. */
  messages?: SignaturePadMessages
  /** The surface's id: FormField's, so an error summary can move focus to it. */
  id?: string
  /** Set by FormField. Names the surface from a label elsewhere, in place of `label`. */
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

const NO_STROKES: SignatureStroke[] = []

export function SignaturePad({
  label,
  value,
  defaultValue,
  onChange,
  size = 'md',
  disabled: disabledProp = false,
  readOnly = false,
  invalid = false,
  name,
  messages = DEFAULT_MESSAGES,
  id,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
}: SignaturePadProps) {
  const generatedId = useId()
  const statusId = `${generatedId}-status`
  const rootRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const inkRef = useRef<SVGSVGElement>(null)

  // Held while the caller does not hold it, as Slider holds its value, so an uncontrolled pad
  // still reports its strokes and an agent's clear empties it.
  const [mirror, setMirror] = useState<SignatureStroke[]>(() => defaultValue ?? NO_STROKES)
  const strokes = value ?? mirror
  const signed = strokes.length > 0

  /**
   * The stroke under the pointer. It is a ref as well as state, because a move and the release
   * can arrive in one batch, and the release commits the stroke the last move drew, not the one
   * the last render saw (SplitPane's `latest`).
   */
  const [draft, setDraft] = useState<SignatureDraft | null>(null)
  const drawing = useRef<{ pointer: number; draft: SignatureDraft | null } | null>(null)

  function change(next: SignatureStroke[]) {
    setMirror(next)
    onChange?.(next)
  }

  // Disabled by its prop or by a disabled fieldset around it, and a form's reset puts back the
  // strokes the pad was drawn with (`useFormControl`). The strokes are compared as JSON text, so
  // a caller that holds an equal copy hears no change.
  const [first] = useState(() => value ?? defaultValue ?? NO_STROKES)
  const disabled =
    useFormControl(rootRef, () => {
      if (JSON.stringify(strokes) !== JSON.stringify(first)) change(first)
    }) || disabledProp

  const drawn = draft === null ? strokes : [...strokes, draft.stroke]
  const view = signatureView(drawn, size)
  const locked = disabled || readOnly

  /**
   * The first pointer draws and any other is ignored, so a palm or a second finger leaves no
   * mark. Capture keeps the stroke when the pointer leaves the pad. A pointer the browser no
   * longer tracks cannot be captured, and the stroke still draws while it stays over the pad.
   */
  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (locked || drawing.current !== null || event.button !== 0 || inkRef.current === null) return
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* an inactive pointer: nothing to capture */
    }
    const next = drawSignatureStroke(null, event.nativeEvent, inkRef.current, view)
    drawing.current = { pointer: event.pointerId, draft: next }
    setDraft(next)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drawing.current
    if (current === null || current.pointer !== event.pointerId || inkRef.current === null) return
    current.draft = drawSignatureStroke(current.draft, event.nativeEvent, inkRef.current, view)
    setDraft(current.draft)
  }

  /** The release ends the stroke. A cancel does too, and keeps what was drawn before it. */
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const current = drawing.current
    if (current === null || current.pointer !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    drawing.current = null
    setDraft(null)
    if (current.draft !== null) change([...strokes, current.draft.stroke])
  }

  /**
   * Undo and Clear disable themselves when the pad empties, and a disabled control loses focus.
   * Focus goes to the surface, which says the pad is now empty, rather than to the page.
   */
  function undo() {
    if (!signed) return
    const next = strokes.slice(0, -1)
    change(next)
    if (next.length === 0) surfaceRef.current?.focus()
  }

  function clear() {
    if (!signed) return
    change(NO_STROKES)
    surfaceRef.current?.focus()
  }

  /*
   * An agent reads whether the pad is signed and clears it. It never signs: a signature is a
   * person's own mark, and a pad an agent could draw in would put a person's name to what they
   * did not sign. Undo and Clear are the pad's own Buttons, so the pad withholds them and
   * registers its own `clear`, which leaves focus where it is.
   */
  useAgentMember({
    member: 'SignaturePad',
    element: () => surfaceRef.current,
    state: () => ({ signed, disabled, readonly: readOnly, invalid }),
    actions: {
      clear: () => {
        if (readOnly) throw new Error('The pad is read-only.')
        if (signed) change(NO_STROKES)
      },
    },
    withholds: () => rootRef.current,
  })

  return (
    <div
      ref={rootRef}
      className={styles.root}
      {...dataAttrs({ size, disabled, invalid })}
      {...dataFlag('signed', signed)}
      {...dataFlag('readonly', readOnly)}
      {...memberAttr('SignaturePad')}
    >
      <div
        ref={surfaceRef}
        id={id}
        className={styles.surface}
        // The part hook the conformance runner locates the surface by, so its role, name and
        // attributes are checked rather than used to find it.
        data-signature-pad-part="surface"
        // An image: what a reader is told is what the pad shows, its name and whether it holds a
        // signature. No keys draw on it (the spec's A11y says why), and it is a tab stop so a
        // reader reaches the field and hears both.
        role="img"
        tabIndex={disabled ? undefined : 0}
        aria-label={labelledBy === undefined ? label : undefined}
        aria-labelledby={labelledBy}
        aria-describedby={[statusId, describedBy].filter(Boolean).join(' ')}
        aria-invalid={invalid ? true : undefined}
        aria-disabled={disabled ? true : undefined}
        {...dataFlag('drawing', draft !== null)}
        style={{ aspectRatio: signatureAspect(size) }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <span className={styles.baseline} data-signature-pad-part="baseline" aria-hidden="true">
          <Icon name="edit" size="sm" />
          {signed || draft !== null ? null : <span className={styles.hint}>{messages.hint}</span>}
        </span>
        <svg
          ref={inkRef}
          className={styles.ink}
          data-signature-pad-part="ink"
          viewBox={`0 0 ${view.width} ${view.height}`}
          aria-hidden="true"
          focusable="false"
        >
          {drawn.map((stroke, index) => (
            <path key={index} d={signatureStrokePath(stroke)} />
          ))}
        </svg>
      </div>
      <span id={statusId} role="status" className={styles.status}>
        {signed ? messages.signed : messages.empty}
      </span>
      {readOnly ? null : (
        <div className={styles.tools} data-signature-pad-part="tools">
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            label={messages.undo}
            disabled={disabled || !signed}
            onClick={undo}
          />
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            label={messages.clear}
            disabled={disabled || !signed}
            onClick={clear}
          />
        </div>
      )}
      {/* The posted value. A disabled pad posts nothing, as a disabled field does. */}
      {name === undefined ? null : (
        <input
          type="hidden"
          name={name}
          value={signed ? JSON.stringify(strokes) : ''}
          disabled={disabled}
        />
      )}
    </div>
  )
}

/**
 * Named by association inside a FormField: `<label for>` binds only to a labelable element, and
 * the surface is not one, so the field names it with `aria-labelledby`.
 */
SignaturePad.controlKind = 'group' satisfies ControlKind
