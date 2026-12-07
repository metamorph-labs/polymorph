import { createSignal } from 'solid-js'

import { listboxLaw } from '@polymorph/conformance/listbox'

import { mount } from '../mount'
import Listbox from './Listbox'

/**
 * Listbox's keys, typeahead, runs, select-all, the order a choice is reported
 * in, its scroll position and focus when an option leaves, in the Solid shell
 * (`design/components/listbox.md`), as `@polymorph/conformance/listbox` states
 * them for every web shell.
 */
listboxLaw({
  shell: 'Solid',
  async mount({ props, multiple, defaultValue, onChange }) {
    const [held, setHeld] = createSignal(props)
    await mount(() => (
      <Listbox
        aria-label="Columns"
        multiple={multiple}
        defaultValue={defaultValue}
        options={held().options}
        onChange={onChange}
      />
    ))
    return {
      set(next) {
        setHeld((was) => ({ ...was, ...next }))
      },
    }
  },
})
