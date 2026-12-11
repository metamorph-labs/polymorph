import { h } from 'vue'

import { brandIconLaw } from '@polymorph/conformance/icon-brand'
import { mirrorIconLaw } from '@polymorph/conformance/icon-mirror'
import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import type { IconRole } from '@polymorph/engine'
import { Icon } from '@polymorph/vue'

import { mount } from '../mount'

/**
 * The Vue foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell, and drawn from a product's brand set, as
 * `@polymorph/conformance/icon-brand` states it. The gateway reads the set as
 * it draws, so a product registers the set before the app mounts.
 */
unknownIconLaw({
  shell: 'Vue',
  async mount(name) {
    await mount(() => h(Icon, { name: name as IconRole }))
  },
})

brandIconLaw({
  shell: 'Vue',
  async mount(name) {
    await mount(() => h(Icon, { name: name as IconRole }))
  },
})

// A right-to-left layout, in which a role that points along the line is drawn mirrored.
mirrorIconLaw({
  shell: 'Vue',
  async mount(name) {
    await mount(() => h(Icon, { name: name as IconRole }))
  },
})
