import { cardMediaLaw } from '@polymorph/conformance/card-media'
import { cardWarningsLaw } from '@polymorph/conformance/card-warnings'

import { svelteAdapter } from '../conformance/svelte'
import { render } from '../mount'
import CardWarningsHarness from '../testing/CardWarningsHarness.svelte'

/**
 * Card in the Svelte shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Svelte', adapter: svelteAdapter })

cardWarningsLaw({
  shell: 'Svelte',
  async mount(kind) {
    await render(CardWarningsHarness, { kind })
  },
})
