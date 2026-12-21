/**
 * The names of what a screen is handed off as, with no words or code beside them, so the parts
 * the page carries before the Handoff panel opens (its view and its command) stay small.
 * `targets.ts` holds each target's words, folder and file names.
 */

export const TARGET_IDS = [
  'react',
  'vue',
  'svelte',
  'solid',
  'angular',
  'elements',
  'ios',
  'android',
] as const

export type HandoffTarget = (typeof TARGET_IDS)[number]

/** Whether a value names a target, as a stored choice must before it is used. */
export const isTarget = (value: unknown): value is HandoffTarget =>
  typeof value === 'string' && (TARGET_IDS as readonly string[]).includes(value)
