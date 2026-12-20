/**
 * Base64, in the standard alphabet with padding and in the URL alphabet without it. Written here
 * because the core runs in a page and a worker, where there is no `Buffer`, and `btoa` reads text
 * rather than bytes. Decoding is strict: a character outside the alphabet, a misplaced `=` or a
 * length no encoder writes is refused with `null`, never read past.
 */

const STANDARD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const URL_SAFE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

const lookup = (alphabet: string): Int16Array => {
  const table = new Int16Array(128).fill(-1)
  for (let index = 0; index < alphabet.length; index += 1) table[alphabet.charCodeAt(index)] = index
  return table
}
const STANDARD_LOOKUP = lookup(STANDARD)
const URL_LOOKUP = lookup(URL_SAFE)

function encode(bytes: Uint8Array, alphabet: string, pad: boolean): string {
  let out = ''
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index] as number
    const b = bytes[index + 1]
    const c = bytes[index + 2]
    const triple = (a << 16) | ((b ?? 0) << 8) | (c ?? 0)
    out += alphabet[(triple >> 18) & 63]
    out += alphabet[(triple >> 12) & 63]
    out += b === undefined ? (pad ? '=' : '') : alphabet[(triple >> 6) & 63]
    out += c === undefined ? (pad ? '=' : '') : alphabet[triple & 63]
  }
  return out
}

function decode(text: string, table: Int16Array, padded: boolean): Uint8Array<ArrayBuffer> | null {
  let body = text
  if (padded) {
    if (text.length % 4 !== 0) return null
    const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
    body = text.slice(0, text.length - padding)
  }
  if (body.length % 4 === 1) return null
  const out = new Uint8Array(Math.floor((body.length * 3) / 4))
  let written = 0
  for (let index = 0; index < body.length; index += 4) {
    const digits: number[] = []
    for (let offset = 0; offset < 4 && index + offset < body.length; offset += 1) {
      const code = body.charCodeAt(index + offset)
      const digit = code < 128 ? (table[code] as number) : -1
      if (digit === -1) return null
      digits.push(digit)
    }
    const [a = 0, b = 0, c = 0, d = 0] = digits
    const triple = (a << 18) | (b << 12) | (c << 6) | d
    out[written++] = (triple >> 16) & 255
    if (digits.length > 2) out[written++] = (triple >> 8) & 255
    if (digits.length > 3) out[written++] = triple & 255
    // The bits an encoder leaves as zero after the last byte must be zero, or two texts read alike.
    if (digits.length === 2 && (b & 15) !== 0) return null
    if (digits.length === 3 && (c & 3) !== 0) return null
  }
  return out
}

/** Bytes as standard base64, with padding. */
export const toBase64 = (bytes: Uint8Array): string => encode(bytes, STANDARD, true)

/** Standard base64 as bytes, or `null` when the text is not base64 as `toBase64` writes it. */
export const fromBase64 = (text: string): Uint8Array<ArrayBuffer> | null =>
  decode(text, STANDARD_LOOKUP, true)

/** Bytes as URL-safe base64, without padding: the form a link carries. */
export const toBase64Url = (bytes: Uint8Array): string => encode(bytes, URL_SAFE, false)

/** URL-safe base64 as bytes, or `null` when the text is not base64 as `toBase64Url` writes it. */
export const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> | null =>
  decode(text, URL_LOOKUP, false)
