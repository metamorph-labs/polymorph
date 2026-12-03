import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import { Icon } from '@polymorph/angular'

import { mountComponent } from '../mount'

/**
 * The Angular foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell.
 */
unknownIconLaw({
  shell: 'Angular',
  async mount(name) {
    await mountComponent(Icon, { name })
  },
})
