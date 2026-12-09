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
