import { describe, expect, it } from 'vitest'

import { inViewport } from './snapshot'

/** A length in pixels, as the rewrite writes it. */
const px = (amount: number) => `${String(amount)}px`

describe('a still picture’s viewport lengths', () => {
  it('are written in pixels of the frame’s viewport, on each axis', () => {
    expect(inViewport('.a { block-size: 100vh; block-size: 100dvh }', 1280, 800)).toBe(
      `.a { block-size: ${px(800)}; block-size: ${px(800)} }`,
    )
    expect(inViewport('.b { inline-size: 50vw; min-block-size: 10svh }', 1280, 800)).toBe(
      `.b { inline-size: ${px(640)}; min-block-size: ${px(80)} }`,
    )
    expect(inViewport('.c { inline-size: 25vmin; block-size: 0.5lvmax }', 1280, 800)).toBe(
      `.c { inline-size: ${px(200)}; block-size: ${px(6.4)} }`,
    )
  })

  it('leave an address and a name that only ends in a unit alone', () => {
    const face = '@font-face { src: url("data:font/woff2;base64,AA+9vhB/5vw=") }'
    expect(inViewport(face, 1280, 800)).toBe(face)
    const names = '.x { --pm-gap-2vh: 0; animation: fade-1vh }'
    expect(inViewport(names, 1280, 800)).toBe(names)
  })
})
