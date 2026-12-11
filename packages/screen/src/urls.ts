import { ADDRESS_KEYS, ADDRESS_SCHEMES } from '@polymorph/registry/runtime-members'

/**
 * The addresses a screen holds, and which of them a run-time screen may hold.
 *
 * A document a model writes reaches a page as data, and a string at a prop
 * that takes an address becomes a link the reader follows or a file the page
 * loads. So an address follows the engine's rule for an address from content
 * (`contentAddress`, `packages/engine/src/address.ts`), which Markdown's
 * links, a cited source's link and a rich-text document's links follow too:
 * one of four schemes, or a path inside the application (`/x`, `./x`, `../x`),
 * a query or a fragment. Any other address is a fault whose value is not
 * passed. A host that refuses addresses (`addresses: 'refused'`) is given none
 * at all: every value at an address key is a fault (`refusedAddress`).
 *
 * This package depends on no other at run time, so it holds a copy of the
 * engine's rule that also says why an address is refused. The law in
 * `urls.test.ts` runs both over the engine's table of cases
 * (`packages/engine/src/address-cases.ts`), so the copy cannot drift.
 *
 * The keys and the schemes are the registry's
 * (`@polymorph/registry/runtime-members`), which the run-time card reads too,
 * and are re-exported here. The address law in
 * `packages/screen/src/parity.test.ts` holds `ADDRESS_KEYS` to the vocabulary:
 * every prop and data type field the registry types as text that is named for
 * an address in HTML, or whose documentation says it holds a URL or a
 * picture, is one of them.
 */

export { ADDRESS_KEYS, ADDRESS_SCHEMES }

/**
 * The keys whose text is a list of addresses, as HTML's `srcset` is: each candidate is an
 * address, then a space and its width or density, and a comma parts two candidates.
 */
const ADDRESS_LIST_KEYS: ReadonlySet<string> = new Set(['srcSet'])

/** The last C0 control character's code, and DEL's. */
const LAST_CONTROL = 0x1f
const DELETE = 0x7f

/** Whether the text holds a C0 control character or DEL anywhere. */
function holdsControl(text: string): boolean {
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at)
    if (code <= LAST_CONTROL || code === DELETE) return true
  }
  return false
}

/**
 * The text without the spaces at its ends, which a URL parser strips. A loop, because a
 * regular expression anchored at the end walks a long run of spaces once for each of them.
 */
function unspaced(text: string): string {
  let start = 0
  let end = text.length
  while (start < end && text[start] === ' ') start += 1
  while (end > start && text[end - 1] === ' ') end -= 1
  return text.slice(start, end)
}

/** A scheme, as a URL parser reads one at the start of an address. */
const SCHEME = /^([a-zA-Z][a-zA-Z0-9+.-]*):/

/** A path inside the application: `/x` (not `//x` or `/\x`), `./x`, `../x`, `?x` or `#x`. */
const RELATIVE = /^(?:\/(?![/\\])|\.\.?\/|\?|#)/

/** `//x`, `/\x`, `\\x` or `\/x`: another host, as a browser reads the address. */
const ANOTHER_HOST = /^[/\\]{2}/

/**
 * Why a text is not an address a screen may hold, as the end of a sentence,
 * or `null` when it is one.
 *
 * A parser removes tabs and line breaks from inside an address and strips
 * controls and spaces from its ends, so `java\tscript:` is `javascript:`
 * where it is followed. An address that holds a control character is refused
 * whole, and a scheme is read after the spaces at the ends are stripped. A
 * colon after a `/`, `?` or `#` names no scheme: `/a:b` and `#x:y` are paths.
 */
export function addressFault(text: string): string | null {
  if (holdsControl(text)) return 'holds a control character, which hides what the address names'
  const address = unspaced(text)
  if (address === '') return 'is empty'
  const scheme = SCHEME.exec(address)?.[1]
  if (scheme !== undefined) {
    if (ADDRESS_SCHEMES.includes(`${scheme.toLowerCase()}:`)) return null
    return `names the scheme \`${scheme.toLowerCase()}:\``
  }
  if (ANOTHER_HOST.test(address)) {
    return 'starts with two slashes or backslashes, which a browser reads as another host'
  }
  if (RELATIVE.test(address)) return null
  return 'is a bare name, which a browser resolves against the page and a reader takes for a host'
}

/** A width or a density after a candidate's address: `640w`, `2x`, `1.5x`. */
const DESCRIPTOR = /^\d+(?:\.\d+)?[wxh]$/

/**
 * Why a list of addresses is not one a screen may hold, or `null` when it is one.
 *
 * A browser reads a candidate's address from the first character after spaces and commas up to
 * the next space. Commas that end the address end the candidate; otherwise its descriptors run to
 * the next comma. Each address follows `addressFault`, and each descriptor is a width or a
 * density, so no text after an address is read as anything else.
 */
export function addressListFault(text: string): string | null {
  if (holdsControl(text)) return 'holds a control character, which hides what the address names'
  let at = 0
  for (;;) {
    while (at < text.length && (text[at] === ' ' || text[at] === ',')) at += 1
    if (at >= text.length) return null
    let end = at
    while (end < text.length && text[end] !== ' ') end += 1
    let last = end
    while (last > at && text[last - 1] === ',') last -= 1
    const why = addressFault(text.slice(at, last))
    if (why !== null) return why
    at = end
    if (last < end) continue
    const comma = text.indexOf(',', at)
    const close = comma === -1 ? text.length : comma
    for (const descriptor of text.slice(at, close).split(' ')) {
      if (descriptor !== '' && !DESCRIPTOR.test(descriptor)) {
        return `holds \`${descriptor}\` where a width or a density goes`
      }
    }
    at = close
  }
}

/** The fault's message, in the validator's voice: what was written, why it is refused, and what is lawful. */
export function addressMessage(text: string, why: string): string {
  const shown = JSON.stringify(text.length <= 60 ? text : `${text.slice(0, 57)}…`)
  const schemes = ADDRESS_SCHEMES.map((scheme) => `\`${scheme}\``)
  return (
    `${shown} is not an address a screen may hold: it ${why} — an address is a path that ` +
    `starts with \`/\`, \`./\` or \`../\`, a query (\`?x\`), a fragment (\`#id\`), or ` +
    `${schemes.slice(0, -1).join(', ')} or ${schemes.at(-1) ?? ''}`
  )
}

/** What a value that is not text is, in a fault's words. */
function described(value: unknown): string {
  if (value === null) return '`null`'
  if (Array.isArray(value)) return 'a list'
  if (typeof value !== 'object') return `a ${typeof value}`
  const record = value as Record<string, unknown>
  if (typeof record['component'] === 'string') return 'an element'
  if ('$object' in record) return 'a structured object'
  return 'an object'
}

/**
 * The faults of a value at a key that takes an address, with their paths:
 * none when it is text that is an address a screen may hold, or a flat list of
 * such text. Anything else is refused whole, as a renderer may write any value
 * into an attribute as text: `[["javascript:…"]]` is written `javascript:…`,
 * and an object writes whatever its `toString` answers.
 */
export function addressFaults(
  key: string,
  value: unknown,
  path: string,
): { path: string; message: string }[] {
  const shape = (item: unknown, at: string) => ({
    path: at,
    message: `\`${key}\` takes an address as text, or a list of text, and this is ${described(item)}`,
  })
  const text = (item: string, at: string) => {
    const why = ADDRESS_LIST_KEYS.has(key) ? addressListFault(item) : addressFault(item)
    return why === null ? [] : [{ path: at, message: addressMessage(item, why) }]
  }
  if (typeof value === 'string') return text(value, path)
  if (!Array.isArray(value)) return [shape(value, path)]
  return value.flatMap((item, index) =>
    typeof item === 'string' ? text(item, `${path}[${index}]`) : [shape(item, `${path}[${index}]`)],
  )
}

/** The fault for a value at an address key, under a host that refuses addresses, in the validator's voice. */
export const refusedAddress = (key: string): string =>
  `\`${key}\` takes an address, and this host takes none — leave \`${key}\` out`
