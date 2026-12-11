import type { Component } from 'solid-js'

import type { TemporalCodecs } from '@polymorph/elements/codecs'
import type { ElementDefinition } from '@polymorph/elements/definition'

/**
 * `@polymorph/elements` as a server reads it, for `polymorph prerender`.
 *
 * Each element's definition module calls `define` with its definition, the
 * Solid member it renders and, for a member that takes a date or a time, the
 * temporal codecs. In a browser `define` defines the custom element. The
 * prerender build resolves `@polymorph/elements` to this module
 * (`vite.build.config.ts`), where `define` records the three instead, so a
 * server reads the same definition modules a page loads and renders the
 * member each one names.
 */

/** One element as a server renders it: its definition, its Solid member, its temporal codecs. */
export interface ServerElement {
  readonly definition: ElementDefinition
  readonly component: Component<Record<string, unknown>>
  readonly temporal?: TemporalCodecs
}

/** Every element a definition module has defined, by tag. */
export const ELEMENTS = new Map<string, ServerElement>()

/** Records an element's definition, its Solid member and its temporal codecs. */
export function define(
  definition: ElementDefinition,
  component: Component<never>,
  temporal?: TemporalCodecs,
): undefined {
  ELEMENTS.set(definition.tag, {
    definition,
    component: component as unknown as Component<Record<string, unknown>>,
    ...(temporal === undefined ? {} : { temporal }),
  })
  return undefined
}
