import { Component, input } from '@angular/core'

import { cardMediaLaw } from '@polymorph/conformance/card-media'
import { cardRecordLaw } from '@polymorph/conformance/card-record'
import { cardWarningsLaw, type CardWarningCase } from '@polymorph/conformance/card-warnings'

import { angularAdapter } from '../conformance/angular'
import { mountComponent } from '../mount'
import { Card } from './Card'

/**
 * Card in the Angular shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Angular', adapter: angularAdapter })

/** Its record (`card.md`, The record), as `@polymorph/conformance/card-record` states it. */
cardRecordLaw({ shell: 'Angular', adapter: angularAdapter })

/** Each case of `@polymorph/conformance/card-warnings`, as an application writes it. */
@Component({
  selector: 'test-card-warning-case',
  imports: [Card],
  template: `@switch (kind()) {
    @case ('covered') {
      <pm-card href="#card" label="Open card"><button type="button">Edit</button></pm-card>
    }
    @case ('linked') {
      <pm-card href="#card" label="Open card"><p>Body</p></pm-card>
    }
    @case ('nested') {
      <pm-card
        ><pm-card><p>Body</p></pm-card></pm-card
      >
    }
    @default {
      <div [attr.data-body]="kind() === 'bare' ? 'bare' : 'panel'">
        <div data-list-page-part="body">
          <pm-card><p>Body</p></pm-card>
        </div>
      </div>
    }
  }`,
})
class WarningCase {
  readonly kind = input.required<CardWarningCase>()
}

cardWarningsLaw({
  shell: 'Angular',
  async mount(kind) {
    await mountComponent(WarningCase, { kind })
  },
})
