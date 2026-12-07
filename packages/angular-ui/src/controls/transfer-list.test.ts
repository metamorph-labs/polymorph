import { Component, signal } from '@angular/core'

import { transferListLaw, type TransferListLawMount } from '@polymorph/conformance/transfer-list'

import { mountComponent } from '../mount'
import { TransferList } from './TransferList'

/**
 * TransferList's moves, the order of its value, its commands, the selection
 * and focus after a move and what it announces, in the Angular shell
 * (`design/components/transfer-list.md`), as
 * `@polymorph/conformance/transfer-list` states them for every web shell.
 */

/** The application around the member: it holds the props the law mounts it with. */
@Component({
  selector: 'test-held-transfer-list',
  imports: [TransferList],
  template: `@if (law(); as law) {
    <pm-transfer-list
      aria-label="Columns"
      [defaultValue]="law.defaultValue"
      [options]="law.props.options"
      [disabled]="law.props.disabled ?? false"
      (change)="law.onChange($event)"
    />
  }`,
})
class Held {
  /** What the law mounts the member with. The member is drawn once it is set. */
  readonly law = signal<TransferListLawMount | undefined>(undefined)
}

transferListLaw({
  shell: 'Angular',
  async mount(options) {
    const { ref } = await mountComponent(Held)
    ;(ref.instance as Held).law.set(options)
  },
})
