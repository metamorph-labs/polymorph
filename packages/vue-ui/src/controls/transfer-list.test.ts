import { h } from 'vue'

import { transferListLaw } from '@polymorph/conformance/transfer-list'

import { mount } from '../mount'
import TransferList from './TransferList.vue'

/**
 * TransferList's moves, the order of its value, its commands, the selection
 * and focus after a move and what it announces, in the Vue shell
 * (`design/components/transfer-list.md`), as
 * `@polymorph/conformance/transfer-list` states them for every web shell.
 */
transferListLaw({
  shell: 'Vue',
  async mount({ props, defaultValue, onChange }) {
    await mount(() => h(TransferList, { ariaLabel: 'Columns', defaultValue, ...props, onChange }))
  },
})
