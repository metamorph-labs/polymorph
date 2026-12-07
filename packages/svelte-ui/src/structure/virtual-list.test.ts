import { tick } from 'svelte'

import { virtualListLaw } from '@polymorph/conformance/virtual-list'

import { render } from '../mount'
import { liveRaw } from '../testing/live.svelte'
import VirtualList from './VirtualList.svelte'

/**
 * Which rows a VirtualList draws, where focus stays and when it asks for more,
 * in the Svelte shell (`design/components/virtual-list.md`), as
 * `@polymorph/conformance/virtual-list` states it for every web shell.
 *
 * The props are raw state, as an application holds a long list: it replaces
 * the array, and a deep proxy would wrap every row. A prop the law does not
 * pass is `undefined`, which the member reads as its default.
 */
virtualListLaw({
  shell: 'Svelte',
  async mount({ props, onSelect, onLoadMore }) {
    const held = liveRaw({
      label: 'Inbox',
      emptyState: { title: 'No messages' },
      hasMore: undefined as boolean | undefined,
      loading: undefined as boolean | undefined,
      ...props,
      ...(onSelect === undefined ? {} : { onSelect }),
      ...(onLoadMore === undefined ? {} : { onLoadMore }),
    })
    const { host } = await render(VirtualList, held)
    return {
      host,
      set(next) {
        Object.assign(held, next)
        return tick()
      },
    }
  },
})
