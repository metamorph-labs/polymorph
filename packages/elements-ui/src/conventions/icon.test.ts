import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import { create } from '@polymorph/elements'

import { mountNodes } from '../mount'

/**
 * `<poly-icon>` given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell. A page writes the name as an attribute,
 * which no type reads.
 */
unknownIconLaw({
  shell: 'Elements',
  async mount(name) {
    await mountNodes(create('poly-icon', { name }))
  },
})
