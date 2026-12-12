import { onTestFinished } from 'vitest'

import type { MountAdapter } from './run'

/**
 * The development warnings a test provokes on purpose (`docs/verification.md`).
 *
 * A member says through `console.warn` that it was given input it cannot draw
 * honestly: a negative part of a whole, a funnel whose counts rise, an empty
 * QR payload. A states fixture entry that shows such a state names the
 * warnings it provokes in `warns`, and a test that gives a member such input
 * names them here. The test expects them: each is kept off the console, and
 * the test fails if one of them has not come by the time it finishes. Any
 * other warning still reaches the console.
 *
 * A member's warning is named by the words its message starts with after
 * `polymorph: `, so a message that only shares a member's name is not kept
 * off the console. A warning a library under a member says is named by the
 * words its whole message starts with (`expectLibraryWarnings`).
 */

/** The start of each expected message of the running test, with whether it has come. */
const expected = new Map<string, boolean>()

/** `console.warn` as it was when a test first expected a warning, which every other warning reaches. */
let passOn: typeof console.warn | null = null

const PREFIX = 'polymorph: '

/** The expected start a message has, or `undefined` for a message no test expects. */
function expectedOf(message: unknown): string | undefined {
  if (typeof message !== 'string') return undefined
  for (const start of expected.keys()) if (message.startsWith(start)) return start
  return undefined
}

function keepOff(...data: unknown[]): void {
  const start = expectedOf(data[0])
  if (start !== undefined) expected.set(start, true)
  else passOn?.apply(console, data)
}

/** Puts `console.warn` back and fails the test for each expected warning that did not come. */
function settle(): void {
  const missing = [...expected].filter(([, came]) => !came).map(([start]) => start)
  expected.clear()
  if (console.warn === keepOff && passOn !== null) console.warn = passOn
  if (missing.length > 0) {
    throw new Error(
      `expected development warnings that did not come:\n${missing.map((start) => `  ${start}…`).join('\n')}`,
    )
  }
}

/** Expects messages that start with each of `starts` until the running test finishes. */
function expectStarts(starts: readonly string[]): void {
  if (starts.length === 0) return
  if (expected.size === 0) {
    if (console.warn !== keepOff) passOn = console.warn
    console.warn = keepOff
    onTestFinished(settle)
  }
  for (const start of starts) if (!expected.has(start)) expected.set(start, false)
}

/**
 * Declares that the running test provokes these development warnings of a
 * member, each named by the words after `polymorph: `. Call it inside a test,
 * before the input that provokes them. Calling it again adds to what the test
 * expects. An empty or missing list declares nothing.
 */
export function expectWarnings(texts: readonly string[] | undefined): void {
  expectStarts((texts ?? []).map((text) => `${PREFIX}${text}`))
}

/**
 * Declares that the running test provokes these warnings of a library a
 * member is built on, each named by the words its message starts with. Call it
 * inside a test, before the input that provokes them, beside a comment that
 * says why the library warns about a member that is right.
 */
export function expectLibraryWarnings(texts: readonly string[]): void {
  expectStarts(texts)
}

/** The entries of a shell's states fixtures, by member, as its galleries list them. */
export type WarningGalleries = readonly {
  readonly component: string
  readonly entries: readonly { readonly name: string; readonly warns?: readonly string[] }[]
}[]

/**
 * A conformance adapter that expects the warnings an entry names in `warns`
 * before it mounts the entry. React's adapter sits in the vendorable tree and
 * cannot import this module, so its laws wrap it with this.
 */
export function expectingWarnings(
  adapter: MountAdapter,
  galleries: WarningGalleries,
): MountAdapter {
  return {
    mount(member, props) {
      const entry = galleries
        .find((gallery) => gallery.component === member)
        ?.entries.find((each) => each.name === props.state)
      expectWarnings(entry?.warns)
      return adapter.mount(member, props)
    },
  }
}
