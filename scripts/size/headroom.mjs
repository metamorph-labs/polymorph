/**
 * The headroom a size ceiling carries above what its fixture measures.
 *
 * A ceiling set to the measured size fails on the next few bytes any change adds, and the
 * failure then says nothing about a heavy dependency. A ceiling far above the size lets one
 * through. So a ceiling is the measured size plus a stated share, and at least a stated
 * number of bytes, rounded up to a whole kilobyte, which is the unit `budgets.json` holds.
 * `pnpm size --rebase` writes each ceiling from its measurement by this rule.
 */

/** The share of the measured size a ceiling adds. */
export const HEADROOM_SHARE = 0.03

/** The least a ceiling adds, in bytes, so a small stylesheet has room too. */
export const HEADROOM_LEAST_BYTES = 512

/** The ceiling, in whole kilobytes, for a fixture that measures `bytes` gzipped. */
export function ceilingFor(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) throw new Error(`size: ${bytes} is not a size`)
  const room = Math.max(bytes * HEADROOM_SHARE, HEADROOM_LEAST_BYTES)
  return Math.max(1, Math.ceil((bytes + room) / 1024))
}

/** The ceilings for one fixture's measured JavaScript and CSS. */
export function ceilingsFor(size) {
  return { js: ceilingFor(size.js), css: ceilingFor(size.css) }
}

/**
 * The budgets after a rebase: each measured fixture takes its ceilings from its size, and a
 * fixture the run did not measure keeps the ones it has. The order of the file is kept.
 */
export function rebased(budgets, measured) {
  return Object.fromEntries(
    Object.entries(budgets).map(([fixture, budget]) => [
      fixture,
      measured[fixture] === undefined ? budget : ceilingsFor(measured[fixture]),
    ]),
  )
}
