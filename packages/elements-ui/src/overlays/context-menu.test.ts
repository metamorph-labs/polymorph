import { create } from '@polymorph/elements'
import { contextMenuLayoutLaw } from '@polymorph/conformance/context-menu-layout'

import { mountElement } from '../mount'
import '../layout/Grid'
import '../structure/Card'
import './ContextMenu'

/**
 * Where ContextMenu's surface is laid out as an element (`design/components/context-menu.md`),
 * as `@polymorph/conformance/context-menu-layout` states it for every web shell. The markup is
 * what a page writes: the Cards and the ContextMenu inside the Grid's element.
 */
contextMenuLayoutLaw({
  shell: 'Elements',
  async mount() {
    await mountElement(
      'poly-grid',
      { columns: 3 },
      {
        children: [
          create('poly-card', {}, ['One']),
          create(
            'poly-context-menu',
            { entries: [{ label: 'Assign to me', onSelect: () => {} }] },
            [create('poly-card', {}, ['Two'])],
          ),
          create('poly-card', {}, ['Three']),
        ],
      },
    )
  },
})
