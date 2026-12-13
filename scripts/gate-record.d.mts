/** The declarations of `gate-record.mjs`, for the test that imports it. */

export function recordDir(root?: string): string
export function recordPass(
  root?: string,
): { recorded: true; commit: string } | { recorded: false; why: string }
export function passedOn(commit: string, root?: string): boolean
export function versionOnly(
  from: string,
  to: string,
  root?: string,
): { ok: true } | { ok: false; why: string }
export function coveringPass(root?: string): string | null
