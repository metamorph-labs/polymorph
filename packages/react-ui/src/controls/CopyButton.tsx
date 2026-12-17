'use client'

import { useEffect, useRef, useState } from 'react'

import { copyText, dataAttrs, dataFlag, Icon, memberAttr, nameTip } from '@polymorph/react'
import styles from '@polymorph/recipes/controls/copy-button.module.css'

/**
 * A Button preset for copying a value to the clipboard (`design/components/copy-button.md`). It
 * fixes the glyph, the gesture and the confirmation, so screens do not re-decide them. It relates
 * to Button as SearchInput relates to Input.
 *
 * CopyButton does *not* act on the product's data. Only the clipboard changes. Copying an entity
 * inside the app uses the `duplicate` role on an ordinary Button, so if the click changes state,
 * it is not a CopyButton. There is no `onCopy`, because the clipboard is the whole outcome, and a
 * callback would invite using the button for other click actions.
 *
 * The anatomy is Button `ghost`/`neutral`/`iconOnly` **by reference**, following Link's
 * precedent, or Button `ghost`/`neutral` with an icon and a label when `showLabel` draws the
 * words. The recipe cells come through `composes`, and this element sets Button's data
 * attributes itself, because it must also carry `data-state="copied"`, a state the Button
 * component has no reason to offer.
 */

/**
 * How long the confirmation shows before it reverts. CodeBlock's copy button uses the same
 * duration, so both members give the same feedback. It is a plain number on purpose: two
 * consumers share it by reference, and a third would make it a motion token (the rule of three).
 * It is a timer, not a motion, so it does not scale with temperament.
 */
const COPY_FEEDBACK_MS = 2000

export interface CopyButtonProps {
  /** Written to the clipboard exactly as given, including whitespace. */
  value: string
  /** The accessible name ("Copy install command"). No default, because naming is a decision (Button's law). */
  label: string
  /**
   * The confirmation announced to assistive technology ("Copied"). It is required, because a
   * screen reader user cannot perceive the icon change, so an announcement must exist. The
   * vocabulary writes no prose, so the app supplies both of this member's strings.
   */
  copiedLabel: string
  /** Button's sizes without `lg`. A copy button is secondary, and at `lg` it would look like a main action. */
  size?: 'sm' | 'md'
  disabled?: boolean
  /**
   * Draws `label` as visible words beside the glyph, and `copiedLabel` in their place while the
   * confirmation shows. For a copy that is the thing the reader came to do, such as a setup prompt
   * or an API key shown once. Without it the button is the glyph alone, for a copy beside the
   * content it copies. The button keeps one width in both states, so nothing beside it moves.
   */
  showLabel?: boolean
  /**
   * The id of a label elsewhere, as when `SettingsRow` labels a whole row. `label` says what the press does and the name tip shows it, so the outside
   * label describes the button and never replaces its name.
   */
  'aria-labelledby'?: string
  /** Associates supporting text with the button. */
  'aria-describedby'?: string
}

export function CopyButton({
  value,
  label,
  copiedLabel,
  size = 'md',
  disabled = false,
  showLabel = false,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const revert = useRef<number>(undefined)
  const control = useRef<HTMLButtonElement>(null)

  // The timer must not outlive the component, because a timer firing into an unmounted tree is a
  // race that causes a React warning (CodeBlock's rule).
  useEffect(() => () => window.clearTimeout(revert.current), [])

  // Without `showLabel` the glyph is the only thing drawn, so the label shows as a name tip on
  // hover and keyboard focus, as on an icon-only Button (`nameTip`). Not while the confirmation
  // shows: the press closed the tip, and a tip that named the copy beside the confirming glyph
  // would say two things at once. It is back when the confirmation reverts. A button that shows
  // its words needs no tip.
  useEffect(
    () => nameTip(control.current, disabled || copied || showLabel ? undefined : label, styles.tip),
    [disabled, copied, showLabel, label],
  )

  function handleCopy() {
    // The engine's one clipboard write. A page with no clipboard (not a secure context) and a
    // refused write (permissions) both resolve `false`: the glyph does not change and nothing is
    // announced, because a false confirmation is worse than none, and a development warning names
    // the reason. Nothing throws and no rejection is left unhandled.
    void copyText(value, 'CopyButton').then((written) => {
      if (!written) return
      // A click during the confirmation copies again and restarts the timer.
      setCopied(true)
      window.clearTimeout(revert.current)
      revert.current = window.setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
    })
  }

  return (
    <>
      <button
        ref={control}
        type="button"
        className={styles.button}
        disabled={disabled}
        // The accessible name never changes. A control whose name changes to "Copied" is announced
        // as a different button mid-task. The confirmation goes through the status region below.
        // With `showLabel` the name is the words the button shows at rest.
        aria-label={label}
        aria-describedby={[labelledBy, describedBy].filter(Boolean).join(' ') || undefined}
        onClick={handleCopy}
        {...dataAttrs({ variant: 'ghost', tone: 'neutral', size, disabled })}
        {...dataFlag('icon-only', !showLabel)}
        // Not `aria-pressed`, because copying is an action, not a toggle, and a pressed state would
        // claim the button is still "on". `copied` is this member's own state value, set directly.
        // CodeBlock sets the same state the same way.
        data-state={copied ? 'copied' : undefined}
        {...memberAttr('CopyButton')}
      >
        {/* Both glyphs stay mounted in one grid cell so the confirmation can fade out, because
            an unmounting node cannot animate its exit (the `input.clear` binding's reasoning).
            Both are decorative. `label` names the button, and the state change is announced
            through the status region, never through the glyph. */}
        <span className={styles.glyphs} aria-hidden="true">
          <span className={styles.copyGlyph}>
            <Icon name="copy" size={size} />
          </span>
          <span className={styles.confirmGlyph}>
            <Icon name="confirm" size={size} />
          </span>
        </span>

        {/* The visible words, with `showLabel`: both strings in one grid cell, the inactive one
            hidden with `visibility`, so the button keeps the wider of the two widths and nothing
            beside it moves when the confirmation shows. They are drawn for the eye: `label` names
            the button in the same words, and the status region announces the confirmation. */}
        {showLabel ? (
          <span className={styles.words} aria-hidden="true">
            <span className={styles.restWords}>{label}</span>
            <span className={styles.copiedWords}>{copiedLabel}</span>
          </span>
        ) : null}
      </button>

      {/* Spinner's rule: one polite announcement, never two competing sources. Rendered empty
          from the start so the region exists before its first announcement. */}
      <span role="status" className={styles.status}>
        {copied ? copiedLabel : null}
      </span>
    </>
  )
}
