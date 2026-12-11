import { brandIconLaw } from '@polymorph/conformance/icon-brand'
import { mirrorIconLaw } from '@polymorph/conformance/icon-mirror'
import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import type { IconRole } from '@polymorph/engine'
import { Icon } from '@polymorph/svelte'

import { render } from '../mount'

/**
 * The Svelte foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell, and drawn from a product's brand set, as
 * `@polymorph/conformance/icon-brand` states it. The gateway reads the set as
 * it draws, so a product registers the set before the app mounts.
 */
unknownIconLaw({
  shell: 'Svelte',
  async mount(name) {
    await render(Icon, { name: name as IconRole })
  },
})

brandIconLaw({
  shell: 'Svelte',
  async mount(name) {
    await render(Icon, { name: name as IconRole })
  },
})

// A right-to-left layout, in which a role that points along the line is drawn mirrored.
mirrorIconLaw({
  shell: 'Svelte',
  async mount(name) {
    await render(Icon, { name: name as IconRole })
  },
})
