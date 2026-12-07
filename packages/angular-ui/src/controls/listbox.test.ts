import { Component, signal } from '@angular/core'

import {
  listboxLaw,
  type ListboxLawMount,
  type ListboxLawProps,
} from '@polymorph/conformance/listbox'

import { mountComponent } from '../mount'
import { Listbox } from './Listbox'

/**
 * Listbox's keys, typeahead, runs, select-all, the order a choice is reported
 * in, its scroll position and focus when an option leaves, in the Angular shell
 * (`design/components/listbox.md`), as `@polymorph/conformance/listbox` states
 * them for every web shell.
 */

/** The application around the list: it holds the props the law sets and the handler it passes. */
@Component({
  selector: 'test-held-listbox',
  imports: [Listbox],
  template: `@if (law(); as law) {
    <pm-listbox
      aria-label="Columns"
      [multiple]="law.multiple"
      [defaultValue]="law.defaultValue"
      [options]="held().options"
      (change)="law.onChange($event)"
    />
  }`,
})
class Held {
  /** What the law mounts the list with. The list is drawn once it is set. */
  readonly law = signal<ListboxLawMount | undefined>(undefined)
  readonly held = signal<ListboxLawProps>({ options: [] })
}

listboxLaw({
  shell: 'Angular',
  async mount(options) {
    const { ref } = await mountComponent(Held)
    const host = ref.instance as Held
    host.held.set(options.props)
    host.law.set(options)
    return {
      set(next) {
        host.held.update((was) => ({ ...was, ...next }))
      },
    }
  },
})
