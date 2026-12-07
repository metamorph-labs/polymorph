import { h, nextTick, shallowReactive } from 'vue'

import { virtualListLaw, type VirtualListLawProps } from '@polymorph/conformance/virtual-list'

import { mount } from '../mount'
import VirtualList from './VirtualList.vue'

/**
 * Which rows a VirtualList draws, where focus stays and when it asks for more,
 * in the Vue shell (`design/components/virtual-list.md`), as
 * `@polymorph/conformance/virtual-list` states it for every web shell.
 *
 * The props are shallow state, as an application holds a long list: it
 * replaces the array, and deep state would make every row reactive.
 */
virtualListLaw({
  shell: 'Vue',
  async mount({ props, onSelect, onLoadMore }) {
    const held = shallowReactive<VirtualListLawProps>({ ...props })
    const { host } = await mount(() =>
      h(VirtualList, {
        label: 'Inbox',
        emptyState: { title: 'No messages' },
        ...held,
        ...(onSelect === undefined ? {} : { onSelect }),
        ...(onLoadMore === undefined ? {} : { onLoadMore }),
      }),
    )
    return {
      host,
      set(next) {
        Object.assign(held, next)
        return nextTick()
      },
    }
  },
})
