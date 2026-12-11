/**
 * SHA-256 of a string's UTF-8 bytes, in base64: the digest a Content Security Policy's hash
 * source carries (`'sha256-…'`). It is computed here, synchronously and with no dependency, so
 * the hash of the pre-paint script can be read wherever a policy is written: a server that sets
 * the header, a build script, or a page. The Web Crypto digest is asynchronous and needs a
 * secure context, which a policy written at start-up does not always have.
 */

/**
 * The first 32 bits of the fractional parts of the cube roots of the first 64 primes. The
 * constants are plain arrays, so a bundler drops the module from an application that does not
 * call it.
 */
const ROUND = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]

/** The first 32 bits of the fractional parts of the square roots of the first 8 primes. */
const INITIAL = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]

const rotate = (word: number, by: number): number => (word >>> by) | (word << (32 - by))

/** The SHA-256 digest of `text`'s UTF-8 bytes. */
function digest(text: string): Uint8Array {
  const message = new TextEncoder().encode(text)
  // The message, a one bit, zeros, and its length in bits as 64 bits, to a multiple of 64 bytes.
  const padded = new Uint8Array(Math.ceil((message.length + 9) / 64) * 64)
  padded.set(message)
  padded[message.length] = 0x80
  const view = new DataView(padded.buffer)
  const bits = message.length * 8
  view.setUint32(padded.length - 8, Math.floor(bits / 0x100000000))
  view.setUint32(padded.length - 4, bits >>> 0)

  const hash = Uint32Array.from(INITIAL)
  const schedule = new Uint32Array(64)
  const at = (array: ArrayLike<number>, index: number): number => array[index] ?? 0
  for (let block = 0; block < padded.length; block += 64) {
    for (let i = 0; i < 16; i++) schedule[i] = view.getUint32(block + i * 4)
    for (let i = 16; i < 64; i++) {
      const before = at(schedule, i - 15)
      const near = at(schedule, i - 2)
      const s0 = rotate(before, 7) ^ rotate(before, 18) ^ (before >>> 3)
      const s1 = rotate(near, 17) ^ rotate(near, 19) ^ (near >>> 10)
      schedule[i] = at(schedule, i - 16) + s0 + at(schedule, i - 7) + s1
    }

    let a = at(hash, 0)
    let b = at(hash, 1)
    let c = at(hash, 2)
    let d = at(hash, 3)
    let e = at(hash, 4)
    let f = at(hash, 5)
    let g = at(hash, 6)
    let h = at(hash, 7)
    for (let i = 0; i < 64; i++) {
      const s1 = rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)
      const choice = (e & f) ^ (~e & g)
      const first = (h + s1 + choice + at(ROUND, i) + at(schedule, i)) | 0
      const s0 = rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)
      const majority = (a & b) ^ (a & c) ^ (b & c)
      const second = (s0 + majority) | 0
      h = g
      g = f
      f = e
      e = (d + first) | 0
      d = c
      c = b
      b = a
      a = (first + second) | 0
    }
    // A `Uint32Array` keeps each sum modulo 2^32.
    hash[0] = at(hash, 0) + a
    hash[1] = at(hash, 1) + b
    hash[2] = at(hash, 2) + c
    hash[3] = at(hash, 3) + d
    hash[4] = at(hash, 4) + e
    hash[5] = at(hash, 5) + f
    hash[6] = at(hash, 6) + g
    hash[7] = at(hash, 7) + h
  }

  const out = new Uint8Array(32)
  const written = new DataView(out.buffer)
  hash.forEach((word, i) => written.setUint32(i * 4, word))
  return out
}

/** `text`'s SHA-256, base64-encoded with padding, as a hash source writes it. */
export function sha256Base64(text: string): string {
  let binary = ''
  for (const byte of digest(text)) binary += String.fromCharCode(byte)
  return btoa(binary)
}
