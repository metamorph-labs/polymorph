import { brandIconLaw } from '@polymorph/conformance/icon-brand'
import { mirrorIconLaw } from '@polymorph/conformance/icon-mirror'
import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import type { IconRole } from '@polymorph/engine'
import { Icon } from '@polymorph/solid'

import { mount } from '../mount'

/**
 * The Solid foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell, and drawn from a product's brand set, as
 * `@polymorph/conformance/icon-brand` states it. The Solid gateway draws again
 * when a set arrives after it drew.
 */
unknownIconLaw({
  shell: 'Solid',
  async mount(name) {
    await mount(() => <Icon name={name as IconRole} />)
  },
})

brandIconLaw({
  shell: 'Solid',
  redraws: true,
  async mount(name) {
    await mount(() => <Icon name={name as IconRole} />)
  },
})

// A right-to-left layout, in which a role that points along the line is drawn mirrored.
mirrorIconLaw({
  shell: 'Solid',
  async mount(name) {
    await mount(() => <Icon name={name as IconRole} />)
  },
})
