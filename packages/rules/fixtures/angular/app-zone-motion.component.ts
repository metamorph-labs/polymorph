// Motion written in a zone, in an Angular template. In the first zone a literal
// duration and easing are reported by `bespoke-motion-tokens`, the duration
// also through a unit binding; the second reads the motion tokens and passes;
// outside a zone `no-raw-styles` reports the `style` and the motion rule says
// nothing (docs/rules.md).
import { Component } from '@angular/core'

import { Bespoke } from '@polymorph/angular-ui'

@Component({
  selector: 'app-launch',
  imports: [Bespoke],
  template: `
    <pm-bespoke reason="launch banner: a sweep the vocabulary has no member for">
      <div style="transition: opacity 300ms ease-in-out" [style.animation-duration.s]="1.2"></div>
    </pm-bespoke>
    <pm-bespoke reason="launch banner: the same sweep on the theme's motion">
      <div
        style="transition: opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-enter) 40ms"
        [style.animation-duration]="'0s'"
      ></div>
    </pm-bespoke>
    <div style="transition: opacity 200ms ease"></div>
  `,
})
export class Launch {}
