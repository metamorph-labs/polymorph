import { contextMenuLayoutLaw } from '@polymorph/conformance/context-menu-layout'

import { render } from '../mount'
import ContextMenuGridHarness from '../testing/ContextMenuGridHarness.svelte'

/**
 * Where ContextMenu's surface is laid out in the Svelte shell
 * (`design/components/context-menu.md`), as `@polymorph/conformance/context-menu-layout` states
 * it for every web shell.
 */
contextMenuLayoutLaw({
  shell: 'Svelte',
  async mount() {
    await render(ContextMenuGridHarness, {})
  },
})
