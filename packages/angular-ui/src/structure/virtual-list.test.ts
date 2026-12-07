import { Component, signal } from '@angular/core'

import {
  virtualListLaw,
  type VirtualListLawMount,
  type VirtualListLawProps,
} from '@polymorph/conformance/virtual-list'

import { mountComponent } from '../mount'
import { VirtualList } from './VirtualList'

/**
 * Which rows a VirtualList draws, where focus stays and when it asks for more,
 * in the Angular shell (`design/components/virtual-list.md`), as
 * `@polymorph/conformance/virtual-list` states it for every web shell.
 */

/**
 * The application around the list: it holds the props the law sets and the
 * handlers it passes. It draws no box of its own, so the list fills the
 * mount's element, which the law sizes.
 */
@Component({
  selector: 'test-held-virtual-list',
  imports: [VirtualList],
  host: { style: 'display: contents' },
  template: `@if (law(); as law) {
    <pm-virtual-list
      label="Inbox"
      [emptyState]="empty"
      [items]="held().items"
      [hasMore]="held().hasMore ?? false"
      [loading]="held().loading ?? false"
      (select)="law.onSelect?.($event)"
      (loadMore)="law.onLoadMore?.()"
    />
  }`,
})
class Held {
  readonly empty = { title: 'No messages' }
  /** What the law mounts the list with. The list is drawn once it is set. */
  readonly law = signal<VirtualListLawMount | undefined>(undefined)
  readonly held = signal<VirtualListLawProps>({ items: [] })
}

virtualListLaw({
  shell: 'Angular',
  async mount(options) {
    const { host, ref } = await mountComponent(Held)
    const held = ref.instance as Held
    held.held.set(options.props)
    held.law.set(options)
    return {
      host,
      set(next) {
        held.held.update((was) => ({ ...was, ...next }))
      },
    }
  },
})
