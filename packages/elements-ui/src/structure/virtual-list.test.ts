import { virtualListLaw } from '@polymorph/conformance/virtual-list'

import { mountElement } from '../mount'
import './VirtualList'

/**
 * Which rows a VirtualList draws, where focus stays and when it asks for more,
 * as `@polymorph/conformance/virtual-list` states it for every shell.
 */
virtualListLaw({
  shell: 'Elements',
  async mount({ props, onSelect, onLoadMore }) {
    const { host, set } = await mountElement('poly-virtual-list', {
      label: 'Inbox',
      emptyState: { title: 'No messages' },
      ...props,
      ...(onSelect === undefined ? {} : { onSelect }),
      ...(onLoadMore === undefined ? {} : { onLoadMore }),
    })
    return { host, set }
  },
})
