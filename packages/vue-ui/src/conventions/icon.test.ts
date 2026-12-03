import { h } from 'vue'

import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import type { IconRole } from '@polymorph/engine'
import { Icon } from '@polymorph/vue'

import { mount } from '../mount'

/**
 * The Vue foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell.
 */
unknownIconLaw({
  shell: 'Vue',
  async mount(name) {
    await mount(() => h(Icon, { name: name as IconRole }))
  },
})
