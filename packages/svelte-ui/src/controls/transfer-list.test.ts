import { transferListLaw } from '@polymorph/conformance/transfer-list'

import { render } from '../mount'
import TransferList from './TransferList.svelte'

/**
 * TransferList's moves, the order of its value, its commands, the selection
 * and focus after a move and what it announces, in the Svelte shell
 * (`design/components/transfer-list.md`), as
 * `@polymorph/conformance/transfer-list` states them for every web shell.
 */
transferListLaw({
  shell: 'Svelte',
  async mount({ props, defaultValue, onChange }) {
    await render(TransferList, { ariaLabel: 'Columns', defaultValue, ...props, onChange })
  },
})
