/**
 * The one way a member writes text to the person's clipboard: CopyButton's press and
 * CodeBlock's copy control call it in every renderer (`design/components/copy-button.md`,
 * Behavior).
 *
 * `navigator.clipboard` exists only in a secure context, so on a page served over plain
 * `http://` from another machine (an app opened on a phone over the local network) it is
 * `undefined`. A browser may also refuse a write it has: a permissions policy, or a frame that
 * does not have focus. The three cases end the same way: the promise resolves `false`, nothing
 * throws, no rejection is left unhandled, and a development warning names the member and the
 * reason. A member shows its confirmation only when the promise resolves `true`, because a false
 * confirmation is worse than none.
 */

declare const process: { env: { NODE_ENV?: string } }

/** Warns in development that `member` could not write the clipboard, and why. */
function refused(member: string, reason: unknown): false {
  if (process.env.NODE_ENV !== 'production') {
    console.warn(`polymorph: ${member} could not write to the clipboard: ${String(reason)}`)
  }
  return false
}

/**
 * Writes `text` to the clipboard. Resolves `true` once the browser has written it, and `false`
 * when the page has no clipboard or the browser refuses the write. It never rejects.
 */
export function copyText(text: string, member: string): Promise<boolean> {
  const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard
  if (clipboard === undefined || typeof clipboard.writeText !== 'function') {
    return Promise.resolve(refused(member, 'this page has no clipboard (not a secure context)'))
  }
  try {
    return clipboard.writeText(text).then(
      () => true,
      (reason: unknown) => refused(member, reason),
    )
  } catch (reason) {
    return Promise.resolve(refused(member, reason))
  }
}
