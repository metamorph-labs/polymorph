import {
  afterEveryRender,
  afterNextRender,
  afterRenderEffect,
  computed,
  untracked,
} from '@angular/core'

/**
 * A description's effects: statements run after the document has updated.
 * Each is called in the member's injection context.
 */

/** Runs once, after the member's first render. */
export function mountEffect(run: () => void): void {
  afterNextRender(() => untracked(run))
}

/**
 * Runs after the member's first render unless `mount` is `false`, and again
 * after each render that follows a change of what `watch` returns, as Vue runs
 * a `watch` with `flush: 'post'`: not each time a value it was read from
 * changes, only when the result does.
 */
export function watchEffect(watch: () => unknown, run: () => void, mount: boolean): void {
  const value = computed(watch)
  let first = true
  afterRenderEffect(() => {
    value()
    untracked(() => {
      if (first) {
        first = false
        if (mount) run()
        return
      }
      run()
    })
  })
}

/**
 * `watchEffect` for a value read from what the caller put in a slot (its text,
 * its members), which no signal follows: the value is read after every render
 * and compared with the one before. A list (`[orientation, Boolean(slots.end)]`)
 * is compared item by item, because the watch makes a new one on every read,
 * and a run that sets state would otherwise render again after each render.
 */
export function watchMeasured(watch: () => unknown, run: () => void, mount: boolean): void {
  let first = true
  let before: unknown
  afterEveryRender(() => {
    const now = untracked(watch)
    if (first) {
      first = false
      before = now
      if (mount) untracked(run)
      return
    }
    if (same(now, before)) return
    before = now
    untracked(run)
  })
}

/** Whether two watched values are the same: the same value, or lists of the same values. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
  return a.every((item, at) => Object.is(item, b[at]))
}
