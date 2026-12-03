import { h } from 'vue'

import { contextMenuLayoutLaw } from '@polymorph/conformance/context-menu-layout'

import Grid from '../layout/Grid.vue'
import { mount } from '../mount'
import Card from '../structure/Card.vue'
import ContextMenu from './ContextMenu.vue'

/**
 * Where ContextMenu's surface is laid out in the Vue shell (`design/components/context-menu.md`),
 * as `@polymorph/conformance/context-menu-layout` states it for every web shell.
 */
contextMenuLayoutLaw({
  shell: 'Vue',
  async mount() {
    const card = (text: string) => h(Card, {}, { default: () => [text] })
    await mount(() =>
      h(
        Grid,
        { columns: 3 },
        {
          default: () => [
            card('One'),
            h(
              ContextMenu,
              { entries: [{ label: 'Assign to me', onSelect: () => {} }] },
              { default: () => [card('Two')] },
            ),
            card('Three'),
          ],
        },
      ),
    )
  },
})
