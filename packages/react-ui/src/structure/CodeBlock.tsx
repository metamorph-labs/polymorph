'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { Button } from '../controls/Button'
import { CopyButton } from '../controls/CopyButton'
import { copyText, memberAttr, swapContent, useCodeTokens } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/code-block.module.css'

/**
 * Verbatim code (`design/components/code-block.md`). An install command or a
 * config sample is shown as written.
 *
 * The block is its own scroll container (container-first, `docs/layout.md`), so
 * wide code never makes the page scroll sideways. With `maxLines` or `fill` it
 * also scrolls down inside itself, and its header, which a `title` or a copy
 * control draws, stays outside the scroll.
 *
 * Whitespace is content: children render verbatim under `white-space: pre`,
 * or wrap under `pre-wrap` with `wrap`, for prose such as a prompt.
 *
 * With a `language`, the block draws each kind of token in its code colour
 * (`CODE_COLORS` in `@polymorph/theme`). The engine fetches the tokenizer and
 * the language's grammar the first time a language is asked for
 * (`@polymorph/engine/syntax`), so a product that names no language fetches
 * nothing. Until the grammar arrives, and on the server, the block draws its
 * code in one colour; the colours change no glyph, so nothing moves when they
 * come.
 */

/**
 * The scroll region's name when it is a tab stop and the call site gives
 * neither a `label` nor a `title`. Other announced strings come from the app
 * (Button's `label`, FileUpload's `title`, error copy), and an English default
 * cannot be translated. But a region must always be named, so this default
 * exists and `label` or `title` overrides it.
 */
const SCROLL_REGION_LABEL = 'Code block'

/**
 * How long the confirmation shows, matching `copy-button.md`: long enough to be
 * seen after the click, short enough not to look stuck. A raw number on
 * purpose: two consumers share it, and a third would make it a motion token
 * (the rule of three).
 */
const COPY_FEEDBACK_MS = 2000

interface CodeBlockBaseProps {
  /** The code, rendered verbatim including whitespace. */
  children: string
  /**
   * The language the code is written in, such as `'ts'`, `'python'` or a
   * fence's info string, which draws its keywords, strings, numbers,
   * functions, comments and punctuation in the theme's code colours. None, or
   * a language the system does not highlight, draws the code in one colour.
   */
  language?: string
  /**
   * The accessible name when the block overflows and becomes a scroll region;
   * defaults to the `title`, else to `'Code block'`, and apps pass a localized one.
   */
  label?: string
  /**
   * Draws the copy control, the block's only control: in the corner, or, on a
   * block with a `title`, `maxLines` or `fill`, at the end of a header above
   * the code.
   */
  copyable?: boolean
  /** The copy control's accessible name, default `'Copy'`; apps pass a localized one. */
  copyLabel?: string
  /** What a screen reader hears after a copy, default `'Copied'`; apps pass a localized one. */
  copiedLabel?: string
  /**
   * Wraps long lines inside the block, breaking a word longer than the line,
   * instead of scrolling sideways. For prose such as a prompt; code keeps its
   * lines.
   */
  wrap?: boolean
  /**
   * A header row above the code, outside its scroll: the title at the start,
   * and, when `copyable`, the copy control at the end as a CopyButton that
   * shows its words. It names the scroll region when `label` is not given.
   */
  title?: string
}

export type CodeBlockProps = CodeBlockBaseProps &
  (
    | {
        /**
         * The most lines the block shows: past them the code scrolls down
         * inside the block. A whole number of at least one; a fraction is
         * rounded down, and anything else caps nothing.
         */
        maxLines?: number
        fill?: undefined
      }
    | {
        /**
         * Fills the height its parent gives it, such as a grid row it shares
         * with a taller neighbour, and scrolls down past it. The code's own
         * length never makes the parent taller. In a parent that gives it no
         * height it shows two lines.
         */
        fill?: boolean
        maxLines?: undefined
      }
  )

/** The lines `maxLines` caps the block at, or none. */
function linesOf(maxLines: number | undefined): number | undefined {
  return maxLines !== undefined && Number.isFinite(maxLines) && maxLines >= 1
    ? Math.floor(maxLines)
    : undefined
}

export function CodeBlock(props: CodeBlockProps) {
  const {
    children,
    language,
    label,
    copyable = false,
    copyLabel = 'Copy',
    copiedLabel = 'Copied',
    wrap = false,
    title,
  } = props
  // The types refuse both. A caller that gives both anyway gets the cap.
  const lines = linesOf(props.maxLines)
  const fill = lines === undefined && props.fill === true
  const titled = title !== undefined && title !== ''
  // A bounded block scrolls down, and its vertical scrollbar runs through the corner, so its copy
  // control goes in a header above the scroll, as a titled block's does.
  const headed = titled || (copyable && (lines !== undefined || fill))
  // The corner control is the copy control of a block with no header.
  const corner = copyable && !headed
  const named = label ?? (titled ? title : SCROLL_REGION_LABEL)

  const block = useRef<HTMLPreElement>(null)
  const [overflowing, setOverflowing] = useState(false)
  const [copied, setCopied] = useState(false)
  const revert = useRef<number>(undefined)

  /**
   * A tab stop only while it overflows, sideways or down, as Table's wrapper
   * is, because a scrollable region must be keyboard-reachable and a stop with
   * nothing to scroll is worse than none. Re-measured when the code changes
   * too, because a ResizeObserver misses a longer command in the same box, and
   * when the form changes, because another form draws another `<pre>`. A block
   * cut by less than a pixel down does not overflow: its line boxes are
   * rounded, and the cap is not.
   */
  useEffect(() => {
    const node = block.current
    if (!node || typeof ResizeObserver === 'undefined') return

    const measure = () =>
      setOverflowing(
        node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight + 1,
      )
    measure()

    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [children, corner, headed, wrap, lines, fill])

  // Clears the timer on unmount, so it never sets state on an unmounted
  // component.
  useEffect(() => () => window.clearTimeout(revert.current), [])

  // The `codeblock.glyph` binding: the corner Button's glyph swaps between copy
  // and confirm (`swapContent`). Its glyph is the Button's first part, a slot.
  const control = useRef<HTMLDivElement>(null)
  useLayoutEffect(
    () => swapContent(control.current?.querySelector('button > span'), copied),
    [copied, corner],
  )

  // Plain until the language's grammar arrives, and on the server.
  const runs = useCodeTokens(children, language)

  function handleCopy() {
    // The engine's one clipboard write, as CopyButton's: the confirmation follows a write, and a
    // page with no clipboard (not a secure context) or a refused write (permissions) leaves a
    // plain copy control. Nothing throws and no rejection is left unhandled.
    void copyText(children, 'CodeBlock').then((written) => {
      if (!written) return
      setCopied(true)
      window.clearTimeout(revert.current)
      revert.current = window.setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
    })
  }

  const pre = (
    <pre
      ref={block}
      className={styles.block}
      data-overflowing={overflowing ? '' : undefined}
      data-copyable={corner ? '' : undefined}
      data-wrap={wrap ? '' : undefined}
      data-max-lines={lines}
      data-fill={fill ? '' : undefined}
      // Data, not a decision: the number of lines the caller caps the block at.
      style={
        lines === undefined ? undefined : ({ '--pm-code-block-lines': lines } as CSSProperties)
      }
      tabIndex={overflowing ? 0 : undefined}
      // The landmark exists only while the tab stop does, and it always has a
      // name. An unnamed `region` is announced but cannot be identified.
      role={overflowing ? 'region' : undefined}
      aria-label={overflowing ? named : undefined}
      {...memberAttr('CodeBlock')}
    >
      <code>
        {runs === undefined
          ? children
          : runs.map((run, index) =>
              run.kind === undefined ? (
                run.text
              ) : (
                <span key={index} data-token={run.kind}>
                  {run.text}
                </span>
              ),
            )}
      </code>
    </pre>
  )

  if (headed) {
    return (
      // The frame draws the block's surface around the header and the code, so
      // the header stays put while the code scrolls under it. A bounded block
      // with no title draws the header for its copy control alone.
      <div className={styles.framed} data-fill={fill ? '' : undefined}>
        <div className={styles.header}>
          {titled ? <span className={styles.title}>{title}</span> : null}
          {/* The copy is what a headed block is often for, so its control shows
              its words. CopyButton announces the confirmation itself. */}
          {copyable ? (
            <CopyButton
              value={children}
              label={copyLabel}
              copiedLabel={copiedLabel}
              size="sm"
              showLabel
            />
          ) : null}
        </div>
        {pre}
      </div>
    )
  }

  if (fill) {
    // A filling block's wrapper takes the height its parent gives and holds the
    // two-line floor. The block takes its height from the wrapper, so its code
    // never makes the parent taller, and its width from its code, as a block
    // that does not fill.
    return <div className={styles.filling}>{pre}</div>
  }

  if (!corner) return pre

  return (
    // The wrapper exists only for the corner control, so a plain block's root
    // is the `<pre>`. It carries `data-state="copied"`, the one
    // post-interaction state.
    <div className={styles.copyable} data-state={copied ? 'copied' : undefined}>
      {pre}

      {/* Corner control, placed like Dialog's close: a real Button outside the
          scroll region, so it is reachable whether or not the block scrolls. The
          block reserves inline-end padding so the longest line scrolls clear of
          the button instead of under it. */}
      <div ref={control} className={styles.control}>
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon={copied ? 'confirm' : 'copy'}
          label={copyLabel}
          onClick={handleCopy}
        />
      </div>

      {/* Announces the result politely, because a copy never justifies an
          interruption. */}
      <span className={styles.reader} aria-live="polite">
        {copied ? copiedLabel : ''}
      </span>
    </div>
  )
}
