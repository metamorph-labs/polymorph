import { tick } from 'svelte'

import { listboxLaw } from '@polymorph/conformance/listbox'

import { render } from '../mount'
import { live } from '../testing/live.svelte'
import Listbox from './Listbox.svelte'

/**
 * Listbox's keys, typeahead, runs, select-all, the order a choice is reported
 * in, its scroll position and focus when an option leaves, in the Svelte shell
 * (`design/components/listbox.md`), as `@polymorph/conformance/listbox` states
 * them for every web shell.
 */
listboxLaw({
  shell: 'Svelte',
  async mount({ props, multiple, defaultValue, onChange }) {
    const held = live({ ariaLabel: 'Columns', multiple, defaultValue, onChange, ...props })
    await render(Listbox, held)
    return {
      set(next) {
        Object.assign(held, next)
        return tick()
      },
    }
  },
})
