import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Relay's screens and the specs written from them (`design/screens/*.json`). The spec package's
 * round trip (`packages/spec/roundtrip.test.ts`) emits the specs and typechecks them against the
 * vocabulary. A spec that stopped covering the screen it was written from would pass every one of
 * those laws while describing nothing real, so this law reads the hand-written screens and checks
 * that the specs mention what they compose.
 */

const ROOT = resolve(import.meta.dirname, '../../../..')

/** The three screens Relay was written from, and the file each mirrors. */
const SCREENS = [
  { spec: 'inbox', from: 'InboxPage.tsx' },
  { spec: 'new-ticket', from: 'NewTicketPage.tsx' },
  { spec: 'settings', from: 'SettingsPage.tsx' },
]

/**
 * The components a screen composes in its returned tree.
 *
 * It is scoped to the `return`, and that boundary is the container/view split. Above it a screen
 * has state, derived data and, in InboxPage, column definitions whose cells render `Avatar` and
 * `Badge`. Those are code: a function per cell, which a spec cannot express and correctly
 * receives as an input. Below the return is composition, which is what a spec is for. A scan of
 * the whole file would require the spec to cover the cell renderers, and a spec that covered them
 * would no longer be declarative.
 */
function composedBy(file: string): Set<string> {
  const source = readFileSync(resolve(import.meta.dirname, file), 'utf8')
  const tree = source.slice(source.lastIndexOf('\n  return ('))

  const names = [...tree.matchAll(/<([A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)?)[\s/>]/g)].map(
    (match) => match[1] as string,
  )

  // `SettingsArchetype` is `SettingsPage` under an alias. The screen and the archetype share a
  // name, and only the container has to disambiguate.
  return new Set(names.filter((name) => name !== 'SettingsArchetype'))
}

describe('Relay’s screens, re-expressed as specs', () => {
  it('still describe the screens they were written from', () => {
    /*
     * The check is one-directional. A spec may name more than its screen (the emitted view takes
     * as props what the container computes, and a container may wrap things the view does not).
     * It may not name fewer, because that is the direction drift goes.
     */
    for (const screen of SCREENS) {
      const spec = JSON.stringify(
        JSON.parse(readFileSync(resolve(ROOT, `design/screens/${screen.spec}.json`), 'utf8')),
      )
      const missing = [...composedBy(screen.from)]
        .filter((name) => !spec.includes(`"${name}"`))
        .sort()
      expect(missing, `${screen.spec} no longer covers ${screen.from}`).toEqual([])
    }
  })
})
