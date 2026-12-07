import { h, nextTick, reactive } from 'vue'

import { listboxLaw, type ListboxLawProps } from '@polymorph/conformance/listbox'

import { mount } from '../mount'
import Listbox from './Listbox.vue'

/**
 * Listbox's keys, typeahead, runs, select-all, the order a choice is reported
 * in, its scroll position and focus when an option leaves, in the Vue shell
 * (`design/components/listbox.md`), as `@polymorph/conformance/listbox` states
 * them for every web shell.
 */
listboxLaw({
  shell: 'Vue',
  async mount({ props, multiple, defaultValue, onChange }) {
    const held = reactive<ListboxLawProps>({ ...props })
    await mount(() =>
      h(Listbox, {
        ariaLabel: 'Columns',
        multiple,
        defaultValue,
        options: held.options,
        onChange,
      }),
    )
    return {
      set(next) {
        Object.assign(held, next)
        return nextTick()
      },
    }
  },
})
