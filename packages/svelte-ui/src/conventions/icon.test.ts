import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import type { IconRole } from '@polymorph/engine'
import { Icon } from '@polymorph/svelte'

import { render } from '../mount'

/**
 * The Svelte foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell.
 */
unknownIconLaw({
  shell: 'Svelte',
  async mount(name) {
    await render(Icon, { name: name as IconRole })
  },
})
