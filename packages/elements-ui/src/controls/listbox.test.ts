import { listboxLaw } from '@polymorph/conformance/listbox'

import { mountElement } from '../mount'
import './Listbox'

/**
 * Listbox's keys, typeahead, runs, select-all, the order a choice is reported
 * in, its scroll position and focus when an option leaves, as
 * `@polymorph/conformance/listbox` states them for every shell.
 */
listboxLaw({
  shell: 'Elements',
  async mount({ props, multiple, defaultValue, onChange }) {
    const { set } = await mountElement('poly-listbox', {
      'aria-label': 'Columns',
      multiple,
      defaultValue,
      ...props,
      onChange,
    })
    return { set }
  },
})
