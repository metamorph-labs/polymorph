import { transferListLaw } from '@polymorph/conformance/transfer-list'

import { mountElement } from '../mount'
import './TransferList'

/**
 * TransferList's moves, the order of its value, its commands, the selection
 * and focus after a move and what it announces, as an element
 * (`design/components/transfer-list.md`), as
 * `@polymorph/conformance/transfer-list` states them for every web shell.
 */
transferListLaw({
  shell: 'Elements',
  async mount({ props, defaultValue, onChange }) {
    await mountElement('poly-transfer-list', {
      'aria-label': 'Columns',
      defaultValue,
      ...props,
      onChange,
    })
  },
})
