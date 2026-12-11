import { brandIconLaw } from '@polymorph/conformance/icon-brand'
import { mirrorIconLaw } from '@polymorph/conformance/icon-mirror'
import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import { Icon } from '@polymorph/angular'

import { mountComponent } from '../mount'

/**
 * The Angular foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell, and drawn from a product's brand set, as
 * `@polymorph/conformance/icon-brand` states it. The gateway reads the set as
 * it draws, so a product registers the set before the app mounts.
 */
unknownIconLaw({
  shell: 'Angular',
  async mount(name) {
    await mountComponent(Icon, { name })
  },
})

brandIconLaw({
  shell: 'Angular',
  // An Angular application is built without the Vite plugin, so its table holds every role.
  leftOut: false,
  async mount(name) {
    await mountComponent(Icon, { name })
  },
})

// A right-to-left layout, in which a role that points along the line is drawn mirrored.
mirrorIconLaw({
  shell: 'Angular',
  async mount(name) {
    await mountComponent(Icon, { name })
  },
})
