import { useEffect, useState } from 'react'

import type { Take } from '../data/types'
import { decodeWav, encodeWav, RATE, renderSound, sliceSound } from '../logic/sound'
import { readBlob } from './blobs'
import { wait } from './files'

/**
 * A take's sound as an address an AudioPlayer plays. A seeded take is synthesised, a recorded
 * one is read from the browser's store, and a trimmed one is cut and written again as a WAV.
 * Each result is made once in a sitting.
 */

export type Playable =
  { status: 'loading' } | { status: 'ready'; url: string; seconds: number } | { status: 'failed' }

const made = new Map<string, Promise<{ url: string; seconds: number }>>()

const keyOf = (take: Take): string => {
  const sound = take.sound
  const source =
    sound.kind === 'synth' ? `synth:${sound.seed}:${sound.seconds}` : `blob:${sound.id}`
  return take.trim === null ? source : `${source}:${take.trim.start}-${take.trim.end}`
}

/** The samples of any recording the browser can decode, mixed down to one channel. */
async function decode(blob: Blob): Promise<{ samples: Float32Array; rate: number }> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const own = decodeWav(bytes)
  if (own !== null) return own
  const context = new AudioContext()
  try {
    const buffer = await context.decodeAudioData(bytes.buffer.slice(0))
    const samples = new Float32Array(buffer.length)
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const data = buffer.getChannelData(channel)
      for (let i = 0; i < data.length; i += 1) {
        samples[i] = (samples[i] ?? 0) + (data[i] ?? 0) / buffer.numberOfChannels
      }
    }
    return { samples, rate: buffer.sampleRate }
  } finally {
    void context.close()
  }
}

async function make(take: Take): Promise<{ url: string; seconds: number }> {
  const sound = take.sound
  if (sound.kind === 'blob' && take.trim === null) {
    const blob = await readBlob(sound.id)
    if (blob === null) throw new Error('sounds: the recording is not in this browser')
    return { url: URL.createObjectURL(blob), seconds: sound.seconds }
  }
  let samples: Float32Array
  let rate = RATE
  if (sound.kind === 'synth') samples = renderSound(sound.seed, sound.seconds)
  else {
    const blob = await readBlob(sound.id)
    if (blob === null) throw new Error('sounds: the recording is not in this browser')
    const decoded = await decode(blob)
    samples = decoded.samples
    rate = decoded.rate
  }
  if (take.trim !== null) samples = sliceSound(samples, rate, take.trim.start, take.trim.end)
  return { url: URL.createObjectURL(encodeWav(samples, rate)), seconds: samples.length / rate }
}

/** A take's sound, made once. */
export function soundOf(take: Take): Promise<{ url: string; seconds: number }> {
  const key = keyOf(take)
  let promise = made.get(key)
  if (promise === undefined) {
    promise = make(take)
    made.set(key, promise)
    // A failure is not kept, so the next ask tries again.
    promise.catch(() => made.delete(key))
  }
  return promise
}

export interface UseSoundOptions {
  /** The least time the sound takes to arrive, so its loading state can be seen. */
  delayMs?: number
  /** Stands in for a file that will not load. */
  fail?: boolean
}

/** A take's sound, kept current. An undefined take is loading. */
export function useSound(take: Take | undefined, options: UseSoundOptions = {}): Playable {
  const { delayMs = 0, fail = false } = options
  const key = take === undefined ? null : keyOf(take)
  const [held, setHeld] = useState<{ key: string | null; value: Playable }>({
    key: null,
    value: { status: 'loading' },
  })

  useEffect(() => {
    if (take === undefined || key === null) return undefined
    let current = true
    const settle = (value: Playable) => {
      if (current) setHeld({ key, value })
    }
    void Promise.all([
      fail ? Promise.reject(new Error('sounds: seeded failure')) : soundOf(take),
      wait(delayMs),
    ])
      .then(([sound]) => settle({ status: 'ready', ...sound }))
      .catch(() => wait(delayMs).then(() => settle({ status: 'failed' })))
    return () => {
      current = false
    }
  }, [take, key, fail, delayMs])

  return held.key === key && !(fail && held.value.status === 'ready')
    ? held.value
    : { status: 'loading' }
}
