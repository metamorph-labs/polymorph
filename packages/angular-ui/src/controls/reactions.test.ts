import { Component, input } from '@angular/core'

import { reactionsLaw, type ReactionsLawReaction } from '@polymorph/conformance/reactions'

import { mountComponent } from '../mount'
import { Reactions } from './Reactions'

/**
 * What a Reactions row is, what a press and a choice report, and how it
 * draws, in the Angular shell (`design/components/reactions.md`), as
 * `@polymorph/conformance/reactions` states it for every web shell. The row
 * reads whether its `(toggle)` output is bound when it renders, so a row the
 * law gives a handler is mounted in a host that binds it, as an
 * application's template does.
 */

@Component({
  selector: 'test-pressable-reactions',
  imports: [Reactions],
  template: `<pm-reactions
    [label]="label()"
    [reactions]="reactions()"
    [disabled]="disabled()"
    (toggle)="toggled()($event)"
  />`,
})
class Pressable {
  readonly label = input.required<string>()
  readonly reactions = input.required<readonly ReactionsLawReaction[]>()
  readonly disabled = input(false)
  readonly toggled = input.required<(emoji: string) => void>()
}

reactionsLaw({
  shell: 'Angular',
  async mount({ onToggle, ...inputs }) {
    if (onToggle === undefined) await mountComponent(Reactions, { ...inputs })
    else await mountComponent(Pressable, { ...inputs, toggled: onToggle })
  },
})
