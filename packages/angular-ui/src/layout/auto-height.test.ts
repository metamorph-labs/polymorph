import { Component, signal } from '@angular/core'

import { autoHeightLaw, type AutoHeightLawProps } from '@polymorph/conformance/auto-height'

import { mountComponent } from '../mount'
import { AutoHeight } from './AutoHeight'

/**
 * AutoHeight's motion in the Angular shell (`design/components/auto-height.md`), as
 * `@polymorph/conformance/auto-height` states it for every web shell.
 */

/** The props the next mount starts with, read when the application component is made. */
let first: AutoHeightLawProps = { when: 'one', rows: [] }

/** The application around the AutoHeight: it holds the props the law sets. */
@Component({
  selector: 'test-held-auto-height',
  imports: [AutoHeight],
  template: `<pm-auto-height [when]="held().when">
    <button type="button">Press</button>
    @for (height of held().rows; track $index) {
      <div data-row [style.height.px]="height"></div>
    }
  </pm-auto-height>`,
})
class Held {
  readonly held = signal<AutoHeightLawProps>(first)
}

autoHeightLaw({
  shell: 'Angular',
  async mount(props) {
    first = props
    const { ref } = await mountComponent(Held)
    const held = (ref.instance as Held).held
    return {
      set(next) {
        held.update((was) => ({ ...was, ...next }))
      },
    }
  },
})
