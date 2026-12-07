import { transferListLaw } from '@polymorph/conformance/transfer-list'

import { mount } from '../mount'
import TransferList from './TransferList'

/**
 * TransferList's moves, the order of its value, its commands, the selection
 * and focus after a move and what it announces, in the Solid shell
 * (`design/components/transfer-list.md`), as
 * `@polymorph/conformance/transfer-list` states them for every web shell.
 */
transferListLaw({
  shell: 'Solid',
  async mount({ props, defaultValue, onChange }) {
    await mount(() => (
      <TransferList
        aria-label="Columns"
        defaultValue={defaultValue}
        options={props.options}
        disabled={props.disabled}
        onChange={onChange}
      />
    ))
  },
})
