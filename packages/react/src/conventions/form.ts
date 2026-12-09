'use client'

import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { followForm } from '@polymorph/engine'

/**
 * A member's ties to the form it is in (`followForm` in `@polymorph/engine`).
 *
 * It returns whether a disabled `<fieldset>` holds the member, which the member adds to its own
 * `disabled`: the browser has already disabled the member's native inputs there, and the member's
 * look, its other parts and what it tells an agent follow its prop. `reset` runs when the form
 * resets, and puts back the value the member was drawn with as a person's change would.
 *
 * `root` is any element of the member. It is read at each event, so a member whose root changes
 * between draws needs no second call.
 */
export function useFormControl(root: RefObject<Element | null>, reset?: () => void): boolean {
  const [held, setHeld] = useState(false)
  const latest = useRef(reset)
  useLayoutEffect(() => {
    latest.current = reset
  })
  // A member that gives no reset takes no part in one: of members drawn in each other only the
  // outermost that resets is run (`followForm`), and a wrapper with none leaves it to its field.
  const resets = reset !== undefined
  useLayoutEffect(
    () =>
      followForm(() => root.current, {
        disabled: setHeld,
        ...(resets ? { reset: () => latest.current?.() } : {}),
      }),
    [root, resets],
  )
  return held
}

/**
 * The reset half of `useFormControl` alone, for a member whose reset reads something made after
 * the member needs its `disabled`: a substrate's state takes `disabled` and holds the setter the
 * reset calls. Such a member calls `useFormControl(root)` first and this hook once that state
 * exists.
 */
export function useFormReset(root: RefObject<Element | null>, reset: () => void): void {
  const latest = useRef(reset)
  useLayoutEffect(() => {
    latest.current = reset
  })
  useLayoutEffect(() => followForm(() => root.current, { reset: () => latest.current() }), [root])
}

/**
 * Whether a form the member is in is being reset, as a ref a handler reads. A substrate that
 * follows its form itself (React Aria, Radix) listens on the form, so it resets its part before
 * the member's own reset runs on the document, and reports that as a person's change. A member
 * that holds the value of several such parts, or of one part and more, ignores those reports and
 * puts its whole first value back in its own reset, so the caller hears one change.
 *
 * The mark is set as the document hears the reset on its way to the form. A timer takes it off,
 * because the member never hears a reset a listener cancelled.
 */
export function useFormResetting(root: RefObject<Element | null>): RefObject<boolean> {
  const resetting = useRef(false)
  useLayoutEffect(() => {
    const begin = (event: Event) => {
      const form = event.target
      const element = root.current
      if (!(form instanceof HTMLFormElement) || element === null || !form.contains(element)) return
      resetting.current = true
      setTimeout(() => (resetting.current = false), 0)
    }
    document.addEventListener('reset', begin, true)
    return () => document.removeEventListener('reset', begin, true)
  }, [root])
  return resetting
}
