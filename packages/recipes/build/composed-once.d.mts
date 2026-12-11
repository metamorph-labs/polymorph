import type { Plugin } from 'vite'

/**
 * A stylesheet's top-level statements, each without comments and with every
 * run of white space outside a string as one space.
 */
export function statements(css: string): string[]

/**
 * `whole` without the run of statements equal to `part`, or `null` when `part`
 * is not in it whole.
 */
export function withoutRun(whole: string[], part: string[]): string[] | null

/**
 * The build plugin that writes a composed recipe's rules into a stylesheet of
 * its own, which each recipe that composes from it imports before its own.
 */
export function composedOnce(): Plugin
