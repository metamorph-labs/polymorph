import { contentAddress } from '../address'
import type { RichTextHrefOptions } from './types'

/**
 * Which link targets a rich-text document may hold (`richTextHref`).
 *
 * A document is stored by one person and drawn for others, so a link is a
 * place another reader is sent, chosen by whoever wrote the document. A target
 * follows the engine's rule for an address from content (`contentAddress`,
 * `../address.ts`): the web, mail and telephone schemes, or a path inside the
 * application, and nothing that holds a control character. What it adds is a
 * person's typing in the link form.
 */

/** A bare email address, as a person types one into a link form. */
const EMAIL = /^[^\s@/\\:?#]+@[^\s@/\\:?#.]+(?:\.[^\s@/\\:?#.]+)+$/

/**
 * A bare domain with an optional port and path, as a person types one:
 * `example.com`, `www.example.com/x?y`, `bücher.de`. The last label is letters
 * or an encoded international name, so `1.5` and `localhost` are not domains.
 */
const DOMAIN =
  /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:\p{L}{2,63}|xn--[a-z\d-]{1,59})\.?(?::\d{1,5})?(?:[/?#]\S*)?$/iu

/**
 * The target a link may point at, without the spaces at its ends, or `null`
 * when it may not be followed.
 *
 * With `typed`, the target is what a person typed in a link form, so a bare
 * domain becomes `https://…` and a bare email address `mailto:…`. A stored
 * document's target is never rewritten that way: a bare domain in a document
 * is refused, as `contentAddress` refuses any bare name.
 */
export function richTextHref(raw: unknown, options: RichTextHrefOptions = {}): string | null {
  if (typeof raw !== 'string') return null
  if (options.typed === true && contentAddress(raw) === null) {
    const typed = raw.trim()
    if (EMAIL.test(typed)) return contentAddress(`mailto:${typed}`)
    if (DOMAIN.test(typed)) return contentAddress(`https://${typed}`)
  }
  return contentAddress(raw)
}
