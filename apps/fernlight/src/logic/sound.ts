/**
 * The studio's sound, made in the browser. A recording is a run of samples between -1 and 1 at
 * one rate. `renderSound` writes one from a seed, so every seeded episode and take has a sound
 * that is the same on every visit and is never downloaded. `encodeWav` and `decodeWav` turn
 * samples into a WAV file and back.
 */

/** Samples a second. Low, because the files are made and held in the browser. */
export const RATE = 16_000

function generator(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The steps of a major pentatonic scale, in semitones. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]

/**
 * A recording made from a seed: a bed of slow surf and a line of soft chimes over it. The same
 * seed and length give the same samples.
 */
export function renderSound(seed: number, seconds: number, rate = RATE): Float32Array {
  const count = Math.max(0, Math.round(seconds * rate))
  const samples = new Float32Array(count)
  const random = generator(seed)

  // The surf: white noise through a low-pass, swelling every few seconds.
  const swell = 5 + random() * 4
  let held = 0
  for (let i = 0; i < count; i += 1) {
    held += 0.06 * (random() * 2 - 1 - held)
    const wave = Math.sin((Math.PI * i) / (swell * rate))
    samples[i] = held * (0.25 + 0.75 * wave * wave) * 0.9
  }

  // The chimes: one note every half second or so, each a sine that dies away.
  const root = 196 * 2 ** (Math.floor(random() * 7) / 12)
  let at = 0.4
  while (at < seconds - 0.3) {
    const step = SCALE[Math.floor(random() * SCALE.length)] ?? 0
    const pitch = root * 2 ** (step / 12)
    const loud = 0.12 + random() * 0.1
    const start = Math.round(at * rate)
    const length = Math.min(count - start, Math.round(1.6 * rate))
    for (let i = 0; i < length; i += 1) {
      const t = i / rate
      const fade = Math.exp(-3.2 * t) * Math.min(1, t * 200)
      const tone = Math.sin(2 * Math.PI * pitch * t) + 0.3 * Math.sin(4 * Math.PI * pitch * t)
      samples[start + i] = (samples[start + i] ?? 0) + tone * fade * loud
    }
    at += 0.35 + random() * 0.6
  }

  // Half a second in and out, so no recording starts or ends on a click.
  const edge = Math.min(Math.round(rate / 2), Math.floor(count / 2))
  for (let i = 0; i < edge; i += 1) {
    const gain = i / edge
    samples[i] = (samples[i] ?? 0) * gain
    samples[count - 1 - i] = (samples[count - 1 - i] ?? 0) * gain
  }
  return samples
}

/** The part of a recording between two times, in seconds. The times are held inside it. */
export function sliceSound(
  samples: Float32Array,
  rate: number,
  start: number,
  end: number,
): Float32Array {
  const from = Math.min(samples.length, Math.max(0, Math.round(start * rate)))
  const to = Math.min(samples.length, Math.max(from, Math.round(end * rate)))
  return samples.slice(from, to)
}

/** How long a recording is, in seconds. */
export const lengthOf = (samples: Float32Array, rate: number): number => samples.length / rate

const HEADER = 44

/** A recording as the bytes of a mono, 16-bit WAV file. */
export function wavBytes(samples: Float32Array, rate = RATE): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(HEADER + samples.length * 2)
  const view = new DataView(bytes.buffer)
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i))
  }
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.max(-1, Math.min(1, samples[i] ?? 0))
    view.setInt16(HEADER + i * 2, Math.round(value * 32767), true)
  }
  return bytes
}

/** A recording as a WAV file. */
export function encodeWav(samples: Float32Array, rate = RATE): Blob {
  return new Blob([wavBytes(samples, rate)], { type: 'audio/wav' })
}

/** The samples and rate of a mono, 16-bit WAV file this module wrote, or null for any other file. */
export function decodeWav(bytes: Uint8Array): { samples: Float32Array; rate: number } | null {
  if (bytes.length < HEADER) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (offset: number) =>
    String.fromCharCode(...Array.from({ length: 4 }, (_, i) => view.getUint8(offset + i)))
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || tag(36) !== 'data') return null
  if (view.getUint16(22, true) !== 1 || view.getUint16(34, true) !== 16) return null
  const rate = view.getUint32(24, true)
  const count = Math.min(view.getUint32(40, true), bytes.length - HEADER) >> 1
  const samples = new Float32Array(count)
  for (let i = 0; i < count; i += 1) samples[i] = view.getInt16(HEADER + i * 2, true) / 32767
  return { samples, rate }
}

/** The loudest sample of a recording, from 0 to 1. */
export function peakOf(samples: Float32Array): number {
  let peak = 0
  for (const value of samples) peak = Math.max(peak, Math.abs(value))
  return Math.min(1, peak)
}
