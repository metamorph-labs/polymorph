import type { ProposeAnswer, ProposeArgs } from '@polymorph/project/propose'
import type { Registry } from '@polymorph/registry'
import type { Framework } from '@polymorph/registry/frameworks'
import type { Palette, System } from '@polymorph/engine'
import type { LowerOptions } from '@polymorph/spec/lower'
import type { ScreenSpec } from '@polymorph/spec/schema'
import type { Options as PrettierOptions } from 'prettier'

/**
 * The messages between Studio's page and its engine worker (`worker.ts`), typed once for both
 * sides. The page sends a request with an id, and the worker answers that id once.
 */

/** What a screen is emitted as: a web framework's code, or SwiftUI or Compose. */
export type EmitTarget = Framework | 'ios' | 'android'

/** How a screen's file is written beside its target. */
export interface EmitOptions {
  /** Where the file goes: a Kotlin screen declares the package its directory names. */
  filepath?: string
  /** The project's Prettier options, as its config file holds them. Prettier's defaults when absent. */
  prettier?: PrettierOptions
  /** The design project's blocks, by id, for a screen that places one (`$block`). */
  blocks?: LowerOptions['blocks']
  /** The text each of the design project's assets is written as, by id: its path in the project. */
  assets?: LowerOptions['assets']
}

/** A brand's exact colours per role, as `proposeTheme` takes them. */
export type Pins = NonNullable<ProposeArgs['pins']>

/** The theme laws' verdict on a system and a palette, as the workbench's studio derives it. */
export interface Audit {
  /** No law refused the pair. */
  lawful: boolean
  /** The laws' messages, verbatim. Empty when the pair is lawful. */
  faults: string[]
  /** How many contrast pairings were measured, so a lawful verdict comes with a count. */
  checked: number
  /** The pair's theme sheet, or `null` when a law refused to resolve it. */
  css: string | null
}

/** Each call, with what it takes and what it answers. */
export interface Calls {
  emit: { args: { spec: ScreenSpec; target: EmitTarget; options: EmitOptions }; answer: string }
  audit: { args: { system: System; palette: Palette }; answer: Audit }
  propose: {
    args: { words: string; pins?: Pins; basedOn?: ProposeArgs['basedOn'] }
    answer: ProposeAnswer
  }
}

export type Call = keyof Calls

/** The first message: the registry the worker answers from, which the page has loaded. */
export interface Start {
  kind: 'start'
  registry: Registry
}

/** A request from the page. */
export type Request = {
  [K in Call]: { kind: 'call'; id: number; call: K; args: Calls[K]['args'] }
}[Call]

/** A refusal, as an error's name and message, which a page rethrows as an `Error`. */
export interface Refusal {
  name: string
  message: string
}

/** The worker's answer to one request. */
export type Response =
  | { id: number; ok: true; answer: Calls[Call]['answer'] }
  | { id: number; ok: false; refusal: Refusal }
