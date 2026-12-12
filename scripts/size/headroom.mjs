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

/** The budget written for one measurement, including its framework-relative cost. */
export function budgetFor(size, floorName, floorSize) {
  const absolute = { ...ceilingsFor(size), requests: size.requests }
  if (floorName === undefined) return absolute
  if (floorSize === undefined) throw new Error(`size: ${floorName} was not measured`)
  return {
    ...absolute,
    floor: floorName,
    incremental: ceilingsFor({
      js: Math.max(0, size.js - floorSize.js),
      css: Math.max(0, size.css - floorSize.css),
    }),
  }
}

/** The share of a ceiling a rebase may add to it unless the fixture is named. */
export const LARGE_RISE_SHARE = 0.1

/**
 * The budgets after a rebase, and what stops it.
 *
 * Each measured fixture takes its ceilings from its size, and a fixture the run did not measure
 * keeps the ones it has. The order of the file is kept. A ceiling that falls needs nothing. A
 * ceiling that rises needs a `reason`, which is stored on the fixture's entry in place of the
 * one it had, and a rise of more than `LARGE_RISE_SHARE` of the ceiling also needs the fixture in
 * `named`, the fixtures the run was asked for by name. `faults` says each rise that lacks one;
 * with a fault, `budgets` is the file unchanged.
 */
export function rebased(budgets, measured, { reason = '', named = [] } = {}) {
  const rises = []
  const faults = []
  const next = Object.fromEntries(
    Object.entries(budgets).map(([fixture, budget]) => {
      if (measured[fixture] === undefined) return [fixture, budget]
      const to = budgetFor(
        measured[fixture],
        budget.floor,
        budget.floor === undefined ? undefined : measured[budget.floor],
      )
      const values = [
        ['js', budget.js, to.js],
        ['css', budget.css, to.css],
        ['requests', budget.requests, to.requests],
        ...(to.incremental === undefined
          ? []
          : [
              ['incremental.js', budget.incremental?.js, to.incremental.js],
              ['incremental.css', budget.incremental?.css, to.incremental.css],
            ]),
      ]
      // Adding a newly measured dimension is a schema migration, not evidence that the fixture
      // grew. Once present, a higher ceiling or request count is a rise like the existing ones.
      const risen = values.filter(([, from, next]) => from !== undefined && next > from)
      for (const [kind, from, next] of risen) {
        rises.push({ fixture, kind, from, to: next })
        if (reason.trim() === '') {
          faults.push(
            `${fixture} ${kind} would rise from ${from ?? 'unset'} to ${next}${kind === 'requests' ? '' : ' kB'}: give --reason "<why it grew>"`,
          )
        } else if (next - from > Math.max(1, from * LARGE_RISE_SHARE) && !named.includes(fixture)) {
          faults.push(
            `${fixture} ${kind} would rise from ${from ?? 'unset'} to ${next}${kind === 'requests' ? '' : ' kB'}, more than ${LARGE_RISE_SHARE * 100}%: name the fixture to rebase it`,
          )
        }
      }
      const kept = risen.length > 0 ? reason.trim() : budget.reason
      return [fixture, kept === undefined ? to : { ...to, reason: kept }]
    }),
  )
  return { budgets: faults.length > 0 ? budgets : next, rises, faults }
}
