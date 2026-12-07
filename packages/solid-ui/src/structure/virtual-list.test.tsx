import { createSignal } from 'solid-js'

import { virtualListLaw } from '@polymorph/conformance/virtual-list'

import { mount } from '../mount'
import VirtualList from './VirtualList'

/**
 * Which rows a VirtualList draws, where focus stays and when it asks for more,
 * in the Solid shell (`design/components/virtual-list.md`), as
 * `@polymorph/conformance/virtual-list` states it for every web shell.
 */
virtualListLaw({
  shell: 'Solid',
  async mount({ props, onSelect, onLoadMore }) {
    const [held, setHeld] = createSignal(props)
    const { host } = await mount(() => (
      <VirtualList
        label="Inbox"
        emptyState={{ title: 'No messages' }}
        {...held()}
        {...(onSelect === undefined ? {} : { onSelect })}
        {...(onLoadMore === undefined ? {} : { onLoadMore })}
      />
    ))
    return {
      host,
      set(next) {
        setHeld((was) => ({ ...was, ...next }))
      },
    }
  },
})
