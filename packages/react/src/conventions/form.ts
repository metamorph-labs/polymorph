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
  useLayoutEffect(
    () => followForm(() => root.current, { disabled: setHeld, reset: () => latest.current?.() }),
    [root],
  )
  return held
}
