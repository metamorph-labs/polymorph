import { describe, expect, it } from 'vitest'

import { decodeWav, lengthOf, peakOf, RATE, renderSound, sliceSound, wavBytes } from './sound'

describe('the synthesised sound', () => {
  it('is as long as it is asked to be and never clips', () => {
    const samples = renderSound(7, 3)
    expect(samples.length).toBe(3 * RATE)
    expect(lengthOf(samples, RATE)).toBe(3)
    expect(peakOf(samples)).toBeGreaterThan(0.05)
    expect(peakOf(samples)).toBeLessThanOrEqual(1)
  })

  it('is the same for the same seed and differs for another', () => {
    expect(renderSound(3, 1)).toEqual(renderSound(3, 1))
    expect(renderSound(3, 1)).not.toEqual(renderSound(4, 1))
  })

  it('is written as a WAV that reads back with its rate and length', () => {
    const samples = renderSound(11, 0.5)
    const bytes = wavBytes(samples)
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe('WAVE')
    const read = decodeWav(bytes)
    expect(read?.rate).toBe(RATE)
    expect(read?.samples.length).toBe(samples.length)
    // Sixteen bits keep each sample to within one step.
    expect(Math.abs((read?.samples[100] ?? 0) - (samples[100] ?? 0))).toBeLessThan(0.001)
  })

  it('refuses bytes that are not a WAV', () => {
    expect(decodeWav(new Uint8Array(10))).toBeNull()
    expect(decodeWav(new Uint8Array(64))).toBeNull()
  })

  it('cuts a part out by seconds, held inside the recording', () => {
    const samples = renderSound(5, 4)
    expect(sliceSound(samples, RATE, 1, 3).length).toBe(2 * RATE)
    expect(sliceSound(samples, RATE, 3, 9).length).toBe(RATE)
    expect(sliceSound(samples, RATE, 1, 3)[0]).toBe(samples[RATE])
  })
})
