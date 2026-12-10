import { render } from '@testing-library/react'
import { describe, it } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { autoHeightLaw, type AutoHeightLawProps } from '@polymorph/conformance/auto-height'
import { AutoHeight, type AutoHeightProps } from './AutoHeight'

/**
 * AutoHeight's motion is the law every renderer runs (`@polymorph/conformance/auto-height`):
 * the height eases only after an update in which `when` changed, from where it was drawn,
 * clipped while it moves and unclipped at rest, with its content interactive throughout.
 */

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<AutoHeightProps>(true)
  })
})

/** The content the law names: a button, then a row of each height. */
function drawn(props: AutoHeightLawProps) {
  return (
    <AutoHeight when={props.when}>
      <button type="button">Press</button>
      {props.rows.map((height, index) => (
        <div key={index} data-row="" style={{ height }} />
      ))}
    </AutoHeight>
  )
}

autoHeightLaw({
  shell: 'React',
  async mount(props) {
    let held = props
    const { rerender } = render(drawn(held))
    return {
      set(next) {
        held = { ...held, ...next }
        rerender(drawn(held))
      },
    }
  },
})
